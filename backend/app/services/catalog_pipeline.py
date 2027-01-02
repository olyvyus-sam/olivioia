"""
Motor de Catálogo Centralizado de Concursos, Identificação Canônica,
Detecção Automática de Documentos Duplicados (SHA-256 + Equivalência Textual + Retificação),
Prevenção de Questões Redundantes (3 Níveis) e Pipeline Autônomo de 8 Etapas com Fila Persistente.
"""
import asyncio
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import logging
from pathlib import Path
import re
import time
import unicodedata
from typing import Any, Dict, List, Optional, Tuple
import uuid

from sqlalchemy import func, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.services import content_access as access
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.adaptive import StudyPlan, StudyPlanItem
from app.models.catalog import (
    Notification,
    ProcessingJob,
    ProcessingJobEvent,
    ProcessingJobStatusEnum,
    QuestionOriginEnum,
    QuestionTopicLink,
    StudyPlanTemplate,
    UserExam,
)
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.question import Question, QuestionAttempt, QuestionTypeEnum
from app.schemas.question import QuestionDetailRead
from app.services.document_parser import DocumentParserService
from app.services.exam_notice_parser import ExamNoticeParserService
from app.services.ollama_client import ollama_service
from app.services.qdrant_client import qdrant_service
from app.services.question_generator import QuestionGeneratorService

logger = logging.getLogger(__name__)


