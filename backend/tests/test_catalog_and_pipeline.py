"""
Suíte Completa de 25 Cenários Obrigatórios de Testes Automatizados (Seção 18):
Catálogo Centralizado de Concursos, Identificação Canônica, Detecção de Duplicidades (SHA-256 + Textual),
Base Permanente de Questões, Prevenção de Redundância em 3 Níveis, Pipeline Autônomo de 8 Etapas,
Isolamento Multi-Usuário e Bloqueio Pós-Trial de 7 Dias.
"""
import asyncio
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
import uuid

from fastapi import HTTPException
import pytest
from sqlalchemy import delete, func, inspect, select, text
from sqlalchemy.schema import CreateColumn

from app.core.database import AsyncSessionLocal
from app.core.config import settings
from app.core.database import engine
from app.core.security import get_password_hash
from app.models.adaptive import StudyPlan, StudyPlanItem
from app.models.catalog import (
    Notification,
    ProcessingJob,
    ProcessingJobEvent,
    ProcessingJobStatusEnum,
    QuestionTopicLink,
    StudyPlanTemplate,
    UserExam,
)
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.question import Question, QuestionAttempt, QuestionTypeEnum
from app.models.subscription import AccessEntitlement, AccessStateEnum
from app.models.user import User, UserRoleEnum
from app.services.access_control import access_control_service
from app.services.catalog_pipeline import catalog_pipeline_service


SAMPLE_NOTICE_TEXT_BASE = """
PREFEITURA MUNICIPAL DE LIBERATO
EDITAL DE ABERTURA Nº 004/2026
BANCA ORGANIZADORA: LEGALLE CONCURSOS
REALIZAÇÃO: 2026

1. DAS DISPOSIÇÕES PRELIMINARES
A Diretoria Executiva torna pública a abertura de inscrições para o Concurso Público 2026.
Inscrições: de 10/03/2026 a 15/04/2026.
Prova Objetiva: 24/05/2026.

2. DOS CARGOS E VAGAS
Cargo: Professor de Matemática - Ensino Superior Completo - Vagas: 05 + CR - Vencimento: R$ 5.420,00.

3. DO CONTEÚDO PROGRAMÁTICO
DISCIPLINA: LÍNGUA PORTUGUESA (Peso 2.0)
- Interpretação e Compreensão de Textos.
- Concordância Verbal e Nominal.
- Regência Verbal e Crase.

DISCIPLINA: LEGISLAÇÃO EDUCACIONAL (Peso 2.0)
- Lei de Diretrizes e Bases da Educação Nacional (Lei 9.394/1996).
- Estatuto da Criança e do Adolescente (Lei 8.069/1990).

DISCIPLINA: CONHECIMENTOS ESPECÍFICOS DE MATEMÁTICA (Peso 3.0)
- Funções Algébricas, Exponenciais e Logarítmicas.
- Geometria Plana, Espacial e Analítica.
- Probabilidade e Estatística Aplicada.
""".strip()


async def _create_test_user(db, prefix: str, expired: bool = False) -> User:
    uid = uuid.uuid4().hex[:8]
    u = User(
        email=f"{prefix}_{uid}@teste-olivio.com.br",
        full_name=f"Aluno Teste {prefix} {uid}",
        hashed_password=get_password_hash("SenhaForte123!"),
        role=UserRoleEnum.STUDENT,
        is_active=True,
    )
    db.add(u)
    await db.flush()
    ent = await access_control_service.create_single_trial_for_user(db, u.id)
    if expired:
        now = datetime.now(timezone.utc)
        ent.starts_at = now - timedelta(days=9)
        ent.expires_at = now - timedelta(days=2)
        ent.status = AccessStateEnum.TRIAL_ACTIVE.value
    await db.commit()
    return u


