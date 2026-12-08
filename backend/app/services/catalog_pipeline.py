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

        b_name = (board_name or (exam.board.name if exam.board else "LEGALLE")).upper().strip()
        all_disciplines = [d for notice in exam.notices for d in notice.disciplines]
        if discipline_id:
            target_disciplines = [d for d in all_disciplines if d.id == discipline_id] or all_disciplines
            discipline_label = target_disciplines[0].name if target_disciplines else "Geral"
        else:
            target_disciplines = all_disciplines
            discipline_label = "Todos os Conteúdos (Simulado Geral)"

        # 1. Consulta questões existentes na base permanente
        q_stmt = select(Question).where(Question.exam_id == exam.id)
        if discipline_id:
            q_stmt = q_stmt.where(Question.discipline_id == discipline_id)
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
        reused_count = len(selected_questions)
        missing_count = max(0, quantity - reused_count)
        newly_generated_count = 0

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
                        pool.append({"discipline": d, "topic_title": t.title, "topic_obj": t})
                else:
                    pool.append({"discipline": d, "topic_title": d.name, "topic_obj": None})
            if not pool:
                pool = [{"discipline": None, "topic_title": exam.title, "topic_obj": None}]

            import random
            random.shuffle(pool)

            new_entities: List[Question] = []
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
                if disc and disc.name:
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

                if not disc_chunks:
                    disc_chunks = (
                        await db.execute(chunk_stmt.order_by(func.random()).limit(4))
                    ).all()

                real_excerpts = [
                    f"[Fonte: {doc_title}] {content[:650]}"
                    for content, doc_title in disc_chunks
                    if content and len(content.strip()) > 40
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
                )

                for q_data in ai_batch:
                    if len(new_entities) >= missing_count:
                        break
                    stmt_text = str(q_data.get("statement", "")).strip()
                    if not stmt_text or len(stmt_text) < 25:
                        continue
                    sig = canonical_statement_signature(stmt_text)
                    if sig in all_known_sigs:
                        continue
                    all_known_sigs.add(sig)

                    q_entity = Question(
                        exam_id=exam.id,
                        discipline_id=disc.id if disc else None,
                        topic_id=top_obj.id if top_obj else None,
                        board_id=exam.board_id,
                        question_type=question_type,
                        difficulty_level=difficulty_level,
                        statement=stmt_text,
                        options_json=q_data.get("options", []),
                        correct_option=str(q_data.get("correct_option", "A")).strip().upper()[:1],
                        justification=str(q_data.get("justification", "")).strip() or "Gabarito fundamentado no conteúdo programático.",
                        distractor_explanations=q_data.get("distractor_explanations") or {},
                        source_reference=str(q_data.get("source_reference") or f"{disc.name if disc else discipline_label}")[:255],
                        cognitive_skill=str(q_data.get("cognitive_skill") or "Aplicação Conceitual")[:100],
                        is_ai_generated=True,
                        official_exam_name=f"Questão Inédita IA ({b_name})",
                        content_hash=sig,
                    )
                    db.add(q_entity)
                    await db.flush()
                    if top_obj:
                        db.add(QuestionTopicLink(question_id=q_entity.id, topic_id=top_obj.id))
                    new_entities.append(q_entity)

            if new_entities:
                await db.commit()
                newly_generated_count = len(new_entities)
                selected_questions.extend(new_entities)

        # 3. Persiste exposição imediata de TODAS as questões entregues (nunca mais voltam na geração normal)
        if user_id and selected_questions:
            await record_practice_exposures(db, user_id, [q.id for q in selected_questions])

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
            "reused_questions_count": reused_count,
            "newly_generated_count": newly_generated_count,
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
            )
            .limit(1)
        )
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
                current_stage_message="Plano de estudos concluído (Reutilizado do Catálogo Central).",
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
                    message="Documento idêntico detectado via SHA-256. Estrutura, questões e plano-base reutilizados sem reprocessamento de IA.",
                    details_json={"sha256": sha256_hash, "exam_id": str(existing_doc.exam_id)},
                )
            )
            db.add(
                Notification(
                    user_id=user_id,
                    exam_id=existing_doc.exam_id,
                    job_id=reused_job.id,
                    title="Seu plano de estudos está pronto!",
                    message=(
                        "Concluímos a análise do edital e organizamos os conteúdos necessários para sua preparação. "
                        "Seu plano de estudos já está disponível."
                    ),
                    action_label="ACESSAR MEU PLANO DE ESTUDOS",
                    action_url="/cronograma",
                )
            )
            await db.commit()

            return {
                "job_id": str(reused_job.id),
                "status": reused_job.status,
                "is_duplicate_reused": True,
                "dedup_resolution": "identical_sha256_reused",
                "exam_id": str(existing_doc.exam_id),
                "title": "Seu plano de estudos está pronto!",
                "message": "Este edital já constava no catálogo da plataforma e foi vinculado imediatamente aos seus estudos.",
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
                "is_shared_catalog": is_shared_catalog,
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
        asyncio.create_task(cls.execute_job_in_background(job.id))

        return {
            "job_id": str(job.id),
            "status": job.status,
            "is_duplicate_reused": False,
            "dedup_resolution": "queued_for_ai_pipeline",
            "exam_id": str(target_exam_id) if target_exam_id else None,
            "title": "Seu edital foi recebido!",
            "message": (
                "Nossa Inteligência Artificial está analisando o documento, identificando as disciplinas, "
                "organizando os conteúdos e preparando seu plano de estudos.\n"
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
                    await cls._ensure_user_study_plan_from_exam(db, job.user_id, comp_doc.exam_id)
                    await cls._record_stage(
                        db, job, ProcessingJobStatusEnum.COMPLETED, 8,
                        "Plano de estudos concluído.",
                        details={"dedup_resolution": "textual_equivalence_reused", "exam_id": str(comp_doc.exam_id)},
                    )
                    job.completed_at = datetime.now(timezone.utc)
                    db.add(
                        Notification(
                            user_id=job.user_id,
                            exam_id=comp_doc.exam_id,
                            job_id=job.id,
                            title="Seu plano de estudos está pronto!",
                            message="Concluímos a análise do edital e organizamos os conteúdos necessários para sua preparação. Seu plano de estudos já está disponível.",
                            action_label="ACESSAR MEU PLANO DE ESTUDOS",
                            action_url="/cronograma",
                        )
                    )
                    await db.commit()
                    return job

            # ETAPA 2 & 3: Leitura Profunda por IA (Cabeçalho + Todos os Cargos + Conteúdo Programático)
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.IDENTIFYING, 3,
                "Lendo profundamente o edital com IA (órgão, banca, cargos e disciplinas)."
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

            org_name = _valid_val(ai_header.get("organization")) or _valid_val(parsed.organization) or "Órgão Público Oficial"
            board_str = _valid_val(ai_header.get("exam_board")) or _valid_val(parsed.exam_board) or "Banca Própria"
            notice_num = _valid_val(ai_header.get("notice_number")) or _valid_val(parsed.notice_number) or "001/2026"
            try:
                exam_year = int(ai_header.get("year") or parsed.year or 2026)
            except Exception:
                exam_year = 2026
            exam_state = (_valid_val(ai_header.get("state")) or "BR")[:2].upper()
            test_date_str = _valid_val(ai_header.get("test_date")) or parsed.test_date

            # Localiza ou cria a Banca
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

            if not exam_obj:
                existing_exams = (
                    await db.execute(
                        select(Exam)
                        .where(Exam.year == exam_year)
                        .options(selectinload(Exam.notices))
                    )
                ).scalars().all()
                for ex_cand in existing_exams:
                    if cls.normalize_text(ex_cand.organization) == cls.normalize_text(org_name):
                        exam_obj = ex_cand
                        break

            if not exam_obj:
                exam_title = (
                    _valid_val(ai_header.get("exam_title"))
                    or _valid_val(parsed.exam_name)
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
                    board_id=board_obj.id,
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

            notice_obj = ExamNotice(
                exam_id=exam_obj.id,
                notice_number=notice_num[:45],
                version_sequence=next_version,
                is_rectification=is_rectification or (next_version > 1 and is_rectification),
                original_file_path=doc.storage_path,
                parsed_metadata={
                    "canonical_key": cls.compute_exam_canonical_key(org_name, notice_num, exam_year, board_str),
                    "content_fingerprint": content_fp,
                    "organization": org_name,
                    "exam_board": board_str,
                    "test_date": test_date_str,
                    "ai_extracted": bool(ai_positions or ai_disciplines),
                },
            )
            db.add(notice_obj)
            await db.flush()

            # Registra TODOS os cargos reais extraídos (deduplicados, sem inventar Cargo Geral quando houver cargos reais)
            created_positions: List[ExamPosition] = []
            created_position: Optional[ExamPosition] = None
            if pos_override:
                created_position = ExamPosition(
                    notice_id=notice_obj.id,
                    title=pos_override[:250],
                    education_level="Superior",
                    requirements="Conforme edital",
                    salary_raw="Conforme edital",
                    vacancies_direct=1,
                    vacancies_cr=True,
                )
                db.add(created_position)
                await db.flush()
                created_positions.append(created_position)
            elif ai_positions:
                seen_pos_keys = set()
                for p_raw in ai_positions:
                    base_title = str(p_raw.get("title") or "").strip()
                    specialty = str(p_raw.get("specialty") or "").strip()
                    if not base_title:
                        continue
                    full_title = base_title
                    if specialty and cls.normalize_text(specialty) not in cls.normalize_text(base_title):
                        full_title = f"{base_title} — {specialty}"
                    norm_key = cls.normalize_text(full_title)
                    if not norm_key or norm_key in seen_pos_keys:
                        continue
                    seen_pos_keys.add(norm_key)
                    try:
                        v_dir = int(p_raw.get("vacancies_direct") or 0)
                    except Exception:
                        v_dir = 0
                    pos_ent = ExamPosition(
                        notice_id=notice_obj.id,
                        title=full_title[:250],
                        education_level=str(p_raw.get("education_level") or "Conforme edital")[:95],
                        requirements=specialty or "Conforme edital",
                        salary_raw=str(p_raw.get("salary") or "Conforme edital")[:95],
                        vacancies_direct=max(0, v_dir),
                        vacancies_cr=bool(p_raw.get("vacancies_cr", v_dir == 0)),
                    )
                    db.add(pos_ent)
                    await db.flush()
                    created_positions.append(pos_ent)
                    if not created_position:
                        created_position = pos_ent
            elif parsed.positions:
                for p_item in parsed.positions:
                    pos_ent = ExamPosition(
                        notice_id=notice_obj.id,
                        title=p_item.title[:250],
                        education_level=p_item.education_level[:95],
                        requirements=p_item.requirements,
                        salary_raw=p_item.salary[:95],
                        vacancies_direct=p_item.vacancies_direct,
                        vacancies_cr=p_item.vacancies_cr,
                    )
                    db.add(pos_ent)
                    await db.flush()
                    created_positions.append(pos_ent)
                    if not created_position:
                        created_position = pos_ent
            else:
                # ZERO FABRICATION: nenhum cargo oficial encontrado com evidência -> permanece pendente na SSOT
                created_position = None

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
                    "position_id": str(created_position.id) if created_position else None,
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
            doc.metadata_payload = {
                **doc.metadata_payload,
                "content_fingerprint": content_fp,
                "notice_id": str(notice_obj.id),
                "position_id": str(created_position.id) if created_position else None,
            }

            # ETAPA 6: Construção do Plano-Base Compartilhado e do Plano Individual do Aluno
            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.BUILDING_STUDY_PLAN, 6,
                "Organizando seu plano de estudos."
            )

            template_structure = {
                "exam_title": exam_obj.title,
                "board_name": board_obj.name,
                "position_title": created_position.title if created_position else "Geral",
                "disciplines": [
                    {"id": str(d.id), "name": d.name, "weight": d.weight}
                    for d in created_disciplines
                ],
            }
            template = StudyPlanTemplate(
                exam_id=exam_obj.id,
                notice_id=notice_obj.id,
                position_id=created_position.id if created_position else None,
                title=f"Plano-Base: {exam_obj.title} ({created_position.title if created_position else 'Geral'})",
                structure_json=template_structure,
                total_disciplines=len(created_disciplines),
                total_topics=total_topics_created,
                is_validated=True,
            )
            db.add(template)
            await db.flush()

            auto_pos_id = (
                created_position.id
                if (created_position and (pos_override or len(created_positions) == 1))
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
            try:
                from app.services.document_research_agent import investigate_exam_official_sources
                await investigate_exam_official_sources(
                    db,
                    exam_obj.id,
                    user_id=job.user_id,
                    position_id=auto_pos_id,
                    trigger="auto_upload",
                )
            except Exception as res_exc:
                logger.warning(f"[CatalogPipelineService] Investigação autônoma/SSOT falhou sem bloquear upload: {res_exc}")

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

            await cls._record_stage(
                db, job, ProcessingJobStatusEnum.COMPLETED, 8,
                "Plano de estudos concluído.",
                details=job.result_metadata,
                duration_ms=elapsed_ms,
            )

            db.add(
                Notification(
                    user_id=job.user_id,
                    exam_id=exam_obj.id,
                    job_id=job.id,
                    title="Seu plano de estudos está pronto!",
                    message=(
                        "Concluímos a análise do edital e organizamos os conteúdos necessários para sua preparação. "
                        "Seu plano de estudos já está disponível."
                    ),
                    action_label="ACESSAR MEU PLANO DE ESTUDOS",
                    action_url="/cronograma",
                )
            )
            await db.commit()
            return job

        except Exception as exc:
            logger.error(f"[CatalogPipelineService] Falha no job {job_id}: {exc}")
            job.retry_count += 1
            job.error_message = str(exc)
            job.status = ProcessingJobStatusEnum.FAILED.value
            job.current_stage_message = f"O processamento não pôde ser concluído: {str(exc)}"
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
        stmt = select(StudyPlan).where(
            StudyPlan.user_id == user_id,
            StudyPlan.exam_id == exam_id,
        )
        existing_plan = (await db.execute(stmt)).scalars().first()
        if existing_plan:
            return existing_plan

        exam_stmt = (
            select(Exam)
            .where(Exam.id == exam_id)
            .options(
                selectinload(Exam.notices)
                .selectinload(ExamNotice.disciplines)
                .selectinload(Discipline.topics)
            )
        )
        exam = (await db.execute(exam_stmt)).scalar_one_or_none()
        if not exam:
            return None

        plan = StudyPlan(
            user_id=user_id,
            exam_id=exam.id,
            title=f"Cronograma Personalizado — {exam.title}",
            hours_per_day=3.0,
            days_per_week=6,
            is_active=True,
        )
        db.add(plan)
        await db.flush()

        day_offset = 0
        for notice in exam.notices:
            for disc in sorted(notice.disciplines, key=lambda d: d.order_index):
                topics = sorted(disc.topics, key=lambda t: t.order_index) if disc.topics else []
                for top in topics[:12]:
                    t_date = date.today() + timedelta(days=day_offset // 2)
                    db.add(
                        StudyPlanItem(
                            study_plan_id=plan.id,
                            discipline_id=disc.id,
                            topic_id=top.id,
                            title=f"{disc.name}: {top.title[:110]}",
                            item_type="theory" if day_offset % 2 == 0 else "questions",
                            target_date=t_date,
                            allocated_minutes=60 if day_offset % 2 == 0 else 45,
                            is_completed=False,
                        )
                    )
                    day_offset += 1

        await db.flush()
        return plan

    @classmethod
    async def reanalyze_exam_notice_with_ai(
        cls,
        db: AsyncSession,
        exam_id: uuid.UUID,
    ) -> Dict[str, Any]:
        """
        Reexecuta a leitura profunda por IA no PDF oficial já armazenado de um edital
        do catálogo, substituindo cargos genéricos ('Cargo Geral') por todos os cargos
        e disciplinas reais sem remover o concurso nem as questões já vinculadas.
        """
        from pathlib import Path as _Path
        from sqlalchemy import delete as _sa_delete, update as _sa_update
        from app.services.contest_dna_service import (
            _extract_header_metadata_with_gemini,
            _extract_positions_and_syllabus_with_gemini,
        )

        exam_obj = (
            await db.execute(
                select(Exam)
                .where(Exam.id == exam_id)
                .options(
                    selectinload(Exam.notices).selectinload(ExamNotice.positions),
                    selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
                    selectinload(Exam.board),
                )
            )
        ).scalar_one_or_none()
        if not exam_obj:
            raise ValueError("Concurso não encontrado no catálogo.")

        latest_notice = (
            sorted(exam_obj.notices, key=lambda n: n.version_sequence, reverse=True)[0]
            if exam_obj.notices
            else None
        )
        if not latest_notice or not latest_notice.original_file_path:
            raise ValueError("Arquivo PDF original do edital não localizado para reanálise.")

        pdf_path = _Path(latest_notice.original_file_path)
        if not pdf_path.exists():
            raise ValueError(f"Arquivo do edital não encontrado em disco: {pdf_path.name}")

        mime = "text/plain" if pdf_path.suffix.lower() in (".txt", ".md") else "application/pdf"
        pages = DocumentParserService.extract_text_from_file(pdf_path, mime)
        if not pages:
            raise ValueError("Não foi possível extrair texto do arquivo do edital.")

        ai_header, _ = await _extract_header_metadata_with_gemini(pages)
        ai_positions, ai_disciplines, _ = await _extract_positions_and_syllabus_with_gemini(pages, ai_header or {})

        def _valid_val(val: Any) -> Optional[str]:
            if not val:
                return None
            s = str(val).strip()
            if not s or s.lower() in ("não informado", "nao informado", "n/a", "none", "null", "desconhecido"):
                return None
            return s

        # Corrige UF e banca se estavam genéricos/incorretos
        new_state = _valid_val(ai_header.get("state"))
        if new_state and len(new_state) == 2:
            exam_obj.state = new_state.upper()

        ai_board = _valid_val(ai_header.get("exam_board"))
        if not ai_board and exam_obj.board and exam_obj.board.name.upper() == "LEGALLE":
            # Verifica se "legalle" realmente aparece no texto
            full_low = " ".join(t.lower() for _, t in pages[:6])
            if "legalle" not in full_low:
                ai_board = "Banca Própria"
        if ai_board:
            b_obj = (
                await db.execute(select(ExamBoard).where(ExamBoard.name == ai_board.upper()[:95]))
            ).scalar_one_or_none()
            if not b_obj:
                b_obj = ExamBoard(name=ai_board.upper()[:95], description=f"Banca {ai_board}")
                db.add(b_obj)
                await db.flush()
            exam_obj.board_id = b_obj.id

        # Remove apenas cargos placeholder ("Cargo Geral...") se houver cargos reais extraídos
        existing_pos = list(latest_notice.positions or [])
        existing_norm = {cls.normalize_text(p.title): p for p in existing_pos}
        added_positions = 0

        if ai_positions:
            placeholder_ids = [
                p.id for p in existing_pos
                if "cargo geral" in cls.normalize_text(p.title)
            ]
            if placeholder_ids:
                await db.execute(
                    _sa_update(UserExam)
                    .where(UserExam.position_id.in_(placeholder_ids))
                    .values(position_id=None)
                )
                await db.execute(
                    _sa_update(StudyPlanTemplate)
                    .where(StudyPlanTemplate.position_id.in_(placeholder_ids))
                    .values(position_id=None)
                )
                await db.execute(
                    _sa_delete(ExamPosition).where(ExamPosition.id.in_(placeholder_ids))
                )
                for pid in placeholder_ids:
                    existing_pos = [p for p in existing_pos if p.id != pid]
                existing_norm = {cls.normalize_text(p.title): p for p in existing_pos}

            for p_raw in ai_positions:
                base_title = str(p_raw.get("title") or "").strip()
                specialty = str(p_raw.get("specialty") or "").strip()
                if not base_title:
                    continue
                full_title = base_title
                if specialty and cls.normalize_text(specialty) not in cls.normalize_text(base_title):
                    full_title = f"{base_title} — {specialty}"
                norm_key = cls.normalize_text(full_title)
                if not norm_key or norm_key in existing_norm:
                    continue
                try:
                    v_dir = int(p_raw.get("vacancies_direct") or 0)
                except Exception:
                    v_dir = 0
                pos_ent = ExamPosition(
                    notice_id=latest_notice.id,
                    title=full_title[:250],
                    education_level=str(p_raw.get("education_level") or "Conforme edital")[:95],
                    requirements=specialty or "Conforme edital",
                    salary_raw=str(p_raw.get("salary") or "Conforme edital")[:95],
                    vacancies_direct=max(0, v_dir),
                    vacancies_cr=bool(p_raw.get("vacancies_cr", v_dir == 0)),
                )
                db.add(pos_ent)
                await db.flush()
                existing_norm[norm_key] = pos_ent
                added_positions += 1

        # Enriquece disciplinas ausentes sem apagar as já existentes
        existing_disc_norm = {cls.normalize_text(d.name) for d in (latest_notice.disciplines or [])}
        added_disciplines = 0
        base_idx = len(latest_notice.disciplines or [])
        for d_idx, d_raw in enumerate(ai_disciplines or []):
            d_name = str(d_raw.get("name") or "").strip()
            if not d_name:
                continue
            d_key = cls.normalize_text(d_name)
            if d_key in existing_disc_norm:
                continue
            existing_disc_norm.add(d_key)
            try:
                d_weight = float(d_raw.get("weight") or 1.0)
            except Exception:
                d_weight = 1.0
            db_disc = Discipline(
                notice_id=latest_notice.id,
                name=d_name[:145],
                weight=d_weight,
                order_index=base_idx + d_idx,
            )
            db.add(db_disc)
            await db.flush()
            added_disciplines += 1
            topics_list = [str(t).strip() for t in (d_raw.get("topics") or []) if str(t).strip()]
            if not topics_list:
                topics_list = []
            for t_idx, t_title in enumerate(topics_list):
                db.add(Topic(discipline_id=db_disc.id, title=t_title[:450], order_index=t_idx))

        latest_notice.parsed_metadata = {
            **(latest_notice.parsed_metadata or {}),
            "ai_reanalyzed": True,
            "ai_positions_count": len(existing_norm),
        }
        await db.commit()
        return {
            "exam_id": str(exam_obj.id),
            "positions_total": len(existing_norm),
            "positions_added": added_positions,
            "disciplines_added": added_disciplines,
            "state": exam_obj.state,
        }

    @classmethod
    async def ingest_exam_document(
        cls,
        db: AsyncSession,
        *,
        user_id: uuid.UUID,
        exam_id: uuid.UUID,
        filename: str,
        file_bytes: bytes,
        content_type: str = "application/pdf",
        doc_category: str = "EDITAL_COMPLEMENTAR",
        doc_subtype: str = "PROGRAMA_PROVA",
        title: Optional[str] = None,
        position_id: Optional[uuid.UUID] = None,
        extract_syllabus: bool = True,
        is_shared_catalog: bool = True,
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

        sha256_hex = hashlib.sha256(file_bytes).hexdigest()
        existing_doc = (
            await db.execute(
                select(Document).where(
                    Document.exam_id == exam_id,
                    Document.sha256_hash == sha256_hex,
                )
            )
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

        pos_title: Optional[str] = None
        if position_id:
            p_row = (await db.execute(select(ExamPosition).where(ExamPosition.id == position_id))).scalar_one_or_none()
            if p_row:
                pos_title = p_row.title

        storage_dir = _Path("/app/storage/exam_documents") / str(exam_id)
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
            "position_id": str(position_id) if position_id else None,
            "position_title": pos_title,
            "is_shared_catalog": bool(is_shared_catalog),
            "uploaded_by_user_id": str(user_id),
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
                "position_id": str(position_id) if position_id else None,
                "page_number": ch.page_number,
                "is_shared_catalog": bool(is_shared_catalog),
                "user_id": str(user_id),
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

        disciplines_added = 0
        topics_added = 0

        # Para documentos complementares do edital, extrai automaticamente disciplinas e tópicos reais via IA
        if category == "EDITAL_COMPLEMENTAR" and extract_syllabus:
            try:
                from app.services.contest_dna_service import _extract_positions_and_syllabus_with_gemini

                latest_notice = (
                    sorted(exam_obj.notices, key=lambda n: n.version_sequence, reverse=True)[0]
                    if exam_obj.notices
                    else None
                )
                if not latest_notice:
                    latest_notice = ExamNotice(
                        exam_id=exam_obj.id,
                        notice_number="001/2026",
                        version_sequence=1,
                        original_file_path=str(dest_path),
                        parsed_metadata={"source": "supplementary_document"},
                    )
                    db.add(latest_notice)
                    await db.flush()

                header_hint = {
                    "exam_title": exam_obj.title,
                    "organization": exam_obj.organization,
                }
                _, ai_disciplines, _ = await _extract_positions_and_syllabus_with_gemini(pages, header_hint)

                existing_disc_map = {
                    cls.normalize_text(d.name): d for d in (latest_notice.disciplines or [])
                }
                base_idx = len(latest_notice.disciplines or [])

                for d_idx, d_raw in enumerate(ai_disciplines or []):
                    d_name = str(d_raw.get("name") or "").strip()
                    if not d_name:
                        continue
                    d_key = cls.normalize_text(d_name)
                    db_disc = existing_disc_map.get(d_key)
                    if not db_disc:
                        try:
                            d_weight = float(d_raw.get("weight") or 1.0)
                        except Exception:
                            d_weight = 1.0
                        db_disc = Discipline(
                            notice_id=latest_notice.id,
                            name=d_name[:145],
                            weight=d_weight,
                            order_index=base_idx + d_idx,
                        )
                        db.add(db_disc)
                        await db.flush()
                        existing_disc_map[d_key] = db_disc
                        disciplines_added += 1

                    existing_topics = {
                        cls.normalize_text(t.title) for t in (getattr(db_disc, "topics", None) or [])
                    }
                    t_base = len(existing_topics)
                    raw_topics = [str(t).strip() for t in (d_raw.get("topics") or []) if str(t).strip()]
                    if not raw_topics and t_base == 0:
                        raw_topics = []
                    for t_idx, t_title in enumerate(raw_topics):
                        t_key = cls.normalize_text(t_title)
                        if not t_key or t_key in existing_topics:
                            continue
                        existing_topics.add(t_key)
                        db.add(
                            Topic(
                                discipline_id=db_disc.id,
                                title=t_title[:450],
                                order_index=t_base + t_idx,
                            )
                        )
                        topics_added += 1
            except Exception as syl_exc:
                logger.warning(f"[CatalogPipelineService] Extração de disciplinas do doc complementar falhou: {syl_exc}")

        doc.metadata_payload = {
            **doc_meta,
            "extracted_disciplines_count": disciplines_added,
            "extracted_topics_count": topics_added,
        }
        await db.commit()

        # Atualiza SSOT e marca pendências documentais resolvidas quando usuário envia documento complementar
        if category == "EDITAL_COMPLEMENTAR":
            try:
                from sqlalchemy import text as _sa_text
                from app.services.ssot_engine import validate_and_consolidate_ssot
                if disciplines_added > 0:
                    await db.execute(
                        _sa_text(
                            "UPDATE exam_document_dependencies "
                            "SET resolution_status = 'RESOLVED_USER', "
                            "reason_detail = 'Resolvido por documento complementar enviado pelo usuário.', "
                            "updated_at = NOW() "
                            "WHERE exam_id = :eid AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')"
                        ),
                        {"eid": exam_id},
                    )
                    await cls._ensure_user_study_plan_from_exam(db, user_id, exam_id)
                await validate_and_consolidate_ssot(db, exam_id, position_id=position_id, trigger="user_document_upload")
            except Exception as ssot_exc:
                logger.warning(f"[CatalogPipelineService] Falha ao revalidar SSOT após doc complementar: {ssot_exc}")

        return {
            "status": "ingested",
            "document_id": str(doc.id),
            "title": doc.title,
            "doc_category": category,
            "doc_subtype": doc_meta["doc_subtype"],
            "position_title": pos_title,
            "total_pages": len(pages),
            "total_chunks": len(chunks_to_save),
            "disciplines_added": disciplines_added,
            "topics_added": topics_added,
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