class CatalogPipelineService:
    # ==========================================================================
    # 1. NORMALIZAÇÃO E IDENTIFICAÇÃO ÚNICA DE CONCURSOS E DOCUMENTOS
    # ==========================================================================

    @staticmethod
    def normalize_text(raw: str) -> str:
        """Remove acentos, pontuação redundante e espaços extras para comparação canônica."""
        if not raw:
            return ""
        nfkd = unicodedata.normalize("NFKD", raw)
        ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
        clean = re.sub(r"[^a-zA-Z0-9\s]", " ", ascii_str.lower())
        return re.sub(r"\s+", " ", clean).strip()

    @classmethod
    def compute_exam_canonical_key(
        cls,
        organization: str,
        notice_number: str,
        year: int,
        board_name: str,
    ) -> str:
        """
        Gera a chave canônica de identidade de um Concurso (independente do nome do arquivo PDF
        ou de quantos usuários enviaram o edital).
        Um mesmo concurso pode ter múltiplos cargos (ex: Professor de Matemática vs Professor de Português).
        """
        org_norm = cls.normalize_text(organization)
        notice_norm = cls.normalize_text(notice_number)
        board_norm = cls.normalize_text(board_name)
        raw_key = f"org:{org_norm}|notice:{notice_norm}|year:{year}|board:{board_norm}"
        return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()[:40]

    @classmethod
    def compute_text_fingerprint(cls, text_content: str) -> str:
        """
        Calcula o fingerprint do texto normalizado (detecta arquivos PDF diferentes ou renomeados
        cujo conteúdo textual é comprovadamente equivalente).
        """
        norm = cls.normalize_text(text_content)
        return hashlib.sha256(norm.encode("utf-8")).hexdigest()

    @classmethod
    def compute_jaccard_similarity(cls, text_a: str, text_b: str) -> float:
        """Calcula a similaridade de tokens normalizados entre dois textos (0.0 a 1.0)."""
        tokens_a = {w for w in cls.normalize_text(text_a).split() if len(w) > 2}
        tokens_b = {w for w in cls.normalize_text(text_b).split() if len(w) > 2}
        if not tokens_a or not tokens_b:
            return 0.0
        intersection = len(tokens_a & tokens_b)
        union = len(tokens_a | tokens_b)
        return intersection / max(1, union)

    # ==========================================================================
    # 2. BASE PERMANENTE DE QUESTÕES E PREVENÇÃO DE REDUNDÂNCIA (3 NÍVEIS)
    # ==========================================================================

    @classmethod
    def compute_question_exact_hash(cls, statement: str, options: List[Dict[str, Any]]) -> str:
        """Nível 1: Hash de duplicidade exata (ignora espaços, pontuação e caixa)."""
        st_norm = cls.normalize_text(statement)
        opts_norm = "|".join(
            cls.normalize_text(str(o.get("text", "")))
            for o in sorted(options or [], key=lambda x: str(x.get("letter", "")))
        )
        return hashlib.sha256(f"{st_norm}||{opts_norm}".encode("utf-8")).hexdigest()

    @classmethod
    def check_question_redundancy(
        cls,
        candidate_statement: str,
        candidate_options: List[Dict[str, Any]],
        candidate_correct: str,
        existing_questions: List[Question],
    ) -> Tuple[bool, Optional[str], Optional[uuid.UUID]]:
        """
        Verifica os 3 níveis de redundância contra questões existentes do mesmo tópico/disciplina:
        1. Duplicidade exata (`exact_duplicate`)
        2. Duplicidade quase exata (`near_duplicate` — Jaccard >= 0.78 no enunciado)
        3. Equivalência semântica (`semantic_equivalent` — mesmo raciocínio/enunciado >= 0.62 + mesmo gabarito textual)
        Permite questões distintas sobre o mesmo assunto quando avaliam operações/aspectos diferentes.
        """
        cand_hash = cls.compute_question_exact_hash(candidate_statement, candidate_options)
        cand_correct_text = ""
        for o in candidate_options or []:
            if str(o.get("letter", "")).upper() == str(candidate_correct).upper():
                cand_correct_text = cls.normalize_text(str(o.get("text", "")))

        for eq in existing_questions:
            eq_hash = cls.compute_question_exact_hash(eq.statement, eq.options_json)
            if cand_hash == eq_hash:
                return True, "exact_duplicate", eq.id

            stmt_sim = cls.compute_jaccard_similarity(candidate_statement, eq.statement)
            if stmt_sim >= 0.78:
                return True, "near_duplicate", eq.id

            # Verifica texto da alternativa correta
            eq_correct_text = ""
            for o in eq.options_json or []:
                if str(o.get("letter", "")).upper() == str(eq.correct_option).upper():
                    eq_correct_text = cls.normalize_text(str(o.get("text", "")))

            ans_sim = cls.compute_jaccard_similarity(cand_correct_text, eq_correct_text)
            if stmt_sim >= 0.60 and ans_sim >= 0.75:
                return True, "semantic_equivalent", eq.id

        return False, None, None

    @classmethod
    async def _collect_question_evidence(
        cls,
        db: AsyncSession,
        *,
        user_id: Optional[uuid.UUID],
        exam_id: uuid.UUID,
        topic_title: str,
        discipline_name: Optional[str],
        topic_evidence: Optional[Dict[str, Any]],
    ) -> Tuple[List[str], List[Dict[str, Any]]]:
        """MOY-RIP-001/002-D3: evidências oficiais e complementares para o Banco de Questões."""
        from app.services.document_security import wrap_untrusted_document_block
        from app.services.pedagogical_retrieval import pedagogical_retrieval

        official_topic = None
        if topic_evidence and (topic_evidence.get("evidence_excerpt") or "").strip():
            official_topic = {
                "title": topic_title,
                "evidence_excerpt": topic_evidence.get("evidence_excerpt"),
                "evidence_document_title": topic_evidence.get("evidence_document_title"),
                "evidence_page": topic_evidence.get("evidence_page"),
                "evidence_document_id": topic_evidence.get("evidence_document_id"),
            }
        rip = await pedagogical_retrieval.collect_study_evidence(
            db,
            user_id=user_id,
            topic_title=topic_title,
            discipline_name=discipline_name,
            exam_id=exam_id,
            official_topic=official_topic,
        )
        blocks: List[str] = []
        for ev in (rip.evidence or [])[:4]:
            text = (ev.text or "").strip()
            if len(text) < 40:
                continue
            page = f", pág. {ev.page}" if ev.page else ""
            label = ev.source.provider or ev.source.source_type
            blocks.append(
                wrap_untrusted_document_block(
                    f"Fonte: {ev.title}{page} ({label}; MOY-RIP-001).\n{text[:1200]}"
                )
            )
        return blocks, list(rip.provenance)

    @classmethod
    async def get_or_generate_permanent_questions(
        cls,
        db: AsyncSession,
        exam_id: uuid.UUID,
        discipline_id: Optional[uuid.UUID],
        board_name: Optional[str],
        difficulty_level: int,
        quantity: int,
        user_id: Optional[uuid.UUID] = None,
        question_type: QuestionTypeEnum = QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
        ssot_snapshot: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Fluxo inteligente da Base Permanente de Questões (Seções 5 e 6):
        1. Consulta primeiro a base permanente existente para o concurso/disciplina.
        2. Prioriza questões que o usuário atual ainda não respondeu recentemente.
        3. Se já existirem `quantity` questões válidas, reutiliza 100% sem chamar a IA.
        4. Se existirem apenas N < quantity, gera SOMENTE as `(quantity - N)` faltantes,
           valida contra duplicidade em 3 níveis e salva permanentemente no banco.
        """
        exam_stmt = (
            select(Exam)
            .where(Exam.id == exam_id)
            .options(
                selectinload(Exam.board),
                selectinload(Exam.notices)
                .selectinload(ExamNotice.disciplines)
                .selectinload(Discipline.topics),
            )
        )
        exam = (await db.execute(exam_stmt)).scalar_one_or_none()
        if not exam:
            raise ValueError("Concurso não encontrado no catálogo.")

        # This service is exam-bound. Without a validated snapshot it must not
        # reuse legacy content or create questions from broad document chunks.
        if ssot_snapshot is None:
            from fastapi import HTTPException
            raise HTTPException(422, detail={
                "code": "SYLLABUS_PENDING_VALIDATION",
                "message": "Questões oficiais exigem um snapshot SSOT validado para o cargo selecionado.",
            })

        if ssot_snapshot is not None:
            board_name = ssot_snapshot.get("exam_rules", {}).get("board_name") or "Não informada"
        b_name = (board_name or (exam.board.name if exam.board else "LEGALLE")).upper().strip()
        all_disciplines = [d for notice in exam.notices for d in notice.disciplines]
        if discipline_id:
            target_disciplines = [d for d in all_disciplines if d.id == discipline_id] or all_disciplines
            discipline_label = target_disciplines[0].name if target_disciplines else "Geral"
        else:
            target_disciplines = all_disciplines
            discipline_label = "Todos os Conteúdos (Simulado Geral)"

        scoped_topics = None
        snapshot_id = None
        if ssot_snapshot is not None:
            snapshot_id = uuid.UUID(ssot_snapshot["snapshot_id"])
            scoped_disciplines = {
                uuid.UUID(discipline["id"]): discipline
                for discipline in ssot_snapshot["official_facts"]["validated_disciplines"]
                if discipline_id is None or discipline["id"] == str(discipline_id)
            }
            target_disciplines = [d for d in all_disciplines if d.id in scoped_disciplines]
            scoped_topics = {
                uuid.UUID(topic["id"]): topic
                for discipline in scoped_disciplines.values()
                for topic in discipline["topics"]
                if topic.get("validation_status") == "VALIDATED"
            }
            if not scoped_topics:
                from fastapi import HTTPException

                raise HTTPException(422, detail={
                    "code": "SYLLABUS_PENDING_VALIDATION",
                    "message": "Não há tópicos validados para este cargo e edital.",
                })

        # 1. Consulta questões existentes na base permanente
        q_stmt = select(Question).where(access.reusable_question(user_id)).where(Question.exam_id == exam.id)
        if discipline_id:
            q_stmt = q_stmt.where(Question.discipline_id == discipline_id)
        if scoped_topics is not None:
            q_stmt = q_stmt.where(
                Question.topic_id.in_(scoped_topics), Question.ssot_snapshot_id == snapshot_id,
                Question.review_status == "validated",
            )
        existing_pool = list((await db.execute(q_stmt.order_by(Question.created_at.desc()))).scalars().all())

        # REGRA INEGOCIÁVEL ANTI-REPETIÇÃO (POR ID + ASSINATURA CANÔNICA DE TEXTO):
        from app.services.question_dedup import (
            canonical_statement_signature,
            filter_unseen_unique_questions,
            get_user_excluded_ids_and_signatures,
            record_practice_exposures,
        )

        excluded_ids = set()
        excluded_sigs = set()
        if user_id:
            excluded_ids, excluded_sigs = await get_user_excluded_ids_and_signatures(db, user_id)

        selected_questions: List[Question] = filter_unseen_unique_questions(
            existing_pool, excluded_ids, excluded_sigs, quantity
        )
        batch_provenance: List[Dict[str, Any]] = []
        reused_count = len(selected_questions)
        missing_count = max(0, quantity - reused_count)
        newly_generated_count = 0
        new_entities: List[Question] = []

        # Assinaturas já ocupadas no banco + lote selecionado para bloquear 100% de duplicidade
        all_known_sigs = set(excluded_sigs)
        for q in existing_pool:
            if q.statement:
                all_known_sigs.add(canonical_statement_signature(q.statement))
        for q in selected_questions:
            if q.statement:
                all_known_sigs.add(canonical_statement_signature(q.statement))

        # 2. Gera SOMENTE as questões faltantes via IA REAL (nunca recicla templates estáticos!)
        if missing_count > 0:
            pool: List[Dict[str, Any]] = []
            for d in target_disciplines:
                if d.topics:
                    for t in d.topics:
                        if scoped_topics is None or t.id in scoped_topics:
                            pool.append({"discipline": d, "topic_title": t.title, "topic_obj": t})
                elif scoped_topics is None:
                    pool.append({"discipline": d, "topic_title": d.name, "topic_obj": None})
            if not pool:
                if scoped_topics is not None:
                    raise ValueError("Nenhum tópico validado está disponível no catálogo.")
                pool = [{"discipline": None, "topic_title": exam.title, "topic_obj": None}]

            import random
            random.shuffle(pool)

            rounds = 0
            max_rounds = 3

            while len(new_entities) < missing_count and rounds < max_rounds:
                rounds += 1
                still_needed = missing_count - len(new_entities)
                # Escolhe tópicos variados para o lote dinâmico
                chosen = pool[(rounds - 1) % len(pool)]
                disc = chosen["discipline"]
                top_title = chosen["topic_title"]
                top_obj = chosen["topic_obj"]

                recent_exclusions = [
                    q.statement[:140] for q in (existing_pool[:12] + new_entities) if q.statement
                ]
                exclusion_hint = (
                    "EVITE ABSOLUTAMENTE repetir ou parafrasear qualquer um destes enunciados já existentes:\n- "
                    + "\n- ".join(recent_exclusions)
                    if recent_exclusions
                    else ""
                )
                extra_topics = ", ".join(
                    dict.fromkeys(p["topic_title"] for p in pool[:8])
                )
                # Busca trechos REAIS das apostilas/edital deste concurso no banco (DocumentChunk)
                from app.models.document import Document, DocumentChunk
                chunk_stmt = (
                    select(DocumentChunk.text_content, Document.title)
                    .join(Document, Document.id == DocumentChunk.document_id)
                    .where(Document.exam_id == exam.id)
                )
                if scoped_topics is not None:
                    disc_chunks = []
                elif disc and disc.name:
                    disc_keyword = disc.name.split(":")[0].split()[0][:18]
                    disc_chunks = (
                        await db.execute(
                            chunk_stmt.where(Document.title.ilike(f"%{disc_keyword}%"))
                            .order_by(func.random())
                            .limit(4)
                        )
                    ).all()
                else:
                    disc_chunks = []

                if scoped_topics is None and not disc_chunks:
                    disc_chunks = (
                        await db.execute(chunk_stmt.order_by(func.random()).limit(4))
                    ).all()

                real_excerpts = [
                    f"[Fonte: {doc_title}] {content[:650]}"
                    for content, doc_title in disc_chunks
                    if content and len(content.strip()) > 40
                ]
                if scoped_topics is not None:
                    topic_ev = scoped_topics[top_obj.id]
                    real_excerpts, rip_prov = await cls._collect_question_evidence(
                        db,
                        user_id=user_id,
                        exam_id=exam.id,
                        topic_title=top_title,
                        discipline_name=disc.name if disc else discipline_label,
                        topic_evidence=topic_ev,
                    )
                    for item in rip_prov:
                        if item not in batch_provenance:
                            batch_provenance.append(item)
                    if not real_excerpts:
                        from app.services.document_security import wrap_untrusted_document_block

                        real_excerpts = [
                            wrap_untrusted_document_block(
                                f"Documento oficial: {topic_ev.get('evidence_document_title') or 'título não disponível'}; "
                                f"página {topic_ev.get('evidence_page')}; "
                                f"SHA-256 {topic_ev.get('evidence_document_sha256') or 'não disponível'}.\n"
                                f"{topic_ev['evidence_excerpt']}"
                            )
                        ]

                header_ctx = (
                    f"CONCURSO: {exam.title} | BANCA: {b_name} | DISCIPLINA OBRIGATÓRIA: {disc.name if disc else discipline_label}. "
                    f"Tópicos do edital: {extra_topics}.\n{exclusion_hint}"
                )
                context_chunks = [header_ctx] + real_excerpts

                ai_batch = await QuestionGeneratorService.generate_calibrated_batch_dynamic(
                    topic_title=top_title,
                    discipline_name=disc.name if disc else discipline_label,
                    board_name=b_name,
                    chunks_context=context_chunks,
                    quantity=min(still_needed + 2, 12),
                    difficulty_level=difficulty_level,
                    official_context=True,
                )

                for q_data in ai_batch:
                    if len(new_entities) >= missing_count:
                        break
                    if not isinstance(q_data, dict):
                        continue
                    stmt_text = str(q_data.get("statement", "")).strip()
                    if not stmt_text or len(stmt_text) < 25:
                        continue
                    if scoped_topics is not None:
                        topic_evidence = scoped_topics.get(top_obj.id) if top_obj else None
                        from app.services.evidence_validation import (
                            OfficialQuestionValidationStatus,
                            raise_for_question_validation_result,
                            validate_official_generated_question,
                        )
                        if topic_evidence is None:
                            continue
                        review = await validate_official_generated_question(
                            db, ssot_snapshot, topic_evidence, q_data,
                        )
                        if review.status != OfficialQuestionValidationStatus.VALIDATED:
                            raise_for_question_validation_result(review)
                            continue
                    sig = canonical_statement_signature(stmt_text)
                    if sig in all_known_sigs:
                        continue
                    all_known_sigs.add(sig)

                    q_entity = Question(
                        taxonomic_metadata=access.private_origin(user_id),
                        exam_id=exam.id,
                        discipline_id=disc.id if disc else None,
                        topic_id=top_obj.id if top_obj else None,
                        ssot_snapshot_id=snapshot_id,
                        board_id=exam.board_id,
                        question_type=question_type,
                        difficulty_level=difficulty_level,
                        statement=stmt_text,
                        options_json=q_data.get("options", []),
                        correct_option=str(q_data.get("correct_option") or "").strip().upper()[:1],
                        justification=str(q_data.get("justification") or "").strip(),
                        distractor_explanations=q_data.get("distractor_explanations") or {},
                        source_reference=str(q_data.get("source_reference") or "")[:255],
                        cognitive_skill=str(q_data.get("cognitive_skill") or "Aplicação Conceitual")[:100],
                        is_ai_generated=True,
                        official_exam_name=f"Questão Inédita IA ({b_name})",
                        content_hash=sig,
                        review_status="validated" if scoped_topics is not None else "approved",
                    )
                    new_entities.append(q_entity)

            if missing_count > 0 and not new_entities:
                from app.services.question_generator import QuestionGenerationInvalid
                raise QuestionGenerationInvalid("Nenhuma questão gerada passou pela validação do cargo e do snapshot atuais.")
            if new_entities:
                # Keep validation atomic: no candidate reaches the session until
                # the bounded generation rounds have completed successfully.
                db.add_all(new_entities)
                await db.flush()
                for q_entity in new_entities:
                    if q_entity.topic_id:
                        db.add(QuestionTopicLink(question_id=q_entity.id, topic_id=q_entity.topic_id))
                newly_generated_count = len(new_entities)
                selected_questions.extend(new_entities)

        # 3. Persiste exposição imediata de TODAS as questões entregues (nunca mais voltam na geração normal)
        if user_id and selected_questions:
            # The question rows, topic links, and user exposure records share one
            # transaction. A failed exposure write must not leave an undelivered
            # batch committed as if it had completed successfully.
            await record_practice_exposures(db, user_id, [q.id for q in selected_questions])
        elif new_entities:
            await db.commit()

        questions_read: List[QuestionDetailRead] = []
        for q in selected_questions:
            questions_read.append(
                QuestionDetailRead(
                    id=q.id,
                    statement=q.statement,
                    options=q.options_json,
                    difficulty_level=q.difficulty_level,
                    question_type=q.question_type,
                    cognitive_skill=q.cognitive_skill,
                    is_ai_generated=q.is_ai_generated,
                    official_exam_name=q.official_exam_name,
                    correct_option=q.correct_option,
                    justification=q.justification,
                    distractor_explanations=q.distractor_explanations,
                    source_reference=q.source_reference,
                    created_at=q.created_at,
                )
            )

        return {
            "exam_id": exam.id,
            "exam_title": exam.title,
            "discipline_name": discipline_label,
            "board_name": b_name,
            "total_questions": len(questions_read),
            "requested_quantity": quantity,
            "shortfall": max(0, quantity - len(questions_read)),
            "reused_questions_count": reused_count,
            "newly_generated_count": newly_generated_count,
            "pedagogical_provenance": batch_provenance,
            "questions": questions_read,
        }

    # ==========================================================================
    # 3. ESTIMATIVA BASEADA EM EVIDÊNCIAS E ENFILEIRAMENTO ASSÍNCRONO
    # ==========================================================================

    @classmethod
    async def calculate_evidence_based_estimate(
        cls,
        db: AsyncSession,
        file_size_bytes: int,
    ) -> Tuple[Optional[float], str]:
        """
        Calcula o tempo estimado X em minutos com base no histórico real de jobs concluídos
        e na fila atual. Se não houver histórico suficiente, retorna a mensagem padrão sem inventar prazo.
        """
        active_q_stmt = select(func.count(ProcessingJob.id)).where(
            ProcessingJob.status.in_(
                [
                    ProcessingJobStatusEnum.QUEUED.value,
                    ProcessingJobStatusEnum.VALIDATING.value,
                    ProcessingJobStatusEnum.EXTRACTING.value,
                    ProcessingJobStatusEnum.IDENTIFYING.value,
                    ProcessingJobStatusEnum.RESEARCHING.value,
                    ProcessingJobStatusEnum.INDEXING.value,
                    ProcessingJobStatusEnum.BUILDING_STUDY_PLAN.value,
                ]
            )
        )
        queue_depth = (await db.execute(active_q_stmt)).scalar() or 0

        completed_stmt = select(func.count(ProcessingJob.id)).where(
            ProcessingJob.status == ProcessingJobStatusEnum.COMPLETED.value
        )
        completed_count = (await db.execute(completed_stmt)).scalar() or 0

        # Verifica também documentos já processados na plataforma como evidência histórica
        docs_count = (
            await db.execute(
                select(func.count(Document.id)).where(Document.status == DocumentStatusEnum.COMPLETED)
            )
        ).scalar() or 0

        if completed_count == 0 and docs_count == 0:
            return None, "Estamos calculando o tempo necessário para processar seu edital."

        size_mb = max(0.1, file_size_bytes / (1024 * 1024))
        est_minutes = round(max(1.0, (size_mb * 0.8) + (queue_depth * 0.5)), 1)
        return est_minutes, f"Tempo estimado de conclusão: {est_minutes} minutos."

    @classmethod
    async def enqueue_notice_upload(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        filename: str,
        file_bytes: bytes,
        content_type: str = "application/pdf",
        target_exam_id: Optional[uuid.UUID] = None,
        position_title_override: Optional[str] = None,
        is_rectification: bool = False,
        is_shared_catalog: bool = True,
        schedule_background: bool = True,
        expected_notice_number: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Fluxo de Upload com Detecção Automática de Duplicidades (Seções 4 e 8):
        1. Calcula SHA-256 do arquivo.
        2. Verifica se já existe processamento em andamento ou concluído para o mesmo SHA-256.
        3. Se já processado (idêntico), reutiliza imediatamente o concurso/edital/questões/plano-base
           e vincula à conta do usuário sem reprocessar IA.
        4. Se já estiver em processamento por outro usuário, compartilha o mesmo job ativo.
        5. Se for novo ou retificação/novo cargo, grava o arquivo, registra `ProcessingJob` (QUEUED)
           e dispara a execução em background worker independente da requisição HTTP.
        """
        sha256_hash = DocumentParserService.calculate_sha256(file_bytes)

        # 1. Verifica se já existe um job em andamento para este exato SHA-256 (Prevenção de concorrência)
        running_job_stmt = (
            select(ProcessingJob)
            .where(
                ProcessingJob.sha256_hash == sha256_hash,
                ProcessingJob.user_id == user_id,
                ProcessingJob.exam_id.is_not_distinct_from(target_exam_id),
                ProcessingJob.status.not_in(
                    [ProcessingJobStatusEnum.COMPLETED.value, ProcessingJobStatusEnum.FAILED.value]
                ),
            )
            .limit(1)
        )
        running_job = (await db.execute(running_job_stmt)).scalar_one_or_none()
        if running_job and not position_title_override:
            if running_job.exam_id:
                await cls.link_exam_to_user(db, user_id, running_job.exam_id)
            return {
                "job_id": str(running_job.id),
                "status": running_job.status,
                "is_duplicate_reused": True,
                "dedup_resolution": "shared_active_job",
                "exam_id": str(running_job.exam_id) if running_job.exam_id else None,
                "title": "Seu edital foi recebido!",
                "message": (
                    "Este edital já está sendo processado pela nossa fila inteligente. "
                    "Sua conta foi vinculada à tarefa em andamento."
                ),
                "estimated_minutes": running_job.estimated_minutes,
                "estimated_message": running_job.estimated_message,
            }

        # 2. Verifica se já existe Documento Concluído com mesmo SHA-256 (Documento Idêntico)
        existing_doc_stmt = (
            select(Document)
            .where(
                Document.sha256_hash == sha256_hash,
                Document.status == DocumentStatusEnum.COMPLETED,
                Document.metadata_payload["doc_category"].astext == "EDITAL_PRINCIPAL",
                or_(Document.user_id == user_id, access.shared_document()),
            )
            .limit(1)
        )
        if target_exam_id is not None:
            existing_doc_stmt = existing_doc_stmt.where(Document.exam_id == target_exam_id)
        existing_doc = (await db.execute(existing_doc_stmt)).scalar_one_or_none()

        if existing_doc and existing_doc.exam_id and not position_title_override and not is_rectification:
            await cls.link_exam_to_user(db, user_id, existing_doc.exam_id)

            reused_job = ProcessingJob(
                user_id=user_id,
                document_id=existing_doc.id,
                exam_id=existing_doc.exam_id,
                sha256_hash=sha256_hash,
                content_fingerprint=existing_doc.metadata_payload.get("content_fingerprint"),
                status=ProcessingJobStatusEnum.COMPLETED.value,
            current_stage_message="Edital reutilizado; verificando a disponibilidade do plano para o cargo.",
                completed_steps=8,
                total_steps=8,
                progress_percent=100,
                estimated_minutes=0.0,
                estimated_message="Concluído instantaneamente via Catálogo Compartilhado.",
                is_duplicate_reused=True,
                dedup_resolution="identical_sha256_reused",
                result_metadata={
                    "reused_document_id": str(existing_doc.id),
                    "reused_exam_id": str(existing_doc.exam_id),
                },
                completed_at=datetime.now(timezone.utc),
            )
            db.add(reused_job)
            await db.flush()

            db.add(
                ProcessingJobEvent(
                    job_id=reused_job.id,
                    stage=ProcessingJobStatusEnum.COMPLETED.value,
                    message="Documento idêntico detectado via SHA-256. Estrutura validada reutilizada sem reprocessamento de IA.",
                    details_json={"sha256": sha256_hash, "exam_id": str(existing_doc.exam_id)},
                )
            )
            user_plan = await cls._ensure_user_study_plan_from_exam(db, user_id, existing_doc.exam_id)
            reused_job.current_stage_message = (
                "Plano de estudos concluído (Reutilizado do Catálogo Central)."
                if user_plan else "Edital reutilizado; conteúdo oficial ainda aguarda validação para liberar o plano."
            )
            db.add(
                Notification(
                    user_id=user_id,
                    exam_id=existing_doc.exam_id,
                    job_id=reused_job.id,
                    title=("Seu plano de estudos está pronto!" if user_plan else "Edital vinculado; validação pendente"),
                    message=(
                        "Seu plano de estudos está disponível para o cargo selecionado."
                        if user_plan else
                        "O edital foi vinculado. Cargos e conteúdo oficial ainda precisam ser conferidos antes da geração do plano."
                    ),
                    action_label=("ACESSAR MEU PLANO DE ESTUDOS" if user_plan else "ACOMPANHAR EDITAL"),
                    action_url=("/cronograma" if user_plan else "/concursos"),
                )
            )
            await db.commit()

            return {
                "job_id": str(reused_job.id),
                "status": reused_job.status,
                "is_duplicate_reused": True,
                "dedup_resolution": "identical_sha256_reused",
                "exam_id": str(existing_doc.exam_id),
                "title": ("Seu plano de estudos está pronto!" if user_plan else "Edital vinculado; validação pendente"),
                "message": (
                    "Este edital já constava no catálogo e o plano foi vinculado ao cargo selecionado."
                    if user_plan else
                    "Este edital já constava no catálogo e foi vinculado. O plano depende da validação do conteúdo oficial para o cargo."
                ),
                "estimated_minutes": 0.0,
                "estimated_message": "Disponível imediatamente.",
            }

        # 3. Armazena o arquivo no disco para processamento pelo Worker Assíncrono
        storage_dir = Path(settings.STORAGE_DIR) / "catalog_notices"
        storage_dir.mkdir(parents=True, exist_ok=True)
        safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        file_path = storage_dir / f"{sha256_hash[:16]}_{safe_name}"
        file_path.write_bytes(file_bytes)

        est_min, est_msg = await cls.calculate_evidence_based_estimate(db, len(file_bytes))

        doc = Document(
            user_id=user_id,
            exam_id=target_exam_id,
            title=filename,
            original_filename=filename,
            storage_path=str(file_path),
            file_type=content_type,
            file_size_bytes=len(file_bytes),
            sha256_hash=sha256_hash,
            status=DocumentStatusEnum.PENDING,
            metadata_payload={
                "doc_category": "EDITAL_PRINCIPAL",
                "is_shared_catalog": False,
                "requested_shared_catalog": is_shared_catalog,
                "expected_notice_number": expected_notice_number,
                "is_rectification": is_rectification,
                "position_title_override": position_title_override,
            },
        )
        db.add(doc)
        await db.flush()

        job = ProcessingJob(
            user_id=user_id,
            document_id=doc.id,
            exam_id=target_exam_id,
            sha256_hash=sha256_hash,
            status=ProcessingJobStatusEnum.QUEUED.value,
            current_stage_message="Edital recebido na fila persistente.",
            completed_steps=0,
            total_steps=8,
            progress_percent=0,
            estimated_minutes=est_min,
            estimated_message=est_msg,
            is_duplicate_reused=False,
        )
        db.add(job)
        await db.flush()

        db.add(Notification(
            user_id=user_id,
            exam_id=target_exam_id,
            job_id=job.id,
            title="Edital recebido e em processamento",
            message="Recebemos o edital e estamos identificando cargos e verificando o conteúdo programático.",
            action_label="ACOMPANHAR EDITAL",
            action_url="/concursos",
        ))

        db.add(
            ProcessingJobEvent(
                job_id=job.id,
                stage=ProcessingJobStatusEnum.QUEUED.value,
                message="Seu edital foi recebido e enfileirado para processamento em segundo plano.",
                details_json={"filename": filename, "size_bytes": len(file_bytes), "sha256": sha256_hash},
            )
        )
        await db.commit()

        # Dispara o worker independente em background (não bloqueia a resposta HTTP)
        if schedule_background:
            asyncio.create_task(cls.execute_job_in_background(job.id))

        return {
            "job_id": str(job.id),
            "status": job.status,
            "is_duplicate_reused": False,
            "dedup_resolution": "queued_for_ai_pipeline",
            "exam_id": str(target_exam_id) if target_exam_id else None,
            "title": "Seu edital foi recebido!",
            "message": (
                "Estamos analisando o edital e identificando os cargos e documentos necessários. "
                "O cronograma contextualizado ficará disponível após a validação do conteúdo oficial.\n"
                "Você pode continuar utilizando outras áreas da plataforma enquanto o processamento acontece."
            ),
            "estimated_minutes": est_min,
            "estimated_message": est_msg,
        }

    # ==========================================================================
    # 4. PIPELINE AUTÔNOMO REAL DE 8 ETAPAS (WORKER INDEPENDENTE)
    # ==========================================================================

    @classmethod
    async def _record_stage(
        cls,
        db: AsyncSession,
        job: ProcessingJob,
        status_enum: ProcessingJobStatusEnum,
        step_number: int,
        ui_message: str,
        details: Optional[Dict[str, Any]] = None,
        duration_ms: int = 0,
    ) -> None:
        job.status = status_enum.value
        job.completed_steps = step_number
        job.progress_percent = int(round((step_number / max(1, job.total_steps)) * 100))
        job.current_stage_message = ui_message
        notice = (await db.execute(
            select(Notification).where(Notification.job_id == job.id).order_by(Notification.created_at.asc()).limit(1)
        )).scalar_one_or_none()
        if notice and status_enum != ProcessingJobStatusEnum.COMPLETED:
            notice.message = ui_message
            updated_title = {
                ProcessingJobStatusEnum.IDENTIFYING: "Identificando cargos e disciplinas",
                ProcessingJobStatusEnum.RESEARCHING: "Pesquisando documentos complementares oficiais",
                ProcessingJobStatusEnum.VALIDATING_OUTPUT: "Validando conteúdo programático",
                ProcessingJobStatusEnum.NEEDS_REVIEW: "Documento complementar necessário",
            }.get(status_enum)
            if updated_title:
                notice.title = updated_title
        db.add(
            ProcessingJobEvent(
                job_id=job.id,
                stage=status_enum.value,
                message=ui_message,
                details_json=details or {},
                duration_ms=duration_ms,
            )
        )
        await db.commit()

    _job_locks: Dict[uuid.UUID, asyncio.Lock] = {}

    @classmethod
    async def execute_job_in_background(cls, job_id: uuid.UUID) -> None:
        """Executa o pipeline completo em sessão própria do banco (continua mesmo com navegador fechado)."""
        async with AsyncSessionLocal() as db:
            await cls.process_job_pipeline(db, job_id)

    @classmethod
    async def process_job_pipeline(cls, db: AsyncSession, job_id: uuid.UUID) -> ProcessingJob:
        """
        Pipeline Autônomo Verificável de 8 Etapas (Seção 9) com trava por job_id contra execução concorrente.
        """
        lock = cls._job_locks.setdefault(job_id, asyncio.Lock())
        async with lock:
            return await cls._process_job_pipeline_locked(db, job_id)

    @classmethod
    async def _process_job_pipeline_locked(cls, db: AsyncSession, job_id: uuid.UUID) -> ProcessingJob:
        job = (
            await db.execute(
                select(ProcessingJob)
                .where(ProcessingJob.id == job_id)
                .execution_options(populate_existing=True)
            )
        ).scalar_one_or_none()
        if not job:
            raise ValueError(f"Job {job_id} não encontrado.")
        if job.status == ProcessingJobStatusEnum.COMPLETED.value:
            return job

        doc = (
            await db.execute(select(Document).where(Document.id == job.document_id))
        ).scalar_one_or_none()
        if not doc:
            job.status = ProcessingJobStatusEnum.FAILED.value
            job.error_message = "Documento de origem não localizado."
            await db.commit()
            return job

        try:
            t_start = time.time()
            # ETAPA 1: Validação e Extração Integral do Texto
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.VALIDATING, 1,
                "Validando integridade e segurança do arquivo enviado."
            )

            file_path = Path(doc.storage_path)
            if not file_path.exists():
                raise ValueError("Arquivo físico não encontrado no armazenamento.")
            file_bytes = file_path.read_bytes()
            if len(file_bytes) < 20:
                raise ValueError("Arquivo vazio ou corrompido durante a leitura.")

            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.EXTRACTING, 2,
                "Extraindo informações do edital."
            )
            pages = DocumentParserService.extract_text_from_file(
                file_path, doc.file_type or "application/pdf"
            )
            full_text = "\n".join(text_p for _, text_p in pages if text_p)
            if len(full_text.strip()) < 30:
                raise ValueError("Não foi possível extrair texto legível do documento enviado.")

            content_fp = cls.compute_text_fingerprint(full_text)
            job.content_fingerprint = content_fp
            doc.total_pages = len(pages)
            doc.status = DocumentStatusEnum.PROCESSING

            # Verifica equivalência textual com outros documentos já concluídos (mesmo texto em arquivos diferentes)
            pos_override = doc.metadata_payload.get("position_title_override")
            is_rectification = bool(doc.metadata_payload.get("is_rectification"))

            all_completed_docs = (
                await db.execute(
                    select(Document).where(
                        Document.id != doc.id,
                        Document.status == DocumentStatusEnum.COMPLETED,
                    )
                )
            ).scalars().all()

            for comp_doc in all_completed_docs:
                comp_fp = comp_doc.metadata_payload.get("content_fingerprint")
                if comp_fp and comp_fp == content_fp and comp_doc.exam_id and not pos_override and not is_rectification:
                    # Documento textualmente equivalente! Reutiliza sem duplicar chunks nem concurso
                    doc.status = DocumentStatusEnum.COMPLETED
                    doc.exam_id = comp_doc.exam_id
                    doc.metadata_payload = {
                        **doc.metadata_payload,
                        "content_fingerprint": content_fp,
                        "equivalent_to_document_id": str(comp_doc.id),
                    }
                    job.exam_id = comp_doc.exam_id
                    job.is_duplicate_reused = True
                    job.dedup_resolution = "textual_equivalence_reused"
                    await cls.link_exam_to_user(db, job.user_id, comp_doc.exam_id)
                    user_plan = await cls._ensure_user_study_plan_from_exam(db, job.user_id, comp_doc.exam_id)
                    await cls._record_stage(
                        db, job, ProcessingJobStatusEnum.COMPLETED, 8,
                        ("Plano de estudos concluído." if user_plan else "Documento equivalente vinculado; conteúdo oficial ainda aguarda validação."),
                        details={"dedup_resolution": "textual_equivalence_reused", "exam_id": str(comp_doc.exam_id)},
                    )
                    job.completed_at = datetime.now(timezone.utc)
                    db.add(
                        Notification(
                            user_id=job.user_id,
                            exam_id=comp_doc.exam_id,
                            job_id=job.id,
                            title=("Seu plano de estudos está pronto!" if user_plan else "Edital vinculado; validação pendente"),
                            message=(
                                "Seu plano de estudos está disponível para o cargo selecionado."
                                if user_plan else
                                "O edital equivalente foi vinculado, mas o conteúdo oficial ainda precisa de validação para gerar um plano."
                            ),
                            action_label=("ACESSAR MEU PLANO DE ESTUDOS" if user_plan else "ACOMPANHAR EDITAL"),
                            action_url=("/cronograma" if user_plan else "/concursos"),
                        )
                    )
                    await db.commit()
                    return job

            # ETAPA 2 & 3: Leitura Profunda por IA (Cabeçalho + Todos os Cargos + Conteúdo Programático)
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.IDENTIFYING, 3,
                "Lendo o edital (órgão, banca, cargos e disciplinas)."
            )
            from app.services.contest_dna_service import (
                _extract_header_metadata_with_gemini,
                _extract_positions_and_syllabus_with_gemini,
            )

            parsed = ExamNoticeParserService.parse_notice_text(pages)
            ai_header: Dict[str, Any] = {}
            ai_positions: List[Dict[str, Any]] = []
            ai_disciplines: List[Dict[str, Any]] = []
            try:
                ai_header, _ = await _extract_header_metadata_with_gemini(pages)
                ai_positions, ai_disciplines, _ = await _extract_positions_and_syllabus_with_gemini(pages, ai_header or {})
            except Exception as ai_exc:
                logger.warning(f"[CatalogPipelineService] Extração profunda por IA falhou, usando fallback estruturado: {ai_exc}")

            def _valid_val(val: Any) -> Optional[str]:
                if not val:
                    return None
                s = str(val).strip()
                if not s or s.lower() in ("não informado", "nao informado", "n/a", "none", "null", "desconhecido"):
                    return None
                return s

            normalized_text = f" {cls.normalize_text(' '.join(page for _, page in pages))} "

            def _evidenced_value(*values) -> Optional[str]:
                for value in values:
                    candidate = _valid_val(value)
                    if candidate and f" {cls.normalize_text(candidate)} " in normalized_text:
                        return candidate
                return None

            org_name = _evidenced_value(parsed.organization, ai_header.get("organization"))
            board_str = _evidenced_value(parsed.exam_board, ai_header.get("exam_board"))
            notice_num = _evidenced_value(parsed.notice_number, ai_header.get("notice_number"))
            expected_notice = (doc.metadata_payload or {}).get("expected_notice_number")
            if expected_notice and cls.normalize_text(expected_notice) != cls.normalize_text(notice_num):
                raise ValueError("O número informado não corresponde ao número comprovado no edital.")
            year_in_notice = re.search(r"\b(?:19|20)\d{2}\b", notice_num or "")
            exam_year_text = (
                year_in_notice.group(0) if year_in_notice
                else _evidenced_value(parsed.year, ai_header.get("year"))
            )
            if not org_name or not notice_num or not exam_year_text or not re.fullmatch(r"(?:19|20)\d{2}", exam_year_text):
                raise ValueError("Identificação oficial incompleta no edital. São necessários órgão, número e ano.")
            if pos_override and not _evidenced_value(pos_override):
                logger.info(
                    "[CatalogPipelineService] Cargo informado ('%s') não consta literalmente no PDF principal; "
                    "seguindo com a descoberta oficial/anexos para seleção segura.",
                    pos_override,
                )
                pos_override = None
            exam_year = int(exam_year_text)
            state_text = _evidenced_value(ai_header.get("state"))
            exam_state = state_text.upper() if state_text and len(state_text) == 2 else None
            test_date_str = _evidenced_value(parsed.test_date, ai_header.get("test_date"))

            # Localiza ou cria a Banca
            board_obj = None
            if board_str:
                board_obj = (
                    await db.execute(select(ExamBoard).where(ExamBoard.name == board_str.upper()[:95]))
                ).scalar_one_or_none()
                if not board_obj:
                    board_obj = ExamBoard(name=board_str.upper()[:95], description=f"Banca {board_str}")
                    db.add(board_obj)
                    await db.flush()

            # Verifica se o Concurso já existe no Catálogo (mesmo Órgão + Ano ou target_exam_id)
            exam_obj: Optional[Exam] = None
            if job.exam_id:
                exam_obj = (await db.execute(select(Exam).where(Exam.id == job.exam_id))).scalar_one_or_none()
                if exam_obj and (
                    cls.normalize_text(exam_obj.organization) != cls.normalize_text(org_name)
                    or exam_obj.year != exam_year
                ):
                    raise ValueError("A identificação do edital diverge do concurso selecionado.")

            if not exam_obj:
                existing_exams = (
                    await db.execute(
                        select(Exam)
                        .where(Exam.year == exam_year)
                        .options(selectinload(Exam.notices))
                    )
                ).scalars().all()
                for ex_cand in existing_exams:
                    if cls.normalize_text(ex_cand.organization) == cls.normalize_text(org_name) and any(
                        cls.normalize_text(notice.notice_number) == cls.normalize_text(notice_num)
                        for notice in ex_cand.notices
                    ):
                        exam_obj = ex_cand
                        break

            if not exam_obj:
                exam_title = (
                    _evidenced_value(parsed.exam_name, ai_header.get("exam_title"))
                    or f"{org_name} — Edital {notice_num}"
                )
                if pos_override:
                    exam_title = f"{org_name} — {pos_override}"
                exam_obj = Exam(
                    title=exam_title[:250],
                    organization=org_name[:195],
                    year=exam_year,
                    state=exam_state,
                    is_active=True,
                    board_id=board_obj.id if board_obj else None,
                )
                db.add(exam_obj)
                await db.flush()

            job.exam_id = exam_obj.id
            doc.exam_id = exam_obj.id

            # Verifica versões existentes de edital para este concurso
            prev_notices = list(
                (
                    await db.execute(
                        select(ExamNotice)
                        .where(ExamNotice.exam_id == exam_obj.id)
                        .options(selectinload(ExamNotice.disciplines).selectinload(Discipline.topics))
                        .order_by(ExamNotice.version_sequence.desc())
                    )
                ).scalars().all()
            )
            next_version = (prev_notices[0].version_sequence + 1) if prev_notices else 1
            parsed_test_date = str(parsed.test_date or "").strip()
            parsed_test_date_page = int((parsed.source_references or {}).get("dates_source_page") or 0)
            test_date_evidence_excerpt = next((
                line.strip()[:1200]
                for page_number, page_text in pages
                if int(page_number) == parsed_test_date_page
                for line in page_text.splitlines()
                if parsed_test_date
                and parsed_test_date in line
                and re.search(r"(?i)(aplica[çc][ãa]o da[s]? prova[s]?|data da prova)", line)
            ), "")
            parsed_board_name = str(parsed.exam_board or "").strip()
            parsed_board_key = cls.normalize_text(parsed_board_name)
            board_evidence_candidate = next((
                {
                    "value": parsed_board_name, "document_id": str(doc.id),
                    "document_sha256": doc.sha256_hash, "page": int(page_number),
                    "excerpt": line.strip()[:1200],
                    "method": "deterministic_labeled_board_parser",
                }
                for page_number, page_text in pages
                for line in page_text.splitlines()
                if parsed_board_key and parsed_board_key in cls.normalize_text(line)
                and any(marker in cls.normalize_text(line) for marker in (
                    "banca organizadora", "banca examinadora", "organizadora do concurso",
                    "organizadora do certame", "responsavel pela organizacao",
                    "responsavel pela execucao",
                ))
            ), None)

            notice_obj = ExamNotice(
                exam_id=exam_obj.id,
                notice_number=notice_num[:45],
                version_sequence=next_version,
                is_rectification=is_rectification or (next_version > 1 and is_rectification),
                original_file_path=doc.storage_path,
                parsed_metadata={
                    "canonical_key": cls.compute_exam_canonical_key(org_name, notice_num, exam_year, board_str or ""),
                    "content_fingerprint": content_fp,
                    "organization": org_name,
                    "exam_board": board_str,
                    "test_date": test_date_str,
                    "ai_extracted": bool(ai_positions or ai_disciplines),
                    "position_evidence_candidates": [
                        {
                            "title": candidate.title,
                            "specialty": candidate.specialty or None,
                            "page": candidate.source_page,
                            "excerpt": candidate.source_excerpt,
                            "method": "deterministic_notice_parser",
                        }
                        for candidate in parsed.positions
                        if candidate.source_excerpt and candidate.source_page > 0
                    ],
                    "test_date_evidence_candidate": ({
                        "value": parsed_test_date,
                        "document_id": str(doc.id),
                        "document_sha256": doc.sha256_hash,
                        "page": parsed_test_date_page,
                        "excerpt": test_date_evidence_excerpt,
                        "method": "deterministic_date_label_parser",
                    } if parsed_test_date and test_date_evidence_excerpt else None),
                    "exam_board_evidence_candidate": board_evidence_candidate,
                },
            )
            db.add(notice_obj)
            await db.flush()

            # Registra TODOS os cargos reais extraídos (deduplicados, sem inventar Cargo Geral quando houver cargos reais)
            created_positions: List[ExamPosition] = []
            created_position: Optional[ExamPosition] = None
            for candidate in parsed.positions:
                position = ExamPosition(
                    notice_id=notice_obj.id,
                    title=candidate.title[:250],
                    specialty=candidate.specialty[:100] or None,
                    area=candidate.specialty[:100] or None,
                    education_level=candidate.education_level,
                    requirements=candidate.requirements,
                    salary_raw=candidate.salary,
                    vacancies_direct=candidate.vacancies_direct,
                    vacancies_cr=candidate.vacancies_cr,
                    validation_status=(
                        "VALIDATED"
                        if (candidate.source_page > 0 and candidate.source_excerpt)
                        else "EXTRACTED"
                    ),
                )
                db.add(position)
                created_positions.append(position)
            await db.flush()
            created_position = created_positions[0] if len(created_positions) == 1 else None

            # ETAPA 4: Pesquisa e Comparação com a Base Existente
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.RESEARCHING, 4,
                "Consultando materiais e questões existentes."
            )

            created_disciplines: List[Discipline] = []
            total_topics_created = 0
            if ai_disciplines:
                seen_disc = set()
                for d_idx, d_raw in enumerate(ai_disciplines):
                    d_name = str(d_raw.get("name") or "").strip()
                    if not d_name:
                        continue
                    d_key = cls.normalize_text(d_name)
                    if d_key in seen_disc:
                        continue
                    seen_disc.add(d_key)
                    try:
                        d_weight = float(d_raw.get("weight") or 1.0)
                    except Exception:
                        d_weight = 1.0
                    db_disc = Discipline(
                        notice_id=notice_obj.id,
                        name=d_name[:145],
                        weight=d_weight,
                        order_index=d_idx,
                    )
                    db.add(db_disc)
                    await db.flush()
                    created_disciplines.append(db_disc)

                    topics_list = [str(t).strip() for t in (d_raw.get("topics") or []) if str(t).strip()]
                    if not topics_list:
                        topics_list = []
                    for t_idx, t_title in enumerate(topics_list):
                        db_topic = Topic(
                            discipline_id=db_disc.id,
                            title=t_title[:450],
                            order_index=t_idx,
                        )
                        db.add(db_topic)
                        total_topics_created += 1
            else:
                parsed_disciplines = parsed.disciplines or []
                for d_idx, d_item in enumerate(parsed_disciplines):
                    db_disc = Discipline(
                        notice_id=notice_obj.id,
                        name=d_item.name[:145],
                        weight=float(d_item.weight or 1.0),
                        order_index=d_idx,
                    )
                    db.add(db_disc)
                    await db.flush()
                    created_disciplines.append(db_disc)

                    topics_list = d_item.topics or []
                    for t_idx, t_title in enumerate(topics_list):
                        db_topic = Topic(
                            discipline_id=db_disc.id,
                            title=t_title,
                            order_index=t_idx,
                        )
                        db.add(db_topic)
                        total_topics_created += 1

            await db.flush()

            # ETAPA 5: Indexação RAG (Com Rastreabilidade de Concurso, Cargo, Disciplina e Página)
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.INDEXING, 5,
                "Indexando conteúdos do edital na base de conhecimento."
            )
            extracted_chunks = DocumentParserService.semantic_chunking(pages)
            await qdrant_service.ensure_collection_exists()

            for ch in extracted_chunks[:80]:
                point_id = str(uuid.uuid4())
                chunk_meta = {
                    "document_id": str(doc.id),
                    "document_title": doc.title,
                    "document_version": notice_obj.version_sequence,
                    "exam_id": str(exam_obj.id),
                    "position_id": str(created_position.id) if pos_override and created_position else None,
                    "page_number": ch.page_number,
                    "is_shared_catalog": bool(doc.metadata_payload.get("is_shared_catalog", True)),
                    "user_id": str(job.user_id),
                }
                db_chunk = DocumentChunk(
                    document_id=doc.id,
                    qdrant_point_id=point_id,
                    chunk_index=ch.chunk_index,
                    page_number=ch.page_number,
                    chapter_or_section=ch.chapter_or_section,
                    text_content=ch.text,
                    token_count_estimate=ch.token_count_estimate,
                    metadata_payload=chunk_meta,
                )
                db.add(db_chunk)

            doc.total_chunks = len(extracted_chunks[:80])
            doc.status = DocumentStatusEnum.COMPLETED
            doc.official_notice_id = notice_obj.id
            doc.metadata_payload = {
                **doc.metadata_payload,
                "doc_category": "EDITAL_PRINCIPAL",
                "content_fingerprint": content_fp,
                "notice_id": str(notice_obj.id),
                "position_id": str(created_position.id) if pos_override and created_position else None,
            }
            from app.services.document_provenance import build_document_provenance, is_synthetic_document
            _det_blocks, _ = (
                ExamNoticeParserService.extract_scoped_syllabus(pages, [p.title for p in created_positions])
                if created_positions else ([], set())
            )
            _has_det_syl = bool(_det_blocks and any(b.topics for b in _det_blocks))
            _sample_txt = pages[0][1] if pages else ""
            _is_syn = is_synthetic_document(doc.title, _sample_txt)
            _prov = build_document_provenance(
                declared_origin="user_upload",
                sha256_hash=doc.sha256_hash,
                content_fingerprint=content_fp,
                official_source_url=doc.official_source_url,
                extraction_status="completed",
                structural_validation_status="valid" if created_positions else "incomplete",
                syllabus_validation_status="validated" if _has_det_syl else "missing",
                human_review_status="not_reviewed",
                is_synthetic=_is_syn,
            )
            # NUNCA usar upload:// ou reviewed_source ficticio como verificacao oficial!
            doc.metadata_payload = {
                **doc.metadata_payload,
                "provenance": _prov,
                "is_synthetic": _is_syn,
            }
            await db.flush()
            validated_topics = await cls.link_verified_document_syllabus(
                db, notice_obj, doc, created_positions, pages,
            )
            validated_disciplines = [
                discipline for discipline in created_disciplines
                if discipline.validation_status == "VALIDATED"
            ]

            # ETAPA 6: Construção do Plano-Base Compartilhado e do Plano Individual do Aluno
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.BUILDING_STUDY_PLAN, 6,
                "Organizando seu plano de estudos."
            )

            template_structure = {
                "exam_title": exam_obj.title,
                "board_name": board_obj.name if board_obj else None,
                "position_title": created_position.title if created_position else "Geral",
                "disciplines": [
                    {"id": str(d.id), "name": d.name, "weight": d.weight}
                    for d in validated_disciplines
                ],
            }
            template = StudyPlanTemplate(
                exam_id=exam_obj.id,
                notice_id=notice_obj.id,
                position_id=created_position.id if created_position else None,
                title=(f"Plano-Base: {exam_obj.title} ({created_position.title if created_position else 'Geral'})")[:255],
                structure_json=template_structure,
                total_disciplines=len(validated_disciplines),
                total_topics=validated_topics,
                is_validated=validated_topics > 0,
            )
            db.add(template)
            await db.flush()

            auto_pos_id = (
                created_position.id
                if (created_position and len(created_positions) == 1)
                else None
            )
            await cls.link_exam_to_user(
                db,
                job.user_id,
                exam_obj.id,
                position_id=auto_pos_id,
            )
            user_plan = await cls._ensure_user_study_plan_from_exam(db, job.user_id, exam_obj.id)

            # ETAPA 7: Investigação Documental Autônoma + Validação 8 Camadas (SSOT)
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.VALIDATING_OUTPUT, 7,
                "Validando evidências oficiais e investigando documentos complementares."
            )
            research_result = None
            try:
                from app.services.document_research_agent import investigate_exam_official_sources
                research_result = await investigate_exam_official_sources(
                    db,
                    exam_obj.id,
                    user_id=job.user_id,
                    position_id=auto_pos_id,
                    notice_id=notice_obj.id,
                    trigger="auto_upload",
                )
            except Exception as res_exc:
                logger.warning(f"[CatalogPipelineService] Investigação autônoma/SSOT falhou sem bloquear upload: {res_exc}")

            # Research may have resolved a previously missing official syllabus.
            # Recompute the student's plan only after the canonical SSOT pass.
            user_plan = await cls._ensure_user_study_plan_from_exam(db, job.user_id, exam_obj.id)
            pending_critical_dependency = await db.scalar(text("""
                SELECT EXISTS (
                    SELECT 1 FROM exam_document_dependencies
                    WHERE exam_id = :exam_id AND notice_id = :notice_id
                      AND criticality = 'CRITICAL'
                      AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                )
            """), {"exam_id": exam_obj.id, "notice_id": notice_obj.id})

            # ETAPA 8: Publicação e Notificação Persistente
            elapsed_ms = int((time.time() - t_start) * 1000)
            job.dedup_resolution = "rectification_processed" if is_rectification else "new_exam_processed"
            job.result_metadata = {
                "exam_id": str(exam_obj.id),
                "notice_id": str(notice_obj.id),
                "position_id": str(created_position.id) if created_position else None,
                "template_id": str(template.id),
                "user_study_plan_id": str(user_plan.id) if user_plan else None,
                "disciplines_count": len(created_disciplines),
                "topics_count": total_topics_created,
                "chunks_indexed": doc.total_chunks,
                "duration_ms": elapsed_ms,
            }
            job.completed_at = datetime.now(timezone.utc)

            if user_plan:
                notification_title = "Seu plano de estudos está pronto!"
                notification_message = "Seu plano de estudos está disponível para o cargo selecionado."
                action_label, action_url = "ACESSAR MEU PLANO DE ESTUDOS", "/cronograma"
            elif total_topics_created:
                notification_title = "Conteúdo parcialmente validado"
                notification_message = "Validamos parte do conteúdo. O restante permanece pendente e não será tratado como conteúdo oficial completo."
                action_label, action_url = "ACOMPANHAR EDITAL", "/concursos"
            elif created_position or parsed.positions:
                if pending_critical_dependency:
                    notification_title = "Documento complementar necessário"
                    notification_message = (
                        "Identificamos os cargos, mas o conteúdo programático oficial continua pendente. "
                        "Envie o documento complementar indicado no edital; nenhum conteúdo foi inventado."
                    )
                elif research_result and research_result.get("documents_discovered"):
                    notification_title = "Conteúdo parcialmente validado"
                    notification_message = (
                        "A pesquisa localizou documentação oficial, mas ela ainda não comprova todo o conteúdo "
                        "programático necessário para liberar o plano."
                    )
                else:
                    notification_title = "Cargos identificados; conteúdo programático pendente"
                    notification_message = "Identificamos os cargos, mas não encontramos tópicos oficiais suficientes para liberar um plano contextualizado."
                action_label, action_url = "ACOMPANHAR EDITAL", "/concursos"
            else:
                notification_title = "Edital recebido; análise concluída"
                notification_message = "O edital foi recebido. A validação do conteúdo oficial permanece pendente."
                action_label, action_url = "ACOMPANHAR EDITAL", "/concursos"
            notice = (await db.execute(
                select(Notification).where(Notification.job_id == job.id).order_by(Notification.created_at.asc()).limit(1)
            )).scalar_one_or_none()
            if notice:
                notice.exam_id = exam_obj.id
                notice.title = notification_title
                notice.message = notification_message
                notice.action_label = action_label
                notice.action_url = action_url
            else:
                db.add(Notification(
                    user_id=job.user_id, exam_id=exam_obj.id, job_id=job.id,
                    title=notification_title, message=notification_message,
                    action_label=action_label, action_url=action_url,
                ))
            await db.flush()
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.COMPLETED, 8,
                "Plano de estudos concluído." if user_plan else "Edital recebido. O conteúdo oficial aguarda validação.",
                details=job.result_metadata,
                duration_ms=elapsed_ms,
            )
            return job

        except Exception as exc:
            logger.error(f"[CatalogPipelineService] Falha no job {job_id}: {exc}")
            await db.rollback()
            job = (await db.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))).scalar_one_or_none()
            if not job:
                raise
            doc = (
                (await db.execute(select(Document).where(Document.id == job.document_id))).scalar_one_or_none()
                if job.document_id
                else None
            )
            job.retry_count += 1
            job.error_message = str(exc)
            job.status = ProcessingJobStatusEnum.FAILED.value
            job.current_stage_message = f"O processamento não pôde ser concluído: {str(exc)}"
            notice = (await db.execute(
                select(Notification).where(Notification.job_id == job.id).order_by(Notification.created_at.asc()).limit(1)
            )).scalar_one_or_none()
            if notice:
                notice.title = "O processamento do edital foi interrompido"
                notice.message = "Não foi possível concluir a análise. O conteúdo não será tratado como validado."
                notice.action_label = "ACOMPANHAR EDITAL"
                notice.action_url = "/concursos"
            if doc:
                doc.status = DocumentStatusEnum.FAILED
                doc.error_message = str(exc)
            db.add(
                ProcessingJobEvent(
                    job_id=job.id,
                    stage=ProcessingJobStatusEnum.FAILED.value,
                    message=job.current_stage_message,
                    details_json={"error": str(exc), "retry_count": job.retry_count},
                )
            )
            await db.commit()
            return job

    @classmethod
    async def link_verified_document_syllabus(cls, db, notice, document, positions, pages) -> int:
        """Publish only associations named in a verified document and backed by indexed pages."""
        from app.services.evidence_validation import find_contextual_excerpt
        from app.services.ssot_engine import (
            DisciplineScopeTypeEnum,
            InfoValidationStatusEnum,
            _official_document_matches_scope,
            ensure_ssot_schema,
            link_discipline_to_position,
        )

        eligible = {
            position.title: position
            for position in positions
            if _official_document_matches_scope(document, notice.id, position.id)
        }
        if not eligible:
            return 0
        await ensure_ssot_schema(db)
        # A single notice owns discipline and topic creation across parallel uploads.
        await db.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:scope))"),
            {"scope": f"ssot-ingestion:{notice.id}"},
        )
        indexed_pages = set(
            (await db.scalars(select(DocumentChunk.page_number).where(DocumentChunk.document_id == document.id))).all()
        )
        blocks, completed = ExamNoticeParserService.extract_scoped_syllabus(pages, list(eligible))
        page_texts = {int(number): content for number, content in pages}
        existing = (await db.scalars(
            select(Discipline).where(Discipline.notice_id == notice.id).order_by(Discipline.order_index, Discipline.id)
        )).all()
        disciplines = {cls.normalize_text(row.name): row for row in reversed(existing)}
        scoped_topics = (await db.scalars(
            select(Topic).join(Discipline).where(Discipline.notice_id == notice.id)
        )).all()
        topics = {
            (topic.discipline_id, topic.scope_position_id, cls.normalize_text(topic.title)): topic
            for topic in scoped_topics
        }
        validated = InfoValidationStatusEnum.VALIDATED.value
        linked_topics: set[uuid.UUID] = set()
        complete_positions: set[str] = set()
        for block in blocks:
            if block.discipline_page not in indexed_pages or len(block.discipline) > 150:
                continue
            discipline_key = cls.normalize_text(block.discipline)
            if not discipline_key:
                continue
            discipline = disciplines.get(discipline_key)
            if discipline is None:
                discipline = Discipline(
                    notice_id=notice.id, name=block.discipline, order_index=len(disciplines),
                )
                db.add(discipline)
                await db.flush()
                disciplines[discipline_key] = discipline

            for name in block.positions:
                position = eligible[name]
                scope = (
                    DisciplineScopeTypeEnum.COMMON_ALL if block.common_all
                    else DisciplineScopeTypeEnum.SPECIALTY_SPECIFIC if position.specialty
                    else DisciplineScopeTypeEnum.SPECIFIC
                )
                await link_discipline_to_position(
                    db, exam_id=notice.exam_id, notice_id=notice.id, position_id=position.id,
                    discipline_id=discipline.id, scope_type=scope.value, validation_status=validated,
                    evidence_document_id=document.id, evidence_page=block.discipline_page,
                    evidence_excerpt=find_contextual_excerpt(
                        page_texts.get(block.discipline_page, ""), block.discipline,
                        position_title=None if block.common_all else position.title,
                    ) or block.discipline,
                )
                position.validation_status = validated
                discipline.validation_status = validated
                discipline.evidence_document_id = document.id
                discipline.evidence_page = block.discipline_page

                position_scope = None if block.common_all else position.id
                for title, page in block.topics:
                    if page not in indexed_pages or len(title) > 450:
                        continue
                    key = (discipline.id, position_scope, cls.normalize_text(title))
                    topic = topics.get(key)
                    if topic is None:
                        topic = Topic(discipline_id=discipline.id, title=title, scope_position_id=position_scope)
                        db.add(topic)
                        topics[key] = topic
                    topic.validation_status = validated
                    topic.evidence_document_id = document.id
                    topic.evidence_page = page
                    topic.evidence_excerpt = find_contextual_excerpt(
                        page_texts.get(page, ""), title,
                        position_title=None if block.common_all else position.title,
                    ) or title
                    await db.flush()
                    linked_topics.add(topic.id)
                    if name in completed:
                        complete_positions.add(str(position.id))
        previous = document.metadata_payload or {}
        document.metadata_payload = {**previous, "complete_syllabus_positions": sorted(complete_positions)}
        return len(linked_topics)

    @classmethod
    async def link_exam_to_user(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        exam_id: uuid.UUID,
        position_id: Optional[uuid.UUID] = None,
    ) -> UserExam:
        """Vincula um concurso do catálogo compartilhado à área pessoal do aluno (idempotente)."""
        stmt = select(UserExam).where(
            UserExam.user_id == user_id,
            UserExam.exam_id == exam_id,
        )
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing:
            if position_id:
                existing.position_id = position_id
            return existing

        ue = UserExam(
            user_id=user_id,
            exam_id=exam_id,
            position_id=position_id,
            is_primary=True,
        )
        db.add(ue)
        await db.flush()
        return ue

    @classmethod
    async def _ensure_user_study_plan_from_exam(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        exam_id: uuid.UUID,
    ) -> Optional[StudyPlan]:
        """
        Gera ou recupera o plano de estudos individual do aluno para o concurso selecionado,
        baseado nas disciplinas e tópicos reais do edital, mantendo total isolamento entre usuários.
        """
        exam = await db.get(Exam, exam_id)
        if not exam:
            return None
        enrollment = (
            await db.execute(
                select(UserExam).where(UserExam.user_id == user_id, UserExam.exam_id == exam_id)
            )
        ).scalar_one_or_none()
        if enrollment is None or enrollment.position_id is None:
            return None

        from app.services.ssot_engine import get_latest_ssot_snapshot

        snapshot = await get_latest_ssot_snapshot(db, exam_id, position_id=enrollment.position_id)
        if (snapshot.get("readiness_matrix", {}).get("cronograma") or {}).get("allowed") is not True:
            return None
        items = [
            (discipline, topic)
            for discipline in snapshot["official_facts"]["validated_disciplines"]
            for topic in discipline["topics"][:12]
            if topic["validation_status"] == "VALIDATED"
        ]
        if not items:
            return None
        position_id = uuid.UUID(snapshot["position_id"])
        notice_id = uuid.UUID(snapshot["notice_id"])
        snapshot_id = uuid.UUID(snapshot["snapshot_id"])
        existing_plan = (
            await db.execute(select(StudyPlan).where(
                StudyPlan.user_id == user_id,
                StudyPlan.exam_id == exam_id,
                StudyPlan.position_id == position_id,
                StudyPlan.notice_id == notice_id,
                StudyPlan.ssot_snapshot_id == snapshot_id,
                StudyPlan.is_active.is_(True),
            ))
        ).scalars().first()
        if existing_plan:
            return existing_plan

        plan = StudyPlan(
            user_id=user_id,
            exam_id=exam.id,
            position_id=position_id,
            notice_id=notice_id,
            ssot_snapshot_id=snapshot_id,
            title=f"Cronograma Personalizado — {exam.title}",
            hours_per_day=3.0,
            days_per_week=6,
            is_active=True,
        )
        db.add(plan)
        await db.flush()

        for offset, (discipline, topic) in enumerate(items):
            db.add(
                StudyPlanItem(
                    study_plan_id=plan.id,
                    discipline_id=uuid.UUID(discipline["id"]),
                    topic_id=uuid.UUID(topic["id"]),
                    title=f"{discipline['name']}: {topic['title'][:110]}",
                    item_type="theory" if offset % 2 == 0 else "questions",
                    target_date=date.today() + timedelta(days=offset // 2),
                    allocated_minutes=60 if offset % 2 == 0 else 45,
                    is_completed=False,
                )
            )

        await db.flush()
        return plan

    @classmethod
    async def review_document_origin(
        cls, db: AsyncSession, *, exam_id: uuid.UUID, document_id: uuid.UUID,
        reviewer_id: uuid.UUID, source_url: str,
    ) -> Dict[str, Any]:
        """A reviewer attests an official URL and the server verifies the exact published bytes."""
        from urllib.parse import urlsplit

        from app.services.document_research_agent import verify_document_pertinence
        from app.services.document_security import safe_fetch_pdf_from_url

        document = (await db.scalars(
            select(Document).where(Document.id == document_id, Document.exam_id == exam_id)
        )).one_or_none()
        metadata = (document.metadata_payload or {}) if document else {}
        if (
            document is None
            or document.status != DocumentStatusEnum.COMPLETED
            or metadata.get("doc_category") not in ("EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR")
            or not metadata.get("requested_shared_catalog", metadata.get("is_shared_catalog", False))
            or document.official_notice_id is None
        ):
            raise ValueError("Este documento não está disponível para validação oficial.")
        parsed_url = urlsplit(source_url)
        if parsed_url.scheme != "https" or parsed_url.username or parsed_url.password:
            raise ValueError("Informe o endereço HTTPS público da publicação oficial.")

        notice = await db.get(ExamNotice, document.official_notice_id)
        exam = await db.get(Exam, exam_id)
        if notice is None or notice.exam_id != exam_id or exam is None:
            raise ValueError("O documento não possui uma versão válida deste concurso.")
        content, _ = await safe_fetch_pdf_from_url(source_url)
        if hashlib.sha256(content).hexdigest() != document.sha256_hash:
            raise ValueError("O arquivo publicado na fonte informada é diferente do arquivo enviado.")
        pages = DocumentParserService.extract_text_from_file(Path(document.storage_path), document.file_type)
        pertinent, _ = verify_document_pertinence(
            "\n".join(text for _, text in pages),
            organization=exam.organization, notice_number=notice.notice_number,
            year=exam.year, exam_title=exam.title,
        )
        if not pertinent:
            raise ValueError("O arquivo não comprova o órgão e o número e ano deste edital.")
        document.official_verification_status = "verified"
        document.official_verification_method = "reviewed_source"
        document.official_source_url = source_url
        document.official_verified_by = reviewer_id
        document.official_verified_at = datetime.now(timezone.utc)
        document.metadata_payload = {**metadata, "is_shared_catalog": True}
        await db.flush()
        # Cargo candidates remain pending until their exact title is found in
        # the verified notice page and the deterministic parser supplies a
        # source excerpt. Keep this provenance in the existing notice metadata.
        if metadata.get("doc_category") == "EDITAL_PRINCIPAL":
            parsed_notice = ExamNoticeParserService.parse_notice_text(pages)
            page_texts = {int(page): text for page, text in pages}
            persisted_positions = (await db.scalars(
                select(ExamPosition).where(ExamPosition.notice_id == notice.id)
            )).all()
            verified_refs = []
            for position in persisted_positions:
                candidate = next((
                    item for item in parsed_notice.positions
                    if cls.normalize_text(item.title) == cls.normalize_text(position.title)
                    and cls.normalize_text(item.specialty or "") == cls.normalize_text(position.specialty or "")
                    and item.source_excerpt
                    and item.source_page in page_texts
                    and cls.normalize_text(item.source_excerpt) in cls.normalize_text(page_texts[item.source_page])
                    and cls.normalize_text(item.title) in cls.normalize_text(item.source_excerpt)
                ), None)
                if candidate is None:
                    continue
                position.validation_status = "VALIDATED"
                verified_refs.append({
                    "position_id": str(position.id), "title": position.title,
                    "specialty": position.specialty, "document_id": str(document.id),
                    "document_sha256": document.sha256_hash, "page": candidate.source_page,
                    "excerpt": candidate.source_excerpt,
                    "method": "verified_official_notice_deterministic_match",
                })
            notice.parsed_metadata = {
                **(notice.parsed_metadata or {}),
                "validated_position_evidence": verified_refs,
            }
            await db.flush()
        result = await cls._reanalyze_document_syllabus(db, notice, document, pages)
        return {"document_id": str(document.id), "verification_status": "verified", **result}

    @classmethod
    async def _reanalyze_document_syllabus(cls, db, notice, document, pages) -> Dict[str, Any]:
        from app.services.ssot_engine import _official_document_matches_scope, validate_and_consolidate_ssot

        positions = (await db.scalars(
            select(ExamPosition).where(ExamPosition.notice_id == notice.id)
        )).all()
        published = await cls.link_verified_document_syllabus(db, notice, document, positions, pages)
        await db.commit()
        for position in positions:
            if _official_document_matches_scope(document, notice.id, position.id):
                # Ingestion may have loaded this notice's discipline/topic graph
                # before linking evidence. Revalidate from committed rows with a
                # fresh identity map to avoid publishing a stale snapshot.
                async with AsyncSessionLocal() as validation_db:
                    await validate_and_consolidate_ssot(
                        validation_db, notice.exam_id, notice_id=notice.id,
                        position_id=position.id, trigger="verified_document_reanalysis",
                    )
        return {
            "exam_id": str(notice.exam_id), "notice_id": str(notice.id),
            "positions_total": len(positions), "validated_topics_from_document": published,
        }

    @classmethod
    async def reanalyze_exam_notice_with_ai(
        cls, db: AsyncSession, exam_id: uuid.UUID, notice_id: Optional[uuid.UUID] = None,
    ) -> Dict[str, Any]:
        query = select(ExamNotice).where(ExamNotice.exam_id == exam_id)
        if notice_id is not None:
            query = query.where(ExamNotice.id == notice_id)
        notice = (await db.scalars(query.order_by(ExamNotice.version_sequence.desc()).limit(1))).first()
        if notice is None:
            raise ValueError("A versão do edital não foi localizada.")
        document = (await db.scalars(select(Document).where(
            Document.exam_id == exam_id,
            Document.official_notice_id == notice.id,
            Document.official_verification_status == "verified",
            Document.metadata_payload["doc_category"].astext == "EDITAL_PRINCIPAL",
        ).order_by(Document.official_verified_at.desc()).limit(1))).first()
        if document is None:
            raise ValueError("Valide a origem do edital antes de reanalisar seu conteúdo oficial.")
        pages = DocumentParserService.extract_text_from_file(Path(document.storage_path), document.file_type)
        return await cls._reanalyze_document_syllabus(db, notice, document, pages)

    @classmethod
    async def ingest_exam_document(
        cls,
        db: AsyncSession,
        *,
        user_id: Optional[uuid.UUID],
        exam_id: uuid.UUID,
        filename: str,
        file_bytes: bytes,
        content_type: str = "application/pdf",
        doc_category: str = "EDITAL_COMPLEMENTAR",
        doc_subtype: str = "PROGRAMA_PROVA",
        title: Optional[str] = None,
        position_id: Optional[uuid.UUID] = None,
        notice_id: Optional[uuid.UUID] = None,
        extract_syllabus: bool = True,
        is_shared_catalog: bool = True,
        verified_source_url: Optional[str] = None,
        system_ingestion: bool = False,
    ) -> Dict[str, Any]:
        """
        Ingere um novo documento vinculado a um concurso do catálogo:
        - EDITAL_COMPLEMENTAR: programa de prova, retificação, anexo, bibliografia oficial.
          Indexa na base RAG e (se extract_syllabus=True) extrai disciplinas e tópicos reais via IA.
        - MATERIAL_ESTUDO: livros em PDF, apostilas, resumos, legislação comentada.
          Indexa profundamente na base RAG (até 500 trechos) sem alterar o edital oficial.
        """
        import hashlib
        import re
        from pathlib import Path as _Path

        category = (doc_category or "EDITAL_COMPLEMENTAR").strip().upper()
        if category not in ("EDITAL_COMPLEMENTAR", "MATERIAL_ESTUDO"):
            raise ValueError("Categoria inválida. Use EDITAL_COMPLEMENTAR ou MATERIAL_ESTUDO.")
        requested_shared_catalog = is_shared_catalog and category != "MATERIAL_ESTUDO"
        is_shared_catalog = bool(verified_source_url and requested_shared_catalog)
        if user_id is None and not (
            system_ingestion and category == "EDITAL_COMPLEMENTAR" and verified_source_url and is_shared_catalog
        ):
            raise ValueError("Documentos sem proprietário só podem vir da pesquisa oficial interna autorizada.")
        if system_ingestion and user_id is not None:
            raise ValueError("A ingestão de sistema não pode representar um usuário humano.")

        if not file_bytes:
            raise ValueError("O arquivo enviado está vazio.")
        if len(file_bytes) > 45 * 1024 * 1024:
            raise ValueError("O arquivo excede o limite de 45 MB.")

        ext = _Path(filename or "documento.pdf").suffix.lower()
        if ext not in (".pdf", ".txt", ".md", ".docx", ".png", ".jpg", ".jpeg", ".webp"):
            raise ValueError("Formato não suportado. Envie arquivos PDF, DOCX, TXT, MD ou imagens (PNG/JPG).")
        if ext == ".pdf" and not file_bytes[:8].startswith(b"%PDF"):
            raise ValueError("Arquivo PDF inválido ou corrompido (assinatura %PDF ausente).")

        exam_obj = (
            await db.execute(
                select(Exam)
                .where(Exam.id == exam_id)
                .options(
                    selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
                    selectinload(Exam.notices).selectinload(ExamNotice.positions),
                )
            )
        ).scalar_one_or_none()
        if not exam_obj:
            raise ValueError("Concurso não encontrado no catálogo.")

        selected_position = None
        target_notice = next((notice for notice in exam_obj.notices if notice.id == notice_id), None)
        if notice_id is not None and target_notice is None:
            raise ValueError("Versão documental não pertence ao concurso informado.")
        if position_id is not None:
            for notice in ([target_notice] if target_notice else exam_obj.notices):
                selected_position = next((p for p in notice.positions if p.id == position_id), None)
                if selected_position is not None:
                    target_notice = notice
                    break
            if selected_position is None:
                raise ValueError("Cargo não pertence ao concurso informado.")
        elif category == "EDITAL_COMPLEMENTAR" and target_notice is None:
            target_notice = max(exam_obj.notices, key=lambda notice: notice.version_sequence, default=None)
        if category == "EDITAL_COMPLEMENTAR" and target_notice is None:
            raise ValueError("Associe o documento complementar a uma versão de edital existente.")

        notice_key = str(target_notice.id) if target_notice else None
        position_key = str(position_id) if position_id else None
        sha256_hex = hashlib.sha256(file_bytes).hexdigest()
        duplicate = select(Document).where(
            Document.exam_id == exam_id,
            Document.sha256_hash == sha256_hex,
            Document.metadata_payload["doc_category"].astext == category,
            Document.metadata_payload["notice_id"].astext == notice_key,
            Document.metadata_payload["position_id"].astext == position_key,
        )
        duplicate = duplicate.where(or_(Document.user_id == user_id, access.shared_document()))
        existing_doc = (
            await db.execute(duplicate)
        ).scalars().first()
        if existing_doc:
            return {
                "status": "duplicate_reused",
                "document_id": str(existing_doc.id),
                "title": existing_doc.title,
                "doc_category": (existing_doc.metadata_payload or {}).get("doc_category", category),
                "total_pages": existing_doc.total_pages or 0,
                "total_chunks": existing_doc.total_chunks or 0,
                "disciplines_added": 0,
                "topics_added": 0,
                "message": f"Este documento ('{existing_doc.title}') já estava ingerido neste concurso e foi reutilizado.",
            }

        storage_dir = _Path(settings.STORAGE_DIR) / "exam_documents" / str(exam_id)
        if category == "MATERIAL_ESTUDO" and user_id is not None:
            storage_dir /= str(user_id)
        if notice_key is not None:
            storage_dir /= notice_key
        if position_key is not None:
            storage_dir /= position_key
        storage_dir.mkdir(parents=True, exist_ok=True)
        safe_name = re.sub(r"[^a-zA-Z0-9._-]+", "_", _Path(filename or "documento.pdf").name)[:120]
        dest_path = storage_dir / f"{sha256_hex[:16]}_{safe_name}"
        dest_path.write_bytes(file_bytes)

        mime = "text/plain" if ext in (".txt", ".md") else "application/pdf"
        pages = DocumentParserService.extract_text_from_file(dest_path, mime)
        if not pages or sum(len(t.strip()) for _, t in pages) < 30:
            try:
                dest_path.unlink(missing_ok=True)
            except Exception:
                pass
            raise ValueError("Não foi possível extrair texto legível do arquivo (PDF pode ser apenas imagem/escaneado).")

        doc_title = (title or "").strip() or _Path(filename or "Documento").stem.replace("_", " ").strip()[:220]
        extracted_chunks = DocumentParserService.semantic_chunking(pages)
        max_chunks = 500 if category == "MATERIAL_ESTUDO" else 200
        chunks_to_save = extracted_chunks[:max_chunks]

        doc_meta = {
            "doc_category": category,
            "doc_subtype": (doc_subtype or ("LIVRO_PDF" if category == "MATERIAL_ESTUDO" else "PROGRAMA_PROVA")).strip().upper(),
            "notice_id": notice_key,
            "position_id": position_key,
            "position_title": selected_position.title if selected_position else None,
            "is_shared_catalog": is_shared_catalog,
            "requested_shared_catalog": requested_shared_catalog,
            **({"uploaded_by_user_id": str(user_id)} if user_id else {
                "ingestion_actor": "system_monitor", "system_ingested": True,
            }),
        }

        doc = Document(
            user_id=user_id,
            exam_id=exam_id,
            title=doc_title,
            original_filename=safe_name,
            storage_path=str(dest_path),
            file_type=mime,
            file_size_bytes=len(file_bytes),
            sha256_hash=sha256_hex,
            status=DocumentStatusEnum.COMPLETED,
            total_pages=len(pages),
            total_chunks=len(chunks_to_save),
            metadata_payload=doc_meta,
            official_notice_id=target_notice.id if category == "EDITAL_COMPLEMENTAR" else None,
        )
        db.add(doc)
        await db.flush()

        for ch in chunks_to_save:
            point_id = str(uuid.uuid4())
            chunk_meta = {
                "document_id": str(doc.id),
                "document_title": doc.title,
                "doc_category": category,
                "doc_subtype": doc_meta["doc_subtype"],
                "exam_id": str(exam_id),
                "notice_id": notice_key,
                "document_version": target_notice.version_sequence if target_notice else None,
                "position_id": position_key,
                "page_number": ch.page_number,
                "is_shared_catalog": bool(is_shared_catalog),
                "user_id": str(user_id) if user_id else None,
                "ingestion_actor": "system_monitor" if system_ingestion else "user_upload",
            }
            db.add(
                DocumentChunk(
                    document_id=doc.id,
                    qdrant_point_id=point_id,
                    chunk_index=ch.chunk_index,
                    page_number=ch.page_number,
                    chapter_or_section=ch.chapter_or_section,
                    text_content=ch.text,
                    token_count_estimate=ch.token_count_estimate,
                    metadata_payload=chunk_meta,
                )
            )

        # This session factory disables autoflush. The canonical syllabus linker
        # queries indexed page numbers below, so persist pending chunks first.
        await db.flush()

        positions_added = 0
        disciplines_added = 0
        topics_added = 0
        ai_linked_topics = 0

        # Para qualquer documento complementar do edital (portal oficial ou enviado pelo usuário),
        # lê, extrai e estrutura automaticamente cargos, disciplinas e tópicos reais via IA
        # e vincula com evidência documental ao cargo selecionado no SSOT.
        if category == "EDITAL_COMPLEMENTAR" and target_notice is not None and extract_syllabus:
            try:
                from app.services.contest_dna_service import _extract_positions_and_syllabus_with_gemini
                from app.services.evidence_validation import find_contextual_excerpt
                from app.services.ssot_engine import (
                    DisciplineScopeTypeEnum,
                    InfoValidationStatusEnum,
                    ensure_ssot_schema,
                    link_discipline_to_position,
                )

                header_hint = {
                    "exam_title": exam_obj.title,
                    "organization": exam_obj.organization,
                }
                ai_positions, ai_disciplines, _ = await _extract_positions_and_syllabus_with_gemini(pages, header_hint)

                existing_pos_keys = {
                    cls.normalize_text(p.title) for p in (target_notice.positions or []) if getattr(p, "title", None)
                }
                for p_raw in (ai_positions or []):
                    p_title = str(p_raw.get("title") or p_raw.get("name") or "").strip() if isinstance(p_raw, dict) else str(p_raw).strip()
                    p_key = cls.normalize_text(p_title)
                    if not p_key or p_key in existing_pos_keys:
                        continue
                    existing_pos_keys.add(p_key)
                    db.add(
                        ExamPosition(
                            notice_id=target_notice.id,
                            title=p_title[:250],
                            education_level=(str(p_raw.get("education_level") or "Superior")[:80] if isinstance(p_raw, dict) else "Superior"),
                            vacancies_direct=(int(p_raw.get("vacancies_direct") or 0) if isinstance(p_raw, dict) else 0),
                            vacancies_cr=bool(p_raw.get("vacancies_cr", False)) if isinstance(p_raw, dict) else False,
                            validation_status="VERIFIED_OFFICIAL" if verified_source_url else "EXTRACTED_FROM_COMPLEMENTARY_PDF",
                        )
                    )
                    positions_added += 1

                page_texts_map = {int(pnum): ptxt for pnum, ptxt in (pages or [])}
                default_page = min(page_texts_map.keys()) if page_texts_map else 1

                def _find_evidence_page(needle: str) -> tuple[int, str]:
                    norm_needle = cls.normalize_text(needle)
                    for pnum, ptxt in page_texts_map.items():
                        if norm_needle and norm_needle in cls.normalize_text(ptxt):
                            excerpt = find_contextual_excerpt(ptxt, needle) or needle
                            return pnum, excerpt
                    return default_page, (find_contextual_excerpt(page_texts_map.get(default_page, ""), needle) or needle)

                validated_status = InfoValidationStatusEnum.VALIDATED.value
                has_ai_topics = bool(
                    selected_position is not None
                    and any(
                        isinstance(d, dict) and any(str(t).strip() for t in (d.get("topics") or []))
                        for d in (ai_disciplines or [])
                    )
                )
                if has_ai_topics:
                    from app.services.document_provenance import (
                        build_document_provenance as _build_pre_prov,
                        is_real_institutional_url as _is_real_url,
                        is_synthetic_document as _is_syn_doc,
                    )
                    _pre_real_url = verified_source_url if _is_real_url(verified_source_url) else None
                    _pre_syn = _is_syn_doc(doc.title, pages[0][1] if pages else "")
                    _pre_prov = _build_pre_prov(
                        declared_origin="official_portal" if _pre_real_url else "user_upload",
                        sha256_hash=doc.sha256_hash,
                        official_source_url=_pre_real_url,
                        extraction_status="completed",
                        structural_validation_status="valid",
                        syllabus_validation_status="validated",
                        human_review_status="not_reviewed",
                        is_synthetic=_pre_syn,
                    )
                    doc.official_notice_id = target_notice.id
                    doc.metadata_payload = {
                        **doc_meta,
                        "notice_id": str(target_notice.id),
                        "provenance": _pre_prov,
                        "is_synthetic": _pre_syn,
                        "complete_syllabus_positions": [str(selected_position.id)],
                    }
                    await db.flush()
                    await ensure_ssot_schema(db)

                existing_disc_map = {
                    cls.normalize_text(d.name): d for d in (target_notice.disciplines or [])
                }
                base_idx = len(target_notice.disciplines or [])

                for d_idx, d_raw in enumerate(ai_disciplines or []):
                    d_name = str(d_raw.get("name") or "").strip()
                    if not d_name:
                        continue
                    d_key = cls.normalize_text(d_name)
                    db_disc = existing_disc_map.get(d_key)
                    d_page, d_excerpt = _find_evidence_page(d_name)
                    if not db_disc:
                        try:
                            d_weight = float(d_raw.get("weight") or 1.0)
                        except Exception:
                            d_weight = 1.0
                        db_disc = Discipline(
                            notice_id=target_notice.id,
                            name=d_name[:145],
                            weight=d_weight,
                            order_index=base_idx + d_idx,
                            validation_status=validated_status if selected_position is not None else "LEGACY_UNVERIFIED",
                            evidence_document_id=doc.id if selected_position is not None else None,
                            evidence_page=d_page if selected_position is not None else None,
                            evidence_excerpt=d_excerpt[:500] if selected_position is not None else None,
                        )
                        db.add(db_disc)
                        await db.flush()
                        existing_disc_map[d_key] = db_disc
                        disciplines_added += 1
                    elif selected_position is not None:
                        db_disc.validation_status = validated_status
                        db_disc.evidence_document_id = doc.id
                        db_disc.evidence_page = d_page
                        db_disc.evidence_excerpt = d_excerpt[:500]

                    if selected_position is not None:
                        scope = (
                            DisciplineScopeTypeEnum.SPECIALTY_SPECIFIC
                            if getattr(selected_position, "specialty", None)
                            else DisciplineScopeTypeEnum.SPECIFIC
                        )
                        await link_discipline_to_position(
                            db,
                            exam_id=target_notice.exam_id,
                            notice_id=target_notice.id,
                            position_id=selected_position.id,
                            discipline_id=db_disc.id,
                            scope_type=scope.value,
                            validation_status=validated_status,
                            evidence_document_id=doc.id,
                            evidence_page=d_page,
                            evidence_excerpt=d_excerpt[:500],
                        )
                        selected_position.validation_status = validated_status

                    existing_topic_rows = (
                        await db.execute(select(Topic).where(Topic.discipline_id == db_disc.id))
                    ).scalars().all()
                    existing_topics_map = {
                        (t.scope_position_id, cls.normalize_text(t.title)): t
                        for t in existing_topic_rows
                        if t.title
                    }
                    t_base = len(existing_topic_rows)
                    raw_topics = [str(t).strip() for t in (d_raw.get("topics") or []) if str(t).strip()]
                    pos_scope = selected_position.id if selected_position is not None else None
                    for t_idx, t_title in enumerate(raw_topics):
                        t_key = cls.normalize_text(t_title)
                        if not t_key:
                            continue
                        t_page, t_excerpt = _find_evidence_page(t_title)
                        existing_t = existing_topics_map.get((pos_scope, t_key))
                        if existing_t is None:
                            new_t = Topic(
                                discipline_id=db_disc.id,
                                title=t_title[:450],
                                order_index=t_base + t_idx,
                                scope_position_id=pos_scope,
                                validation_status=validated_status if selected_position is not None else "LEGACY_UNVERIFIED",
                                evidence_document_id=doc.id if selected_position is not None else None,
                                evidence_page=t_page if selected_position is not None else None,
                                evidence_excerpt=t_excerpt[:500] if selected_position is not None else None,
                            )
                            db.add(new_t)
                            existing_topics_map[(pos_scope, t_key)] = new_t
                            topics_added += 1
                            if selected_position is not None:
                                ai_linked_topics += 1
                        elif selected_position is not None:
                            existing_t.validation_status = validated_status
                            existing_t.evidence_document_id = doc.id
                            existing_t.evidence_page = t_page
                            existing_t.evidence_excerpt = t_excerpt[:500]
                            ai_linked_topics += 1
            except Exception as syl_exc:
                logger.warning(f"[CatalogPipelineService] Extração de disciplinas do doc complementar falhou: {syl_exc}")

        doc.metadata_payload = {
            **doc_meta,
            "extracted_positions_count": positions_added,
            "extracted_disciplines_count": disciplines_added,
            "extracted_topics_count": topics_added,
        }
        from app.services.document_provenance import build_document_provenance, is_real_institutional_url, is_synthetic_document
        validated_topics = ai_linked_topics
        _target_positions_for_link = [selected_position] if selected_position else list(target_notice.positions)
        _has_det_comp_syllabus = False
        if category == "EDITAL_COMPLEMENTAR" and extract_syllabus and _target_positions_for_link:
            _comp_blocks, _ = ExamNoticeParserService.extract_scoped_syllabus(
                pages, [p.title for p in _target_positions_for_link]
            )
            _has_det_comp_syllabus = bool(_comp_blocks and any(b.topics for b in _comp_blocks))
        _has_ai_comp_syllabus = bool(selected_position is not None and ai_linked_topics > 0)
        _real_url = verified_source_url if is_real_institutional_url(verified_source_url) else None
        _is_syn_comp = is_synthetic_document(doc.title, pages[0][1] if pages else "")
        _comp_prov = build_document_provenance(
            declared_origin="official_portal" if _real_url else "user_upload",
            sha256_hash=doc.sha256_hash,
            official_source_url=_real_url,
            extraction_status="completed",
            structural_validation_status="valid",
            syllabus_validation_status="validated" if (_has_det_comp_syllabus or _has_ai_comp_syllabus) else "missing",
            human_review_status="not_reviewed",
            is_synthetic=_is_syn_comp,
        )
        doc.official_notice_id = target_notice.id
        _complete_positions = [str(selected_position.id)] if _has_ai_comp_syllabus else []
        doc.metadata_payload = {
            **doc.metadata_payload,
            "notice_id": str(target_notice.id),
            "provenance": _comp_prov,
            "is_synthetic": _is_syn_comp,
            "complete_syllabus_positions": _complete_positions,
        }
        if _real_url and category == "EDITAL_COMPLEMENTAR" and is_shared_catalog:
            doc.official_verification_status = "verified"
            doc.official_verification_method = "official_research"
            doc.official_source_url = _real_url
            doc.official_verified_at = datetime.now(timezone.utc)
        await db.flush()
        if (_real_url and category == "EDITAL_COMPLEMENTAR" and is_shared_catalog) or _has_det_comp_syllabus:
            det_validated = await cls.link_verified_document_syllabus(
                db, target_notice, doc,
                _target_positions_for_link,
                pages,
            )
            validated_topics = max(validated_topics, det_validated)
        await db.commit()

        # A extração de disciplinas não comprova que uma pendência documental foi resolvida.
        if category == "EDITAL_COMPLEMENTAR":
            try:
                from app.services.ssot_engine import validate_and_consolidate_ssot
                # This upload loaded the exam's notice/discipline/topic graph
                # before adding evidence. Consolidate in a fresh identity map
                # so the snapshot includes the committed supplement.
                async with AsyncSessionLocal() as validation_db:
                    await validate_and_consolidate_ssot(
                        validation_db, exam_id, position_id=position_id, notice_id=target_notice.id,
                        trigger="user_document_upload",
                    )
            except Exception as ssot_exc:
                logger.warning(f"[CatalogPipelineService] Falha ao revalidar SSOT após doc complementar: {ssot_exc}")

        return {
            "status": "ingested",
            "document_id": str(doc.id),
            "title": doc.title,
            "doc_category": category,
            "doc_subtype": doc_meta["doc_subtype"],
            "position_title": doc_meta["position_title"],
            "total_pages": len(pages),
            "total_chunks": len(chunks_to_save),
            "disciplines_added": disciplines_added,
            "topics_added": topics_added,
            "validated_syllabus_from_document": validated_topics > 0,
            "complete_syllabus_positions": (doc.metadata_payload or {}).get("complete_syllabus_positions", []),
            "message": (
                f"Documento '{doc.title}' ingerido ({len(pages)} pág., {len(chunks_to_save)} trechos indexados"
                + (f", +{disciplines_added} disciplina(s) e +{topics_added} tópico(s)" if disciplines_added or topics_added else "")
                + ")."
            ),
        }

    @classmethod
    async def resume_pending_jobs_on_startup(cls) -> int:
        """Recupera e retoma automaticamente tarefas pendentes ou interrompidas após reinicialização do worker."""
        resumed = 0
        async with AsyncSessionLocal() as db:
            stmt = select(ProcessingJob).where(
                ProcessingJob.status.not_in(
                    [
                        ProcessingJobStatusEnum.COMPLETED.value,
                        ProcessingJobStatusEnum.FAILED.value,
                        ProcessingJobStatusEnum.NEEDS_REVIEW.value,
                    ]
                )
            )
            pending_jobs = list((await db.execute(stmt)).scalars().all())
            for pj in pending_jobs:
                pj.status = ProcessingJobStatusEnum.RETRYING.value
                await db.commit()
                await cls.process_job_pipeline(db, pj.id)
                resumed += 1
        return resumed


catalog_pipeline_service = CatalogPipelineService()