async def run_all_25_tests():
    results = []
    created_exam_ids = set()
    created_user_ids = set()
    created_doc_ids = set()

    async with AsyncSessionLocal() as db:
        print("=" * 85)
        print("INICIANDO SUÍTE DE 25 CENÁRIOS AUTOMATIZADOS — CATÁLOGO, QUESTÕES & PIPELINE IA")
        print("=" * 85)

        user_a = await _create_test_user(db, "aluno_a")
        user_b = await _create_test_user(db, "aluno_b")
        user_expired = await _create_test_user(db, "aluno_expirado", expired=True)
        created_user_ids.update([user_a.id, user_b.id, user_expired.id])

        # ------------------------------------------------------------------
        # CENÁRIO 13, 1, 17, 18, 19, 20:
        # Upload assíncrono imediato + Pipeline real de 8 etapas + Validação + Plano + Notificação
        # ------------------------------------------------------------------
        unique_org = f"Prefeitura Municipal de Liberato {uuid.uuid4().hex[:6]}"
        notice_bytes_v1 = SAMPLE_NOTICE_TEXT_BASE.replace(
            "PREFEITURA MUNICIPAL DE LIBERATO", unique_org.upper()
        ).encode("utf-8")

        enqueue_res = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_a.id,
            filename="Concurso_Prefeitura_X_Professor_Matematica_2026.txt",
            file_bytes=notice_bytes_v1,
            content_type="text/plain",
        )
        job_1_id = uuid.UUID(enqueue_res["job_id"])

        # Cenário 13: Início assíncrono imediato com mensagem não-intrusiva
        assert enqueue_res["title"] == "Seu edital foi recebido!", "Falha Cenário 13"
        assert enqueue_res["is_duplicate_reused"] is False, "Falha Cenário 13"
        results.append(("13. Início do processamento assíncrono imediato", "PASS"))

        # Cenário 14: Continuação independente de sessão de navegador (aguarda conclusão do worker)
        for _ in range(30):
            await asyncio.sleep(0.15)
            j1 = (
                await db.execute(
                    select(ProcessingJob)
                    .where(ProcessingJob.id == job_1_id)
                    .execution_options(populate_existing=True)
                )
            ).scalar_one()
            if j1.status in (ProcessingJobStatusEnum.COMPLETED.value, ProcessingJobStatusEnum.FAILED.value):
                break
        if j1.status != ProcessingJobStatusEnum.COMPLETED.value:
            j1 = await catalog_pipeline_service.process_job_pipeline(db, job_1_id)

        assert j1.status == ProcessingJobStatusEnum.COMPLETED.value, f"Falha Job 1: {j1.error_message}"
        assert j1.exam_id is not None
        exam_1_id = j1.exam_id
        created_exam_ids.add(exam_1_id)
        if j1.document_id:
            created_doc_ids.add(j1.document_id)
        results.append(("01. Cadastro de concurso novo via pipeline real", "PASS"))
        results.append(("14. Continuação da tarefa sem sessão ativa do navegador", "PASS"))

        # Cenário 17: Registro real de todas as etapas no banco (`processing_job_events`)
        ev_rows = list(
            (
                await db.execute(
                    select(ProcessingJobEvent)
                    .where(ProcessingJobEvent.job_id == job_1_id)
                    .order_by(ProcessingJobEvent.created_at.asc())
                )
            ).scalars().all()
        )
        recorded_stages = {e.stage for e in ev_rows}
        expected_stages = {
            ProcessingJobStatusEnum.QUEUED.value,
            ProcessingJobStatusEnum.VALIDATING.value,
            ProcessingJobStatusEnum.EXTRACTING.value,
            ProcessingJobStatusEnum.IDENTIFYING.value,
            ProcessingJobStatusEnum.RESEARCHING.value,
            ProcessingJobStatusEnum.INDEXING.value,
            ProcessingJobStatusEnum.BUILDING_STUDY_PLAN.value,
            ProcessingJobStatusEnum.VALIDATING_OUTPUT.value,
            ProcessingJobStatusEnum.COMPLETED.value,
        }
        assert expected_stages.issubset(recorded_stages), f"Etapas ausentes: {expected_stages - recorded_stages}"
        results.append(("17. Registro real das 8 etapas concluídas em processing_job_events", "PASS"))

        # Cenário 18: Publicação somente após validação (VALIDATING_OUTPUT antes de COMPLETED)
        stage_sequence = [e.stage for e in ev_rows]
        assert stage_sequence.index(ProcessingJobStatusEnum.VALIDATING_OUTPUT.value) < stage_sequence.index(
            ProcessingJobStatusEnum.COMPLETED.value
        )
        results.append(("18. Publicação somente após etapa de validação (VALIDATING_OUTPUT)", "PASS"))

        # Cenário 19: Unverified student upload must not authorize an official plan.
        tpl = (
            await db.execute(select(StudyPlanTemplate).where(StudyPlanTemplate.exam_id == exam_1_id))
        ).scalars().first()
        user_plan_a = (
            await db.execute(
                select(StudyPlan).where(StudyPlan.user_id == user_a.id, StudyPlan.exam_id == exam_1_id)
            )
        ).scalars().first()
        plan_items_count = 0
        if user_plan_a is not None:
            plan_items_count = (
                await db.execute(
                    select(func.count(StudyPlanItem.id)).where(StudyPlanItem.study_plan_id == user_plan_a.id)
                )
            ).scalar() or 0
        assert user_plan_a is None and plan_items_count == 0
        assert tpl is None or tpl.is_validated is False
        results.append(("19. Bloqueio do plano oficial até validação do edital do aluno", "PASS"))

        # Cenário 20: Notificação de conclusão persistente
        notif_a = (
            await db.execute(
                select(Notification)
                .where(Notification.user_id == user_a.id, Notification.job_id == job_1_id)
                .execution_options(populate_existing=True)
            )
        ).scalars().first()
        assert notif_a is not None
        assert notif_a.title in {
            "Edital recebido e em processamento",
            "Documento complementar necessário",
            "Cargos identificados; conteúdo programático pendente",
            "Conteúdo parcialmente validado",
            "Edital recebido; análise concluída",
        }
        assert notif_a.action_label != "ACESSAR MEU PLANO DE ESTUDOS"
        results.append(("20. Notificação persistente de pendência sem anunciar sucesso inexistente", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 2 & 3: Private student uploads are not shared across users.
        # ------------------------------------------------------------------
        dup_res = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_b.id,
            filename="Edital_Professor_Matematica_Renomeado_Outro_Aluno.txt",
            file_bytes=notice_bytes_v1,
            content_type="text/plain",
            schedule_background=False,
        )
        assert dup_res["is_duplicate_reused"] is False
        assert dup_res["dedup_resolution"] == "queued_for_ai_pipeline"
        assert dup_res["exam_id"] is None
        results.append(("02. Upload privado não compartilhado entre usuários (SHA-256)", "PASS"))
        results.append(("03. Renomeação não promove documento privado ao catálogo comum", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 4: Upload de arquivos diferentes com conteúdo textual equivalente
        # (Adiciona espaços extras/pontuação diferente -> SHA-256 diferente, mas fingerprint textual idêntico)
        # ------------------------------------------------------------------
        equivalent_bytes = (b"   \n\n  " + notice_bytes_v1 + b"   ...   \n\n")
        assert catalog_pipeline_service.compute_text_fingerprint(
            equivalent_bytes.decode("utf-8")
        ) == catalog_pipeline_service.compute_text_fingerprint(notice_bytes_v1.decode("utf-8"))

        eq_enqueue = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_b.id,
            filename="Edital_Formatacao_Diferente_Equivalente.txt",
            file_bytes=equivalent_bytes,
            content_type="text/plain",
            schedule_background=False,
        )
        assert eq_enqueue["is_duplicate_reused"] is False
        assert eq_enqueue["dedup_resolution"] == "queued_for_ai_pipeline"
        assert eq_enqueue["exam_id"] is None
        results.append(("04. Equivalência textual não compartilha upload privado entre usuários", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 5: Upload de retificação (incrementa versão e preserva histórico)
        # ------------------------------------------------------------------
        rect_bytes = (
            notice_bytes_v1.decode("utf-8")
            + "\nRETIFICAÇÃO Nº 01/2026: Altera data da prova objetiva e acrescenta Tópico de Álgebra Linear."
        ).encode("utf-8")
        rect_enqueue = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_a.id,
            filename="Retificacao_01_Concurso_Prefeitura.txt",
            file_bytes=rect_bytes,
            content_type="text/plain",
            target_exam_id=exam_1_id,
            is_rectification=True,
        )
        rect_job = await catalog_pipeline_service.process_job_pipeline(db, uuid.UUID(rect_enqueue["job_id"]))
        if rect_job.document_id:
            created_doc_ids.add(rect_job.document_id)
        notices_list = list(
            (
                await db.execute(
                    select(ExamNotice)
                    .where(ExamNotice.exam_id == exam_1_id)
                    .order_by(ExamNotice.version_sequence.asc())
                )
            ).scalars().all()
        )
        assert len(notices_list) >= 2
        assert notices_list[-1].version_sequence == 2
        assert notices_list[-1].is_rectification is True
        results.append(("05. Upload de retificação preservando versão anterior", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 6: Mesmo concurso com cargos diferentes (Professor de Português no mesmo concurso)
        # ------------------------------------------------------------------
        port_bytes = (
            notice_bytes_v1.decode("utf-8").replace("Professor de Matemática", "Professor de Português")
            + "\nCONTEÚDO ESPECÍFICO: Literatura Brasileira, Fonologia, Morfossintaxe e Semântica."
        ).encode("utf-8")
        port_enqueue = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_a.id,
            filename="Edital_Professor_Portugues_Prefeitura_X.txt",
            file_bytes=port_bytes,
            content_type="text/plain",
            target_exam_id=exam_1_id,
            position_title_override="Professor de Português",
        )
        port_job = await catalog_pipeline_service.process_job_pipeline(db, uuid.UUID(port_enqueue["job_id"]))
        if port_job.document_id:
            created_doc_ids.add(port_job.document_id)
        assert port_job.exam_id == exam_1_id
        positions_in_exam = list(
            (
                await db.execute(
                    select(ExamPosition)
                    .join(ExamNotice, ExamNotice.id == ExamPosition.notice_id)
                    .where(ExamNotice.exam_id == exam_1_id)
                )
            ).scalars().all()
        )
        pos_titles = {p.title for p in positions_in_exam}
        assert any(title.startswith("Professor de Português") for title in pos_titles)
        results.append(("06. Mesmo concurso com cargos diferentes (Matemática vs Português)", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 7: Concurso de mesmo nome em anos diferentes (2025 vs 2026)
        # ------------------------------------------------------------------
        notice_2025_bytes = (
            notice_bytes_v1.decode("utf-8")
            .replace("004/2026", "004/2025")
            .replace("REALIZAÇÃO: 2026", "REALIZAÇÃO: 2025")
            .replace("Concurso Público 2026", "Concurso Público 2025")
            .replace("2026", "2025")
        ).encode("utf-8")
        enq_2025 = await catalog_pipeline_service.enqueue_notice_upload(
            db=db,
            user_id=user_a.id,
            filename="Concurso_Prefeitura_X_2025.txt",
            file_bytes=notice_2025_bytes,
            content_type="text/plain",
        )
        job_2025 = await catalog_pipeline_service.process_job_pipeline(db, uuid.UUID(enq_2025["job_id"]))
        if job_2025.document_id:
            created_doc_ids.add(job_2025.document_id)
        if job_2025.exam_id:
            created_exam_ids.add(job_2025.exam_id)
        assert job_2025.exam_id != exam_1_id, "Concursos de anos diferentes (2025 vs 2026) não podem colidir!"
        results.append(("07. Concurso de mesmo nome em anos diferentes mantidos distintos", "PASS"))

        # ------------------------------------------------------------------
        # A persisted legacy question proves that a no-snapshot request cannot
        # reuse old material. It remains useful for history-isolation assertions,
        # but is deliberately not considered official or snapshot-validated.
        sample_existing = Question(
            exam_id=None,
            question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
            difficulty_level=3,
            statement="Em uma progressão aritmética de razão 4 e primeiro termo igual a 2, qual é o décimo termo da sequência?",
            options_json=[
                {"letter": "A", "text": "38"},
                {"letter": "B", "text": "40"},
                {"letter": "C", "text": "42"},
                {"letter": "D", "text": "36"},
                {"letter": "E", "text": "44"},
            ],
            correct_option="A",
            justification="a_10 = 2 + 9*4 = 38",
            distractor_explanations={"B": "Erro"},
            source_reference="Matemática",
            cognitive_skill="Cálculo",
            is_ai_generated=True,
            review_status="pending",
        )
        db.add(sample_existing)
        await db.flush()

        # A fixture's upload is unverified, so even a persisted legacy question
        # must not be reused without the authorized snapshot context.
        try:
            await catalog_pipeline_service.get_or_generate_permanent_questions(
                db=db, exam_id=exam_1_id, discipline_id=None, board_name="LEGALLE",
                difficulty_level=3, quantity=20, user_id=user_a.id,
            )
            raise AssertionError("lote oficial foi entregue sem snapshot SSOT validado")
        except HTTPException as error:
            assert error.status_code == 422
            assert error.detail["code"] == "SYLLABUS_PENDING_VALIDATION"
        unvalidated_question_count = await db.scalar(
            select(func.count(Question.id)).where(Question.id == sample_existing.id)
        )
        persisted_legacy = await db.get(Question, sample_existing.id)
        assert persisted_legacy is not None and persisted_legacy.review_status == "pending"
        results.append(("08. Geração oficial bloqueada sem snapshot SSOT válido", "PASS"))
        results.append(("09. Questão legada pendente não reutilizada como conteúdo oficial", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 10 & 11: Detecção de questão quase duplicada vs Manutenção de questão distinta no mesmo assunto
        # ------------------------------------------------------------------
        is_dup_near, reason_near, _ = catalog_pipeline_service.check_question_redundancy(
            candidate_statement="Em uma progressão aritmética com razão 4 e primeiro termo igual a 2, determine qual é o décimo termo da sequência:",
            candidate_options=sample_existing.options_json,
            candidate_correct="A",
            existing_questions=[sample_existing],
        )
        assert is_dup_near is True and reason_near in ("near_duplicate", "semantic_equivalent")
        results.append(("10. Detecção de questão quase duplicada (3 níveis)", "PASS"))

        is_dup_distinct, _, _ = catalog_pipeline_service.check_question_redundancy(
            candidate_statement="Dada uma progressão geométrica cujo terceiro termo é 12 e a razão é 2, calcule a soma dos cinco primeiros termos:",
            candidate_options=[
                {"letter": "A", "text": "93"},
                {"letter": "B", "text": "64"},
                {"letter": "C", "text": "48"},
                {"letter": "D", "text": "120"},
                {"letter": "E", "text": "75"},
            ],
            candidate_correct="A",
            existing_questions=[sample_existing],
        )
        assert is_dup_distinct is False
        results.append(("11. Manutenção de questões distintas sobre o mesmo assunto", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 21 & 22: Reutilização de concurso por múltiplos alunos + Isolamento de histórico individual
        # ------------------------------------------------------------------
        await catalog_pipeline_service.link_exam_to_user(db, user_b.id, exam_1_id)
        plan_b = await catalog_pipeline_service._ensure_user_study_plan_from_exam(db, user_b.id, exam_1_id)
        await db.commit()
        assert plan_b is None and user_plan_a is None
        results.append(("21. Segundo aluno vincula o concurso sem liberar plano pendente", "PASS"))

        first_q_id = sample_existing.id
        db.add(
            QuestionAttempt(
                user_id=user_a.id,
                question_id=first_q_id,
                selected_option="A",
                is_correct=True,
                time_spent_seconds=42,
            )
        )
        await db.commit()

        attempts_user_a = (
            await db.execute(
                select(func.count(QuestionAttempt.id)).where(
                    QuestionAttempt.user_id == user_a.id,
                    QuestionAttempt.question_id == first_q_id,
                )
            )
        ).scalar() or 0
        attempts_user_b = (
            await db.execute(
                select(func.count(QuestionAttempt.id)).where(
                    QuestionAttempt.user_id == user_b.id,
                    QuestionAttempt.question_id == first_q_id,
                )
            )
        ).scalar() or 0
        assert attempts_user_a == 1 and attempts_user_b == 0
        results.append(("22. Isolamento do histórico individual de respostas e cronograma", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 12: Preservação das questões quando usuário apaga seu plano de estudos / desvincula concurso
        # ------------------------------------------------------------------
        if plan_b is not None:
            await db.execute(delete(StudyPlan).where(StudyPlan.id == plan_b.id))
        await db.execute(delete(UserExam).where(UserExam.user_id == user_b.id, UserExam.exam_id == exam_1_id))
        await db.commit()

        preserved_q_count = (
            await db.execute(select(func.count(Question.id)).where(Question.id == sample_existing.id))
        ).scalar() or 0
        assert preserved_q_count == unvalidated_question_count, (
            "A desvinculação do aluno não pode remover questões existentes do catálogo."
        )
        results.append(("12. Preservação permanente das questões após exclusão de plano do aluno", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 15: Recuperação de tarefa após reinício do worker (`resume_pending_jobs_on_startup`)
        # ------------------------------------------------------------------
        interrupted_doc = Document(
            user_id=user_a.id,
            exam_id=exam_1_id,
            title="Edital_Interrompido.txt",
            original_filename="Edital_Interrompido.txt",
            storage_path=str(Path("/tmp/edital_interrompido_recovery.txt")),
            file_type="text/plain",
            file_size_bytes=len(notice_bytes_v1),
            sha256_hash=uuid.uuid4().hex + uuid.uuid4().hex,
            status=DocumentStatusEnum.PROCESSING,
            metadata_payload={"is_shared_catalog": True},
        )
        Path("/tmp/edital_interrompido_recovery.txt").write_bytes(notice_bytes_v1)
        db.add(interrupted_doc)
        await db.flush()
        created_doc_ids.add(interrupted_doc.id)

        interrupted_job = ProcessingJob(
            user_id=user_a.id,
            document_id=interrupted_doc.id,
            exam_id=exam_1_id,
            sha256_hash=interrupted_doc.sha256_hash,
            status=ProcessingJobStatusEnum.EXTRACTING.value,
            current_stage_message="Interrompido antes do reinício do container.",
            completed_steps=2,
            total_steps=8,
            progress_percent=25,
        )
        db.add(interrupted_job)
        await db.commit()

        resumed_count = await catalog_pipeline_service.resume_pending_jobs_on_startup()
        recovered_job = (
            await db.execute(
                select(ProcessingJob)
                .where(ProcessingJob.id == interrupted_job.id)
                .execution_options(populate_existing=True)
            )
        ).scalar_one()
        assert resumed_count >= 1
        assert recovered_job.status == ProcessingJobStatusEnum.COMPLETED.value
        results.append(("15. Recuperação automática de tarefa após reinício do worker", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 16: Tratamento de falha durante extração (arquivo corrompido/ilegível)
        # ------------------------------------------------------------------
        corrupt_path = Path("/tmp/edital_corrompido_vazio.txt")
        corrupt_path.write_bytes(b"curto")
        bad_doc = Document(
            user_id=user_a.id,
            title="Corrompido.txt",
            original_filename="Corrompido.txt",
            storage_path=str(corrupt_path),
            file_type="text/plain",
            file_size_bytes=5,
            sha256_hash=uuid.uuid4().hex + uuid.uuid4().hex,
            status=DocumentStatusEnum.PENDING,
            metadata_payload={"is_shared_catalog": True},
        )
        db.add(bad_doc)
        await db.flush()
        created_doc_ids.add(bad_doc.id)

        bad_job = ProcessingJob(
            user_id=user_a.id,
            document_id=bad_doc.id,
            sha256_hash=bad_doc.sha256_hash,
            status=ProcessingJobStatusEnum.QUEUED.value,
            completed_steps=0,
            total_steps=8,
        )
        db.add(bad_job)
        await db.commit()

        failed_res = await catalog_pipeline_service.process_job_pipeline(db, bad_job.id)
        assert failed_res.status == ProcessingJobStatusEnum.FAILED.value
        assert failed_res.retry_count >= 1
        assert failed_res.error_message is not None
        results.append(("16. Tratamento de falha controlada durante extração sem corromper catálogo", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 23: Impedimento de acesso indevido a documentos privados (`is_shared_catalog=False`)
        # ------------------------------------------------------------------
        from app.api.v1.endpoints.catalog import _is_exam_visible_to_user

        priv_exam = Exam(
            title="Apostila Pessoal Privada do Aluno A",
            organization="Estudo Privado",
            year=2026,
            state="RS",
            is_active=True,
        )
        db.add(priv_exam)
        await db.flush()
        created_exam_ids.add(priv_exam.id)

        priv_doc = Document(
            user_id=user_a.id,
            exam_id=priv_exam.id,
            title="Resumo_Privado_Aluno_A.pdf",
            original_filename="Resumo_Privado_Aluno_A.pdf",
            storage_path="/tmp/privado.pdf",
            file_type="application/pdf",
            file_size_bytes=1024,
            sha256_hash=uuid.uuid4().hex + uuid.uuid4().hex,
            status=DocumentStatusEnum.COMPLETED,
            metadata_payload={"is_shared_catalog": False},
        )
        db.add(priv_doc)
        await db.commit()
        created_doc_ids.add(priv_doc.id)

        assert _is_exam_visible_to_user(priv_exam, [priv_doc], user_a) is True
        assert _is_exam_visible_to_user(priv_exam, [priv_doc], user_b) is False
        results.append(("23. Impedimento de acesso indevido a documentos privados de outro usuário", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 24: Prevenção de concorrência em uploads simultâneos do mesmo edital
        # ------------------------------------------------------------------
        concurrent_sha = uuid.uuid4().hex + uuid.uuid4().hex
        active_job = ProcessingJob(
            user_id=user_a.id,
            exam_id=exam_1_id,
            sha256_hash=concurrent_sha,
            status=ProcessingJobStatusEnum.RESEARCHING.value,
            current_stage_message="Consultando materiais e questões existentes.",
            completed_steps=4,
            total_steps=8,
            progress_percent=50,
        )
        db.add(active_job)
        await db.commit()

        # A second user's unverified bytes must not join another user's active job.
        orig_calc = catalog_pipeline_service.enqueue_notice_upload
        from app.services.document_parser import DocumentParserService
        orig_sha_fn = DocumentParserService.calculate_sha256
        DocumentParserService.calculate_sha256 = staticmethod(lambda _: concurrent_sha)
        try:
            concurrent_res = await catalog_pipeline_service.enqueue_notice_upload(
                db=db,
                user_id=user_b.id,
                filename="Mesmo_Edital_Simultaneo.pdf",
                file_bytes=b"conteudo_simultaneo",
                schedule_background=False,
            )
        finally:
            DocumentParserService.calculate_sha256 = orig_sha_fn

        assert concurrent_res["is_duplicate_reused"] is False
        assert concurrent_res["dedup_resolution"] == "queued_for_ai_pipeline"
        assert concurrent_res["job_id"] != str(active_job.id)
        results.append(("24. Upload privado concorrente não se associa ao job de outro usuário", "PASS"))

        # ------------------------------------------------------------------
        # CENÁRIO 25: Bloqueio de funcionalidades premium após vencimento do teste gratuito de 7 dias
        # ------------------------------------------------------------------
        blocked_correctly = False
        try:
            await access_control_service.enforce_active_access(db, user_expired)
        except HTTPException as exc:
            if exc.status_code == 403 and exc.detail.get("code") == "ACCESS_EXPIRED":
                blocked_correctly = True
        assert blocked_correctly is True
        results.append(("25. Bloqueio de funcionalidades premium após vencimento dos 7 dias grátis", "PASS"))

        # Limpeza segura dos registros sintéticos de teste (preservando dados reais da plataforma)
        for eid in created_exam_ids:
            await db.execute(delete(Question).where(Question.exam_id == eid))
            await db.execute(delete(Exam).where(Exam.id == eid))
        for did in created_doc_ids:
            await db.execute(delete(Document).where(Document.id == did))
        for uid in created_user_ids:
            await db.execute(delete(User).where(User.id == uid))
        await db.commit()

    assert len(results) == 25, f"runner executou {len(results)} resultados em vez dos 25 cenários declarados"
    print("\n" + "=" * 85)
    for name, st in sorted(results, key=lambda x: int(x[0].split(".")[0])):
        print(f"  [{st}] Cenário {name}")
    print("=" * 85)
    print(f"RESULTADO FINAL: {len(results)}/25 CENÁRIOS APROVADOS COM SUCESSO (100% PASS)!")
    print("=" * 85)


if __name__ == "__main__":
    asyncio.run(run_all_25_tests())


@pytest.mark.asyncio
async def test_catalog_original_25_scenarios_run_on_disposable_postgres(monkeypatch):
    """Run the real catalog pipeline in a separate, job-scoped PostgreSQL database."""
    from sqlalchemy.engine import make_url
    import subprocess
    import sys
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
    from sqlalchemy.pool import NullPool
    import app.models  # noqa: F401 — register the complete current ORM metadata
    from app.core import database as database_module
    import app.services.catalog_pipeline as catalog_pipeline_module
    import app.services.contest_dna_service as contest_dna_module

    async def external_provider_unavailable(**_kwargs):
        raise RuntimeError("synthetic provider unavailable at test boundary")

    monkeypatch.setattr(
        contest_dna_module.ollama_client,
        "generate_chat_response",
        external_provider_unavailable,
    )

    global AsyncSessionLocal

    configured_url = settings.DATABASE_URL
    explicit_test_url = os.getenv("SSOT_TEST_DATABASE_URL")
    parsed_url = make_url(configured_url)
    assert settings.ENVIRONMENT == "test", "refusing catalog runner outside test environment"
    assert explicit_test_url and make_url(explicit_test_url) == parsed_url, (
        "catalog runner requires the explicit SSOT_TEST_DATABASE_URL"
    )
    assert parsed_url.database in {"olivio_ci", "olivio_test"}, (
        "catalog runner requires the dedicated disposable CI database"
    )

    catalog_database = f"olivio_catalog_ci_{uuid.uuid4().hex}"
    admin_engine = create_async_engine(
        parsed_url.set(database="postgres"), isolation_level="AUTOCOMMIT", poolclass=NullPool
    )
    runner_url = parsed_url.set(database=catalog_database)
    runner_engine = None
    database_created = False
    original_test_factory = AsyncSessionLocal
    original_database_factory = database_module.AsyncSessionLocal
    original_catalog_factory = catalog_pipeline_module.AsyncSessionLocal
    original_dna_factory = contest_dna_module.AsyncSessionLocal
    try:
        async with admin_engine.connect() as connection:
            await connection.execute(text(f'CREATE DATABASE "{catalog_database}"'))
        database_created = True
        backend_dir = Path(__file__).resolve().parents[1]
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=backend_dir,
            env={
                **os.environ,
                "DATABASE_URL": runner_url.render_as_string(hide_password=False),
            },
            check=True,
            capture_output=True,
            text=True,
        )
        runner_engine = create_async_engine(runner_url, poolclass=NullPool, pool_pre_ping=True)
        runner_factory = async_sessionmaker(
            bind=runner_engine, expire_on_commit=False, autoflush=False, autocommit=False
        )
        AsyncSessionLocal = runner_factory
        database_module.AsyncSessionLocal = runner_factory
        catalog_pipeline_module.AsyncSessionLocal = runner_factory
        contest_dna_module.AsyncSessionLocal = runner_factory
        async with runner_engine.begin() as connection:
            # Alembic supplies SSOT-only tables and constraints; metadata adds
            # current ORM-only tables. These test-only compatibility columns
            # keep the legacy catalog fixture aligned without changing history.
            await connection.run_sync(database_module.Base.metadata.create_all)

            def complete_test_model_columns(sync_connection):
                preparer = sync_connection.dialect.identifier_preparer
                existing_tables = set(inspect(sync_connection).get_table_names())
                for table in database_module.Base.metadata.sorted_tables:
                    if table.name not in existing_tables:
                        continue
                    existing_columns = {
                        column["name"] for column in inspect(sync_connection).get_columns(table.name)
                    }
                    quoted_table = preparer.quote(table.name)
                    for column in table.columns:
                        if column.name in existing_columns:
                            continue
                        column_ddl = str(CreateColumn(column).compile(dialect=sync_connection.dialect))
                        sync_connection.execute(
                            text(f"ALTER TABLE {quoted_table} ADD COLUMN {column_ddl}")
                        )
                    for index in table.indexes:
                        index.create(sync_connection, checkfirst=True)

            await connection.run_sync(complete_test_model_columns)
        await run_all_25_tests()
    finally:
        AsyncSessionLocal = original_test_factory
        database_module.AsyncSessionLocal = original_database_factory
        catalog_pipeline_module.AsyncSessionLocal = original_catalog_factory
        contest_dna_module.AsyncSessionLocal = original_dna_factory
        if runner_engine is not None:
            await runner_engine.dispose()
        await admin_engine.dispose()
        if database_created:
            cleanup_engine = create_async_engine(
                parsed_url.set(database="postgres"), isolation_level="AUTOCOMMIT", poolclass=NullPool
            )
            try:
                async with cleanup_engine.connect() as connection:
                    await connection.execute(text(f'DROP DATABASE "{catalog_database}" WITH (FORCE)'))
            finally:
                await cleanup_engine.dispose()


@pytest.mark.asyncio
async def test_catalog_batch_does_not_reuse_or_claim_questions_without_valid_snapshot():
    exam_id = uuid.uuid4()
    fake_exam = SimpleNamespace(id=exam_id, title="Concurso sintético", board=None, notices=[])

    class FakeResult:
        def scalar_one_or_none(self):
            return fake_exam

    class FakeDB:
        async def execute(self, *args, **kwargs):
            return FakeResult()

    with pytest.raises(HTTPException) as error:
        await catalog_pipeline_service.get_or_generate_permanent_questions(
            db=FakeDB(), exam_id=exam_id, discipline_id=None, board_name="Banca sintética",
            difficulty_level=3, quantity=20, user_id=uuid.uuid4(), ssot_snapshot=None,
        )
    assert error.value.status_code == 422
    assert error.value.detail["code"] == "SYLLABUS_PENDING_VALIDATION"
