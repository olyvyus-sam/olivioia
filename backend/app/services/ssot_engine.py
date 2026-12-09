"""
Olivio AI — Autonomous Exam Intelligence Engine (Etapa 01 — SSOT Rigorosa)
Single Source of Truth (SSOT) isolada por Concurso + Cargo + Especialidade + Versão Documental,
Validação Multicamadas com Evidência Obrigatória e Camada Central de Autorização Fail-Closed.

Correções estruturais da Etapa 01:
- NC-01: Isolamento estrito de disciplinas e tópicos por (exam_id, position_id, notice_id) via position_disciplines.
- NC-02: Relacionamento explícito PositionDiscipline (comuns, grupos, específicas, especialidades) com integridade referencial.
- NC-03: get_latest_ssot_snapshot e enforce_module_readiness estritamente escopados por cargo; snapshot geral nunca autoriza cargo pendente.
- NC-04: Eliminada a regra `ev_ok = len(topics) >= 2`; dados legados sem evidência documental oficial permanecem LEGACY_UNVERIFIED / PENDING.
- NC-05: Eliminada equivalência `has_validated_syllabus = len(disciplines) > 0`; exige vínculo validado + evidência oficial verificável.
"""

from __future__ import annotations

import json
import logging
import re
import unicodedata
import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.catalog import Notification, UserExam
from app.models.document import Document, DocumentChunk
from app.models.exam import (
    Discipline,
    Exam,
    ExamBoard,
    ExamNotice,
    ExamPosition,
    PositionDiscipline,
    Topic,
)

logger = logging.getLogger(__name__)


class SSOTStateEnum(str, Enum):
    RECEIVED = "RECEIVED"
    AWAITING_PROCESSING = "AWAITING_PROCESSING"
    EXTRACTING = "EXTRACTING"
    IDENTIFYING = "IDENTIFYING"
    INVESTIGATING = "INVESTIGATING"
    CONSOLIDATING = "CONSOLIDATING"
    VALIDATING = "VALIDATING"
    PARTIALLY_VALIDATED = "PARTIALLY_VALIDATED"
    VALIDATED = "VALIDATED"
    PENDING = "PENDING"
    AWAITING_PUBLICATION = "AWAITING_PUBLICATION"
    AWAITING_COMPLEMENTATION = "AWAITING_COMPLEMENTATION"
    AWAITING_HUMAN_REVIEW = "AWAITING_HUMAN_REVIEW"
    CONFLICTING = "CONFLICTING"
    INCONCLUSIVE = "INCONCLUSIVE"
    TECHNICAL_FAILURE = "TECHNICAL_FAILURE"
    OUTDATED = "OUTDATED"
    SUPERSEDED = "SUPERSEDED"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class InfoValidationStatusEnum(str, Enum):
    """Estados explícitos de validação por informação (Seção 8 — Etapa 01)."""
    RECEIVED = "RECEIVED"
    EXTRACTED = "EXTRACTED"
    CANDIDATE = "CANDIDATE"
    PENDING = "PENDING"
    INCONCLUSIVE = "INCONCLUSIVE"
    CONFLICTING = "CONFLICTING"
    VALIDATED = "VALIDATED"
    SUPERSEDED = "SUPERSEDED"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    LEGACY_UNVERIFIED = "LEGACY_UNVERIFIED"


class DisciplineScopeTypeEnum(str, Enum):
    COMMON_ALL = "COMMON_ALL"
    COMMON_GROUP = "COMMON_GROUP"
    SPECIFIC = "SPECIFIC"
    SPECIALTY_SPECIFIC = "SPECIALTY_SPECIFIC"


OFFICIAL_DOC_CATEGORIES = ("EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR")

GENERIC_BLACKLIST_DISCIPLINES = {
    "lingua portuguesa",
    "portugues",
    "matematica",
    "raciocinio logico",
    "raciocinio logico matematico",
    "informatica",
    "direito constitucional",
    "direito administrativo",
    "direito processual civil",
    "atualidades",
    "conhecimentos gerais",
    "etica",
    "administracao publica",
}

FRIENDLY_STATE_LABELS: Dict[str, Dict[str, str]] = {
    SSOTStateEnum.VALIDATED.value: {
        "title": "Seu plano de estudos está pronto",
        "message": "As informações oficiais do concurso e do cargo selecionado foram conferidas com evidência documental.",
    },
    SSOTStateEnum.PARTIALLY_VALIDATED.value: {
        "title": "Edital parcialmente validado",
        "message": "Já identificamos parte das informações oficiais. Algumas ferramentas aguardam validação específica do seu cargo.",
    },
    SSOTStateEnum.AWAITING_COMPLEMENTATION.value: {
        "title": "Precisamos da sua ajuda",
        "message": (
            "O conteúdo programático oficial validado para o cargo selecionado ainda não foi localizado "
            "ou comprovado nos documentos oficiais consultados. Envie o programa da prova ou informe o endereço oficial."
        ),
    },
    SSOTStateEnum.AWAITING_PUBLICATION.value: {
        "title": "Aguardando publicação oficial",
        "message": (
            "O edital informa que o documento complementar será publicado posteriormente. "
            "Continuaremos acompanhando as fontes oficiais automaticamente."
        ),
    },
    SSOTStateEnum.INVESTIGATING.value: {
        "title": "Encontramos referências a outros documentos",
        "message": "Estamos verificando as fontes oficiais para complementar automaticamente o seu edital.",
    },
    SSOTStateEnum.CONFLICTING.value: {
        "title": "Conflito documental em revisão",
        "message": "Identificamos informações divergentes entre documentos oficiais e bloqueamos a geração até a conferência.",
    },
    SSOTStateEnum.PENDING.value: {
        "title": "Validação pendente para o cargo selecionado",
        "message": "Selecione seu cargo e aguarde a validação das evidências documentais oficiais antes de iniciar a preparação contextualizada.",
    },
}


def _norm(s: str) -> str:
    if not s:
        return ""
    nfkd = unicodedata.normalize("NFKD", str(s))
    clean = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", clean.lower()).strip()


_SCHEMA_VERIFIED = False


async def ensure_ssot_schema(db: AsyncSession) -> None:
    """Garante existência idempotente das tabelas e colunas SSOT sem lock DDL em runtime."""
    global _SCHEMA_VERIFIED
    if _SCHEMA_VERIFIED:
        return
    # Fast read-only check: if Alembic 011 schema is already present, avoid ACCESS EXCLUSIVE locks.
    chk = (
        await db.execute(
            text(
                """
                SELECT
                    to_regclass('public.position_disciplines') IS NOT NULL
                    AND to_regclass('public.exam_ssot_snapshots') IS NOT NULL
                    AND to_regclass('public.exam_document_dependencies') IS NOT NULL
                    AND to_regclass('public.exam_provenance_records') IS NOT NULL
                    AND to_regclass('public.exam_conflicts') IS NOT NULL
                    AND to_regclass('public.exam_research_runs') IS NOT NULL
                    AND EXISTS (
                        SELECT 1 FROM information_schema.columns
                        WHERE table_name = 'exam_positions' AND column_name = 'position_code'
                    )
                    AND EXISTS (
                        SELECT 1 FROM information_schema.columns
                        WHERE table_name = 'exam_ssot_snapshots' AND column_name = 'notice_id'
                    )
                """
            )
        )
    ).scalar()
    if chk:
        _SCHEMA_VERIFIED = True
        return
    stmts = [
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS position_code VARCHAR(80)",
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS area VARCHAR(180)",
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS specialty VARCHAR(200)",
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS locality VARCHAR(180)",
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'",
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'",
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_document_id UUID REFERENCES documents(id) ON DELETE SET NULL",
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_page INTEGER",
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_excerpt TEXT",
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'",
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_document_id UUID REFERENCES documents(id) ON DELETE SET NULL",
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_page INTEGER",
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_excerpt TEXT",
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS scope_position_id UUID REFERENCES exam_positions(id) ON DELETE CASCADE",
        """
        CREATE TABLE IF NOT EXISTS position_disciplines (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            notice_id UUID NOT NULL REFERENCES exam_notices(id) ON DELETE CASCADE,
            position_id UUID NOT NULL REFERENCES exam_positions(id) ON DELETE CASCADE,
            discipline_id UUID NOT NULL REFERENCES disciplines(id) ON DELETE CASCADE,
            scope_type VARCHAR(30) NOT NULL DEFAULT 'SPECIFIC',
            weight_override DOUBLE PRECISION NULL,
            question_count_override INTEGER NULL,
            validation_status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
            evidence_document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            evidence_page INTEGER NULL,
            evidence_excerpt TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_pos_disc_notice UNIQUE (notice_id, position_id, discipline_id)
        )
        """,
        "CREATE INDEX IF NOT EXISTS ix_pos_disc_exam_pos ON position_disciplines(exam_id, position_id)",
        """
        CREATE TABLE IF NOT EXISTS exam_ssot_snapshots (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            notice_id UUID NULL REFERENCES exam_notices(id) ON DELETE SET NULL,
            document_version INTEGER NOT NULL DEFAULT 1,
            ssot_version INTEGER NOT NULL DEFAULT 1,
            state VARCHAR(60) NOT NULL DEFAULT 'RECEIVED',
            has_validated_positions BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_syllabus BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_exam_rules BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_test_date BOOLEAN NOT NULL DEFAULT FALSE,
            is_non_objective_selection BOOLEAN NOT NULL DEFAULT FALSE,
            evidence_coverage_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
            readiness_matrix_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            official_facts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            exam_rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            validation_report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        "ALTER TABLE exam_ssot_snapshots ADD COLUMN IF NOT EXISTS notice_id UUID REFERENCES exam_notices(id) ON DELETE SET NULL",
        "ALTER TABLE exam_ssot_snapshots ADD COLUMN IF NOT EXISTS document_version INTEGER NOT NULL DEFAULT 1",
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ssot_scope_version ON exam_ssot_snapshots (
            exam_id,
            COALESCE(position_id, '00000000-0000-0000-0000-000000000000'::uuid),
            COALESCE(notice_id, '00000000-0000-0000-0000-000000000000'::uuid),
            ssot_version
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS exam_document_dependencies (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            missing_info VARCHAR(160) NOT NULL,
            expected_doc_type VARCHAR(80) NOT NULL,
            source_document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            source_page INTEGER NULL,
            source_item VARCHAR(120) NULL,
            evidence_excerpt TEXT NULL,
            referenced_urls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            criticality VARCHAR(24) NOT NULL DEFAULT 'CRITICAL',
            resolution_status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
            attempts_count INTEGER NOT NULL DEFAULT 0,
            sources_consulted_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            reason_detail TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS exam_provenance_records (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            entity_type VARCHAR(50) NOT NULL,
            entity_id VARCHAR(80) NULL,
            field_name VARCHAR(80) NOT NULL,
            field_value TEXT NOT NULL,
            document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            document_sha256 VARCHAR(128) NULL,
            source_url TEXT NULL,
            page_number INTEGER NULL,
            excerpt TEXT NULL,
            extraction_method VARCHAR(60) NOT NULL DEFAULT 'ssot_8layer_validation',
            model_used VARCHAR(80) NULL,
            validation_status VARCHAR(40) NOT NULL DEFAULT 'VALIDATED',
            ssot_version INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS exam_research_runs (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            trigger_source VARCHAR(50) NOT NULL DEFAULT 'auto_upload',
            status VARCHAR(40) NOT NULL DEFAULT 'COMPLETED',
            urls_inspected_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            documents_discovered_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            dependencies_resolved INTEGER NOT NULL DEFAULT 0,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            error_message TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS exam_conflicts (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            field_name VARCHAR(100) NOT NULL,
            source_a_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            source_b_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
            resolution_note TEXT NULL,
            resolved_by UUID NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
    ]
    for stmt in stmts:
        await db.execute(text(stmt))
    await db.commit()


async def link_discipline_to_position(
    db: AsyncSession,
    *,
    exam_id: uuid.UUID,
    notice_id: uuid.UUID,
    position_id: uuid.UUID,
    discipline_id: uuid.UUID,
    scope_type: str = DisciplineScopeTypeEnum.SPECIFIC.value,
    validation_status: str = InfoValidationStatusEnum.PENDING.value,
    evidence_document_id: Optional[uuid.UUID] = None,
    evidence_page: Optional[int] = None,
    evidence_excerpt: Optional[str] = None,
    weight_override: Optional[float] = None,
    question_count_override: Optional[int] = None,
) -> PositionDiscipline:
    """
    Vincula uma disciplina a um cargo específico em uma versão documental (notice_id)
    com validação estrita de integridade referencial (impede mistura entre concursos,
    entre versões ou promoção de material privado como evidência oficial).
    Idempotente em (notice_id, position_id, discipline_id).
    """
    notice = (await db.execute(select(ExamNotice).where(ExamNotice.id == notice_id))).scalar_one_or_none()
    if not notice or notice.exam_id != exam_id:
        raise ValueError("Edital/versão documental não pertence ao concurso informado.")

    pos = (await db.execute(select(ExamPosition).where(ExamPosition.id == position_id))).scalar_one_or_none()
    if not pos or pos.notice_id != notice_id:
        raise ValueError("Cargo informado não pertence à versão documental/concurso especificado.")

    disc = (await db.execute(select(Discipline).where(Discipline.id == discipline_id))).scalar_one_or_none()
    if not disc or disc.notice_id != notice_id:
        raise ValueError("Disciplina informada não pertence à versão documental/concurso especificado.")

    if evidence_document_id is not None:
        doc = (await db.execute(select(Document).where(Document.id == evidence_document_id))).scalar_one_or_none()
        if not doc or doc.exam_id != exam_id:
            raise ValueError("Documento de evidência não pertence a este concurso.")
        doc_cat = (doc.metadata_payload or {}).get("doc_category", "EDITAL_PRINCIPAL")
        if doc_cat not in OFFICIAL_DOC_CATEGORIES:
            raise ValueError(
                f"Material privado/não oficial ('{doc_cat}') não pode ser promovido como evidência oficial da SSOT."
            )

    if validation_status == InfoValidationStatusEnum.VALIDATED.value and evidence_document_id is None:
        raise ValueError("Vínculo não pode ser marcado como VALIDATED sem evidence_document_id oficial.")

    existing = (
        await db.execute(
            select(PositionDiscipline).where(
                PositionDiscipline.notice_id == notice_id,
                PositionDiscipline.position_id == position_id,
                PositionDiscipline.discipline_id == discipline_id,
            )
        )
    ).scalar_one_or_none()

    if existing:
        existing.scope_type = scope_type
        existing.validation_status = validation_status
        existing.evidence_document_id = evidence_document_id
        existing.evidence_page = evidence_page
        existing.evidence_excerpt = evidence_excerpt
        existing.weight_override = weight_override
        existing.question_count_override = question_count_override
        await db.flush()
        return existing

    link = PositionDiscipline(
        exam_id=exam_id,
        notice_id=notice_id,
        position_id=position_id,
        discipline_id=discipline_id,
        scope_type=scope_type,
        weight_override=weight_override,
        question_count_override=question_count_override,
        validation_status=validation_status,
        evidence_document_id=evidence_document_id,
        evidence_page=evidence_page,
        evidence_excerpt=evidence_excerpt,
    )
    db.add(link)
    await db.flush()
    return link


def build_readiness_matrix(
    *,
    has_validated_positions: bool,
    has_validated_syllabus: bool,
    has_validated_exam_rules: bool,
    has_validated_test_date: bool,
    is_non_objective_selection: bool,
    has_open_conflicts: bool,
    open_critical_deps: int,
    position_scoped: bool = True,
) -> Dict[str, Dict[str, Any]]:
    """
    Camada 7 — Matriz determinística de prontidão por módulo.
    Um snapshot geral (position_scoped=False) quando o concurso possui cargos NUNCA autoriza
    a preparação contextualizada sem seleção e validação específica do cargo.
    """
    syllabus_ready = position_scoped and has_validated_syllabus and not has_open_conflicts

    def _entry(allowed: bool, mode: str, reason: Optional[str] = None) -> Dict[str, Any]:
        return {"allowed": allowed, "mode": mode, "reason": reason}

    if not position_scoped and has_validated_positions:
        block_reason = "Selecione um cargo específico deste concurso para verificar a prontidão e liberar a preparação."
        blocked_mode = "position_required"
    elif has_open_conflicts:
        block_reason = "Há conflito documental pendente de revisão entre publicações oficiais deste concurso/cargo."
        blocked_mode = "blocked_conflict"
    else:
        block_reason = (
            "Conteúdo programático oficial ainda não validado com evidência documental para o cargo selecionado. "
            "Envie o documento complementar em 'Documentos do meu concurso' ou aguarde a investigação automática."
        )
        blocked_mode = "blocked"

    return {
        "painel_geral": _entry(True, "confirmed_only"),
        "concursos_disponiveis": _entry(True, "catalog_status"),
        "documentos_concurso": _entry(True, "always_available"),
        "meus_materiais": _entry(True, "private_study_only"),
        "tutor_virtual": _entry(
            True,
            "official_ssot" if syllabus_ready else "restricted_no_fabrication",
            None if syllabus_ready else "Modo restrito: o Tutor informará explicitamente a pendência do cargo/edital.",
        ),
        "edital_verticalizado": _entry(syllabus_ready, "official" if syllabus_ready else blocked_mode, None if syllabus_ready else block_reason),
        "cronograma": _entry(
            syllabus_ready,
            ("official_with_date" if has_validated_test_date else "official_without_date") if syllabus_ready else blocked_mode,
            None if syllabus_ready else block_reason,
        ),
        "questoes_contextuais": _entry(
            syllabus_ready,
            ("official_format" if has_validated_exam_rules else "official_topics_generic_format") if syllabus_ready else blocked_mode,
            None if syllabus_ready else block_reason,
        ),
        "simulados_edital": _entry(
            syllabus_ready and not is_non_objective_selection,
            ("faithful_exam" if has_validated_exam_rules else "training_only") if (syllabus_ready and not is_non_objective_selection) else blocked_mode,
            (
                "Este certame não prevê prova objetiva convencional (seleção docente/didática/títulos)."
                if is_non_objective_selection and syllabus_ready
                else (None if syllabus_ready else block_reason)
            ),
        ),
        "flashcards_edital": _entry(syllabus_ready, "official" if syllabus_ready else "blocked_free_only", None if syllabus_ready else block_reason),
        "resumos_edital": _entry(syllabus_ready, "official" if syllabus_ready else blocked_mode, None if syllabus_ready else block_reason),
        "mapas_mentais": _entry(syllabus_ready, "official" if syllabus_ready else blocked_mode, None if syllabus_ready else block_reason),
        "audio_resumos": _entry(syllabus_ready, "official" if syllabus_ready else blocked_mode, None if syllabus_ready else block_reason),
        "redacao_discursiva": _entry(
            True,
            "official_criteria" if (syllabus_ready and has_validated_exam_rules) else "pedagogical_general",
            None if (syllabus_ready and has_validated_exam_rules) else "Critérios oficiais do cargo ainda não validados; modo pedagógico geral.",
        ),
        "vade_mecum": _entry(True, "official_plus_recommended" if syllabus_ready else "recommended_only"),
        "raio_x_banca": _entry(True, "evidence_based_only"),
        "caderno_erros": _entry(True, "history_preserved"),
        "meu_desempenho": _entry(True, "history_preserved"),
        "summary": {
            "position_scoped": position_scoped,
            "has_validated_positions": has_validated_positions,
            "has_validated_syllabus": has_validated_syllabus,
            "has_validated_exam_rules": has_validated_exam_rules,
            "has_validated_test_date": has_validated_test_date,
            "is_non_objective_selection": is_non_objective_selection,
            "open_critical_dependencies": open_critical_deps,
            "has_open_conflicts": has_open_conflicts,
        },
    }


async def _collect_official_corpus_text(db: AsyncSession, exam_id: uuid.UUID) -> Tuple[str, List[Document], Dict[uuid.UUID, Document]]:
    """Coleta texto indexado APENAS de documentos oficiais (EDITAL_PRINCIPAL e EDITAL_COMPLEMENTAR), nunca materiais privados."""
    docs = list(
        (
            await db.execute(
                select(Document).where(Document.exam_id == exam_id).order_by(Document.created_at.asc())
            )
        ).scalars().all()
    )
    official_docs: List[Document] = []
    for d in docs:
        cat = (d.metadata_payload or {}).get("doc_category", "EDITAL_PRINCIPAL")
        if cat in OFFICIAL_DOC_CATEGORIES:
            official_docs.append(d)

    if not official_docs:
        return "", [], {}

    doc_ids = [d.id for d in official_docs]
    chunks = list(
        (
            await db.execute(
                select(DocumentChunk.text_content)
                .where(DocumentChunk.document_id.in_(doc_ids))
                .order_by(DocumentChunk.page_number.asc(), DocumentChunk.chunk_index.asc())
            )
        ).scalars().all()
    )
    corpus = "\n".join(c for c in chunks if c)
    return corpus, official_docs, {d.id: d for d in official_docs}


def _verify_discipline_has_evidence(disc_name: str, corpus_norm: str) -> Tuple[bool, str]:
    """
    Camada 3 — Validação de Evidência Documental (NC-04).
    NUNCA aceita disciplina sem corpus textual oficial verificável.
    """
    d_norm = _norm(disc_name)
    if not d_norm:
        return False, "Nome de disciplina vazio."
    if not corpus_norm:
        return False, "Sem evidência documental oficial indexada (dado legado ou pendente de comprovação)."

    if d_norm in corpus_norm:
        return True, "Evidência literal localizada no texto oficial."

    tokens = [
        t for t in d_norm.split()
        if len(t) >= 4 and t not in ("para", "com", "dos", "das", "geral", "basico", "basicos", "especificos")
    ]
    if d_norm in GENERIC_BLACKLIST_DISCIPLINES:
        if tokens and all(t in corpus_norm for t in tokens):
            return True, "Todos os termos essenciais da disciplina constam no texto oficial."
        return False, f"Disciplina genérica '{disc_name}' sem evidência textual no edital/anexos oficiais."

    if tokens:
        matched = sum(1 for t in tokens if t in corpus_norm)
        if matched / len(tokens) >= 0.6:
            return True, f"Evidência textual forte ({matched}/{len(tokens)} termos) no documento oficial."
    return False, f"Disciplina '{disc_name}' sem evidência textual verificável nos documentos oficiais."


async def validate_and_consolidate_ssot(
    db: AsyncSession,
    exam_id: uuid.UUID,
    *,
    position_id: Optional[uuid.UUID] = None,
    notice_id: Optional[uuid.UUID] = None,
    trigger: str = "validation",
) -> Dict[str, Any]:
    """
    Executa validação multicamadas estritamente isolada por (exam_id, position_id, notice_id)
    com lock transacional (pg_advisory_xact_lock) contra publicações concorrentes.
    """
    await ensure_ssot_schema(db)

    exam_obj = (
        await db.execute(
            select(Exam)
            .where(Exam.id == exam_id)
            .options(
                selectinload(Exam.board),
                selectinload(Exam.notices).selectinload(ExamNotice.positions),
                selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
            )
        )
    ).scalar_one_or_none()
    if not exam_obj:
        raise ValueError("Concurso não encontrado no catálogo.")

    sorted_notices = sorted(exam_obj.notices or [], key=lambda n: n.version_sequence, reverse=True)
    target_notice: Optional[ExamNotice] = None
    target_position: Optional[ExamPosition] = None

    # Validação de integridade de cargo e versão documental (T06, T13)
    if position_id is not None:
        pos_row = (
            await db.execute(
                select(ExamPosition)
                .where(ExamPosition.id == position_id)
                .options(selectinload(ExamPosition.notice))
            )
        ).scalar_one_or_none()
        if not pos_row or not pos_row.notice or pos_row.notice.exam_id != exam_id:
            raise ValueError("Cargo informado não pertence ao concurso especificado.")
        target_position = pos_row
        if notice_id is not None and pos_row.notice_id != notice_id:
            raise ValueError("Cargo informado não pertence à versão documental (notice_id) solicitada.")
        target_notice = next((n for n in sorted_notices if n.id == pos_row.notice_id), pos_row.notice)
    elif notice_id is not None:
        target_notice = next((n for n in sorted_notices if n.id == notice_id), None)
        if not target_notice:
            raise ValueError("Versão documental (notice_id) não pertence ao concurso informado.")
    elif sorted_notices:
        target_notice = sorted_notices[0]

    resolved_notice_id = target_notice.id if target_notice else None
    doc_version = int(target_notice.version_sequence) if target_notice else 1

    # Lock transacional serializado para impedir snapshots concorrentes inconsistentes (T15)
    lock_key = f"ssot:{exam_id}:{position_id or 'GENERAL'}:{resolved_notice_id or 'NONE'}"
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:lk))"), {"lk": lock_key})

    corpus_raw, official_docs, official_doc_map = await _collect_official_corpus_text(db, exam_id)
    corpus_norm = _norm(corpus_raw)

    total_pages = sum(int(d.total_pages or 0) for d in official_docs)
    total_chunks = sum(int(d.total_chunks or 0) for d in official_docs)
    extraction_ok = len(official_docs) > 0 and (len(corpus_raw) >= 120 or total_chunks > 0)

    # Cargos reais da versão documental alvo
    notice_positions = list(target_notice.positions or []) if target_notice else []
    real_positions = [p for p in notice_positions if "cargo geral" not in _norm(p.title)]
    has_validated_positions = len(real_positions) > 0

    validated_disciplines: List[Dict[str, Any]] = []
    unverified_disciplines: List[Dict[str, Any]] = []

    if target_position is not None and target_notice is not None:
        # NC-01 & NC-02: Busca EXCLUSIVAMENTE disciplinas explicitamente associadas a este (notice_id, position_id)
        pd_links = list(
            (
                await db.execute(
                    select(PositionDiscipline).where(
                        PositionDiscipline.exam_id == exam_id,
                        PositionDiscipline.notice_id == target_notice.id,
                        PositionDiscipline.position_id == target_position.id,
                    )
                )
            ).scalars().all()
        )
        disc_map = {d.id: d for d in (target_notice.disciplines or [])}

        for link in pd_links:
            d = disc_map.get(link.discipline_id)
            if not d:
                continue
            # Filtra tópicos preservando exclusividade de cargo/especialidade
            scoped_topics = [
                {
                    "id": str(t.id),
                    "title": t.title,
                    "parent_topic_id": str(t.parent_topic_id) if t.parent_topic_id else None,
                    "validation_status": t.validation_status,
                }
                for t in (d.topics or [])
                if t.title
                and not t.title.startswith("Fundamentos de ")
                and (t.scope_position_id is None or t.scope_position_id == target_position.id)
            ]

            # NC-04 & NC-05: Validação rigorosa — exige status VALIDATED no vínculo + documento oficial válido + evidência textual
            has_official_doc_ref = bool(
                link.evidence_document_id and link.evidence_document_id in official_doc_map
            )
            link_marked_valid = link.validation_status == InfoValidationStatusEnum.VALIDATED.value
            ev_text_ok, ev_note = _verify_discipline_has_evidence(d.name, corpus_norm)

            if link_marked_valid and has_official_doc_ref and ev_text_ok:
                ev_ok = True
                final_status = InfoValidationStatusEnum.VALIDATED.value
            else:
                ev_ok = False
                if not has_official_doc_ref:
                    ev_note = "Sem referência a documento oficial validado deste concurso."
                    final_status = InfoValidationStatusEnum.LEGACY_UNVERIFIED.value
                elif not link_marked_valid:
                    ev_note = f"Vínculo em estado '{link.validation_status}' (aguardando validação)."
                    final_status = link.validation_status
                else:
                    final_status = InfoValidationStatusEnum.PENDING.value

            entry = {
                "id": str(d.id),
                "name": d.name,
                "scope_type": link.scope_type,
                "weight": float(link.weight_override if link.weight_override is not None else (d.weight or 1.0)),
                "topics_count": len(scoped_topics),
                "topics": scoped_topics,
                "validation_status": final_status,
                "evidence_document_id": str(link.evidence_document_id) if link.evidence_document_id else None,
                "evidence_page": link.evidence_page,
                "evidence_verified": ev_ok,
                "evidence_note": ev_note,
            }
            if ev_ok:
                validated_disciplines.append(entry)
            else:
                unverified_disciplines.append(entry)
    else:
        # Escopo geral do concurso (sem cargo selecionado): lista disciplinas não vinculadas como LEGACY_UNVERIFIED / PENDING
        # Nunca libera has_validated_syllabus sem cargo validado!
        for d in (target_notice.disciplines or []) if target_notice else []:
            unverified_disciplines.append(
                {
                    "id": str(d.id),
                    "name": d.name,
                    "validation_status": d.validation_status or InfoValidationStatusEnum.LEGACY_UNVERIFIED.value,
                    "evidence_verified": False,
                    "evidence_note": "Snapshot geral do concurso não valida conteúdo específico sem seleção de cargo.",
                }
            )

    position_scoped = target_position is not None
    # NC-05: has_validated_syllabus só é True quando há cargo selecionado + >=1 disciplina VALIDATED com evidência oficial
    has_validated_syllabus = position_scoped and len(validated_disciplines) > 0

    # Layer 4: Modalidade da seleção
    title_and_corpus = _norm(f"{exam_obj.title} {corpus_raw[:12000]}")
    has_prova_objetiva = "prova objetiva" in title_and_corpus or "questoes objetivas" in title_and_corpus
    has_prova_didatica = (
        "prova didatica" in title_and_corpus
        or "professor substituto" in title_and_corpus
        or "magisterio superior" in title_and_corpus
    )
    is_non_objective_selection = has_prova_didatica and not has_prova_objetiva

    parsed_meta = (target_notice.parsed_metadata if target_notice else None) or {}
    test_date_raw = str(parsed_meta.get("test_date") or "").strip()
    has_validated_test_date = bool(test_date_raw and _norm(test_date_raw) not in ("nao informado", "none", "null"))

    exam_rules = {
        "has_prova_objetiva": has_prova_objetiva,
        "has_prova_discursiva": "prova discursiva" in title_and_corpus or "prova escrita" in title_and_corpus,
        "has_prova_didatica": has_prova_didatica,
        "has_prova_titulos": "prova de titulos" in title_and_corpus,
        "test_date": test_date_raw if has_validated_test_date else None,
        "board_name": exam_obj.board.name if exam_obj.board else "Banca Própria",
    }
    has_validated_exam_rules = any(
        [
            exam_rules["has_prova_objetiva"],
            exam_rules["has_prova_discursiva"],
            exam_rules["has_prova_didatica"],
            exam_rules["has_prova_titulos"],
        ]
    ) and has_validated_syllabus

    # Dependências e conflitos aplicáveis ao escopo (concurso + cargo específico ou globais do concurso)
    deps_rows = (
        await db.execute(
            text(
                """
                SELECT id, missing_info, expected_doc_type, criticality, resolution_status,
                       source_page, evidence_excerpt, referenced_urls_json, reason_detail, position_id
                FROM exam_document_dependencies
                WHERE exam_id = :eid AND (position_id IS NULL OR position_id = :pid)
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id, "pid": position_id},
        )
    ).mappings().all()

    open_deps = [d for d in deps_rows if d["resolution_status"] not in ("RESOLVED_AUTO", "RESOLVED_USER")]
    open_critical_deps = sum(1 for d in open_deps if d["criticality"] == "CRITICAL")
    awaiting_pub = any(d["resolution_status"] == "AWAITING_PUBLICATION" for d in open_deps)

    conflicts_rows = (
        await db.execute(
            text(
                """
                SELECT id, field_name, status FROM exam_conflicts
                WHERE exam_id = :eid AND status = 'OPEN' AND (position_id IS NULL OR position_id = :pid)
                """
            ),
            {"eid": exam_id, "pid": position_id},
        )
    ).mappings().all()
    has_open_conflicts = len(conflicts_rows) > 0

    if has_open_conflicts:
        state = SSOTStateEnum.CONFLICTING.value
    elif not position_scoped:
        state = SSOTStateEnum.PARTIALLY_VALIDATED.value if has_validated_positions else SSOTStateEnum.PENDING.value
    elif has_validated_positions and has_validated_syllabus:
        state = SSOTStateEnum.VALIDATED.value if open_critical_deps == 0 else SSOTStateEnum.PARTIALLY_VALIDATED.value
    elif awaiting_pub and not has_validated_syllabus:
        state = SSOTStateEnum.AWAITING_PUBLICATION.value
    else:
        state = SSOTStateEnum.AWAITING_COMPLEMENTATION.value

    readiness_matrix = build_readiness_matrix(
        has_validated_positions=has_validated_positions,
        has_validated_syllabus=has_validated_syllabus,
        has_validated_exam_rules=has_validated_exam_rules,
        has_validated_test_date=has_validated_test_date,
        is_non_objective_selection=is_non_objective_selection,
        has_open_conflicts=has_open_conflicts,
        open_critical_deps=open_critical_deps,
        position_scoped=position_scoped,
    )

    coverage_parts = [
        1.0 if extraction_ok else 0.0,
        1.0 if has_validated_positions else 0.0,
        1.0 if has_validated_syllabus else 0.0,
        1.0 if has_validated_exam_rules else 0.0,
    ]
    evidence_score = round((sum(coverage_parts) / len(coverage_parts)) * 100.0, 1)

    official_facts = {
        "exam_id": str(exam_obj.id),
        "notice_id": str(resolved_notice_id) if resolved_notice_id else None,
        "document_version": doc_version,
        "title": exam_obj.title,
        "organization": exam_obj.organization,
        "board_name": exam_obj.board.name if exam_obj.board else "Banca Própria",
        "year": exam_obj.year,
        "state": exam_obj.state,
        "notice_number": target_notice.notice_number if target_notice else None,
        "position_id": str(target_position.id) if target_position else None,
        "position_code": target_position.position_code if target_position else None,
        "position_title": target_position.title if target_position else None,
        "position_area": target_position.area if target_position else None,
        "position_specialty": target_position.specialty if target_position else None,
        "position_locality": target_position.locality if target_position else None,
        "positions_count": len(real_positions),
        "validated_disciplines_count": len(validated_disciplines),
        "validated_disciplines": [
            {
                "id": d["id"],
                "name": d["name"],
                "scope_type": d["scope_type"],
                "weight": d["weight"],
                "topics": d["topics"],
                "evidence_document_id": d["evidence_document_id"],
                "evidence_page": d["evidence_page"],
            }
            for d in validated_disciplines
        ],
        "unverified_disciplines_count": len(unverified_disciplines),
        "official_documents_count": len(official_docs),
        "official_pages_processed": total_pages,
    }

    validation_report = {
        "trigger": trigger,
        "scope": "position" if position_scoped else "exam_general",
        "document_version": doc_version,
        "layer_1_extraction_ok": extraction_ok,
        "layer_2_structured_positions": len(real_positions),
        "layer_3_validated_disciplines": validated_disciplines,
        "layer_3_rejected_or_unverified_disciplines": unverified_disciplines,
        "layer_4_is_non_objective_selection": is_non_objective_selection,
        "layer_5_deterministic_checks_passed": not has_open_conflicts,
        "layer_6_open_conflicts_count": len(conflicts_rows),
        "layer_7_open_critical_dependencies": open_critical_deps,
        "validated_at": datetime.now(timezone.utc).isoformat(),
    }

    prev_ver = (
        await db.execute(
            text(
                """
                SELECT COALESCE(MAX(ssot_version), 0)
                FROM exam_ssot_snapshots
                WHERE exam_id = :eid
                  AND (position_id IS NOT DISTINCT FROM :pid)
                  AND (notice_id IS NOT DISTINCT FROM :nid)
                """
            ),
            {"eid": exam_id, "pid": position_id, "nid": resolved_notice_id},
        )
    ).scalar() or 0
    next_ver = int(prev_ver) + 1

    snap_id = uuid.uuid4()
    await db.execute(
        text(
            """
            INSERT INTO exam_ssot_snapshots (
                id, exam_id, position_id, notice_id, document_version, ssot_version, state,
                has_validated_positions, has_validated_syllabus, has_validated_exam_rules,
                has_validated_test_date, is_non_objective_selection, evidence_coverage_score,
                readiness_matrix_json, official_facts_json, exam_rules_json, validation_report_json
            ) VALUES (
                :id, :eid, :pid, :nid, :dver, :ver, :state,
                :h_pos, :h_syl, :h_rules,
                :h_date, :non_obj, :score,
                CAST(:rm AS jsonb), CAST(:facts AS jsonb), CAST(:rules AS jsonb), CAST(:rep AS jsonb)
            )
            """
        ),
        {
            "id": snap_id,
            "eid": exam_id,
            "pid": position_id,
            "nid": resolved_notice_id,
            "dver": doc_version,
            "ver": next_ver,
            "state": state,
            "h_pos": has_validated_positions,
            "h_syl": has_validated_syllabus,
            "h_rules": has_validated_exam_rules,
            "h_date": has_validated_test_date,
            "non_obj": is_non_objective_selection,
            "score": evidence_score,
            "rm": json.dumps(readiness_matrix, ensure_ascii=False),
            "facts": json.dumps(official_facts, ensure_ascii=False),
            "rules": json.dumps(exam_rules, ensure_ascii=False),
            "rep": json.dumps(validation_report, ensure_ascii=False),
        },
    )

    for vd in validated_disciplines:
        ev_doc = official_doc_map.get(uuid.UUID(vd["evidence_document_id"])) if vd.get("evidence_document_id") else None
        await db.execute(
            text(
                """
                INSERT INTO exam_provenance_records (
                    id, exam_id, position_id, entity_type, entity_id, field_name, field_value,
                    document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
                ) VALUES (
                    :id, :eid, :pid, 'discipline', :ent_id, 'name', :val,
                    :doc_id, :sha, :pg, :exc, 'ssot_8layer_validation', 'VALIDATED', :ver
                )
                """
            ),
            {
                "id": uuid.uuid4(),
                "eid": exam_id,
                "pid": position_id,
                "ent_id": vd["id"],
                "val": vd["name"],
                "doc_id": ev_doc.id if ev_doc else None,
                "sha": ev_doc.sha256_hash if ev_doc else None,
                "pg": vd.get("evidence_page"),
                "exc": vd["evidence_note"],
                "ver": next_ver,
            },
        )

    await db.commit()

    friendly = FRIENDLY_STATE_LABELS.get(
        state,
        {"title": "Análise documental em andamento", "message": "Estamos conferindo as informações oficiais do seu concurso."},
    )

    return {
        "snapshot_id": str(snap_id),
        "exam_id": str(exam_id),
        "position_id": str(position_id) if position_id else None,
        "notice_id": str(resolved_notice_id) if resolved_notice_id else None,
        "document_version": doc_version,
        "ssot_version": next_ver,
        "state": state,
        "friendly_title": friendly["title"],
        "friendly_message": friendly["message"],
        "has_validated_positions": has_validated_positions,
        "has_validated_syllabus": has_validated_syllabus,
        "has_validated_exam_rules": has_validated_exam_rules,
        "has_validated_test_date": has_validated_test_date,
        "is_non_objective_selection": is_non_objective_selection,
        "evidence_coverage_score": evidence_score,
        "readiness_matrix": readiness_matrix,
        "official_facts": official_facts,
        "exam_rules": exam_rules,
        "validation_report": validation_report,
        "open_dependencies": [
            {
                "id": str(d["id"]),
                "missing_info": d["missing_info"],
                "expected_doc_type": d["expected_doc_type"],
                "criticality": d["criticality"],
                "resolution_status": d["resolution_status"],
                "source_page": d["source_page"],
                "evidence_excerpt": d["evidence_excerpt"],
                "referenced_urls": d["referenced_urls_json"] or [],
                "reason_detail": d["reason_detail"],
            }
            for d in open_deps
        ],
    }


async def get_latest_ssot_snapshot(
    db: AsyncSession,
    exam_id: uuid.UUID,
    position_id: Optional[uuid.UUID] = None,
    *,
    notice_id: Optional[uuid.UUID] = None,
    auto_compute: bool = True,
) -> Dict[str, Any]:
    """
    Recupera a versão mais recente da SSOT ESTRITAMENTE para o escopo solicitado (NC-03 / T08).
    Quando `position_id` é informado, NUNCA faz fallback para snapshot geral (`position_id IS NULL`).
    """
    await ensure_ssot_schema(db)

    if position_id is not None:
        if notice_id is not None:
            row = (
                await db.execute(
                    text(
                        """
                        SELECT * FROM exam_ssot_snapshots
                        WHERE exam_id = :eid AND position_id = :pid AND notice_id = :nid
                        ORDER BY ssot_version DESC
                        LIMIT 1
                        """
                    ),
                    {"eid": exam_id, "pid": position_id, "nid": notice_id},
                )
            ).mappings().first()
        else:
            row = (
                await db.execute(
                    text(
                        """
                        SELECT * FROM exam_ssot_snapshots
                        WHERE exam_id = :eid AND position_id = :pid
                        ORDER BY document_version DESC, ssot_version DESC
                        LIMIT 1
                        """
                    ),
                    {"eid": exam_id, "pid": position_id},
                )
            ).mappings().first()
    else:
        if notice_id is not None:
            row = (
                await db.execute(
                    text(
                        """
                        SELECT * FROM exam_ssot_snapshots
                        WHERE exam_id = :eid AND position_id IS NULL AND notice_id = :nid
                        ORDER BY ssot_version DESC
                        LIMIT 1
                        """
                    ),
                    {"eid": exam_id, "nid": notice_id},
                )
            ).mappings().first()
        else:
            row = (
                await db.execute(
                    text(
                        """
                        SELECT * FROM exam_ssot_snapshots
                        WHERE exam_id = :eid AND position_id IS NULL
                        ORDER BY document_version DESC, ssot_version DESC
                        LIMIT 1
                        """
                    ),
                    {"eid": exam_id},
                )
            ).mappings().first()

    if not row:
        if auto_compute:
            return await validate_and_consolidate_ssot(
                db, exam_id, position_id=position_id, notice_id=notice_id, trigger="on_demand"
            )
        return {}

    deps_rows = (
        await db.execute(
            text(
                """
                SELECT id, missing_info, expected_doc_type, criticality, resolution_status,
                       source_page, evidence_excerpt, referenced_urls_json, reason_detail
                FROM exam_document_dependencies
                WHERE exam_id = :eid AND (position_id IS NULL OR position_id = :pid)
                  AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id, "pid": position_id},
        )
    ).mappings().all()

    friendly = FRIENDLY_STATE_LABELS.get(
        row["state"],
        {"title": "Análise documental em andamento", "message": "Estamos conferindo as informações oficiais do seu concurso."},
    )
    return {
        "snapshot_id": str(row["id"]),
        "exam_id": str(row["exam_id"]),
        "position_id": str(row["position_id"]) if row["position_id"] else None,
        "notice_id": str(row["notice_id"]) if row.get("notice_id") else None,
        "document_version": int(row.get("document_version") or 1),
        "ssot_version": row["ssot_version"],
        "state": row["state"],
        "friendly_title": friendly["title"],
        "friendly_message": friendly["message"],
        "has_validated_positions": bool(row["has_validated_positions"]),
        "has_validated_syllabus": bool(row["has_validated_syllabus"]),
        "has_validated_exam_rules": bool(row["has_validated_exam_rules"]),
        "has_validated_test_date": bool(row["has_validated_test_date"]),
        "is_non_objective_selection": bool(row["is_non_objective_selection"]),
        "evidence_coverage_score": float(row["evidence_coverage_score"] or 0.0),
        "readiness_matrix": row["readiness_matrix_json"] or {},
        "official_facts": row["official_facts_json"] or {},
        "exam_rules": row["exam_rules_json"] or {},
        "validation_report": row["validation_report_json"] or {},
        "open_dependencies": [
            {
                "id": str(d["id"]),
                "missing_info": d["missing_info"],
                "expected_doc_type": d["expected_doc_type"],
                "criticality": d["criticality"],
                "resolution_status": d["resolution_status"],
                "source_page": d["source_page"],
                "evidence_excerpt": d["evidence_excerpt"],
                "referenced_urls": d["referenced_urls_json"] or [],
                "reason_detail": d["reason_detail"],
            }
            for d in deps_rows
        ],
        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None,
    }


async def enforce_module_readiness(
    db: AsyncSession,
    exam_id: uuid.UUID,
    module_key: str,
    *,
    position_id: Optional[uuid.UUID] = None,
    user_id: Optional[uuid.UUID] = None,
    notice_id: Optional[uuid.UUID] = None,
) -> Dict[str, Any]:
    """
    CAMADA CENTRAL DE AUTORIZAÇÃO FUNCIONAL (FAIL-CLOSED POR CONCURSO + CARGO + VERSÃO — NC-03).
    1. Se `position_id` não foi informado, tenta recuperar de `user_exams` para `(user_id, exam_id)`.
    2. Se o concurso possui cargos e ainda não há cargo selecionado -> HTTP 422 POSITION_SELECTION_REQUIRED.
    3. Se o cargo não pertence ao concurso -> HTTP 422 POSITION_EXAM_MISMATCH.
    4. Consulta estritamente o snapshot SSOT daquele cargo/versão; nunca usa snapshot geral para liberar cargo pendente.
    """
    resolved_pos_id = position_id
    if resolved_pos_id is None and user_id is not None:
        ue_row = (
            await db.execute(
                select(UserExam.position_id).where(
                    UserExam.user_id == user_id,
                    UserExam.exam_id == exam_id,
                )
            )
        ).first()
        if ue_row and ue_row[0]:
            resolved_pos_id = ue_row[0]

    # Se cargo ainda ausente, verifica se o concurso exige seleção de cargo
    if resolved_pos_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "POSITION_SELECTION_REQUIRED",
                "module": module_key,
                "exam_id": str(exam_id),
                "friendly_title": "Selecione o cargo do edital",
                "message": (
                    "Para liberar esta ferramenta com precisão, primeiro selecione o cargo/especialidade "
                    "que você vai disputar neste concurso."
                ),
                "action_label": "Escolher meu cargo",
                "action_url": "/concursos/disponiveis",
            },
        )

    # Valida que o cargo pertence ao concurso (T06)
    try:
        ssot = await get_latest_ssot_snapshot(
            db, exam_id, position_id=resolved_pos_id, notice_id=notice_id, auto_compute=True
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "POSITION_EXAM_MISMATCH",
                "module": module_key,
                "exam_id": str(exam_id),
                "position_id": str(resolved_pos_id),
                "friendly_title": "Cargo incompatível com o concurso",
                "message": str(ve),
            },
        )

    matrix = ssot.get("readiness_matrix") or {}
    mod_rule = matrix.get(module_key)
    if mod_rule and not mod_rule.get("allowed", False):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "SYLLABUS_PENDING_VALIDATION",
                "module": module_key,
                "exam_id": str(exam_id),
                "position_id": str(resolved_pos_id),
                "notice_id": ssot.get("notice_id"),
                "state": ssot.get("state"),
                "friendly_title": ssot.get("friendly_title", "Conteúdo programático pendente"),
                "message": mod_rule.get("reason") or ssot.get("friendly_message"),
                "open_dependencies": ssot.get("open_dependencies", []),
                "action_label": "Enviar Documento do Edital",
                "action_url": "/concursos/disponiveis",
            },
        )
    return ssot


async def notify_exam_update(
    db: AsyncSession,
    exam_id: uuid.UUID,
    *,
    title: str,
    message: str,
    action_label: str = "VER DOCUMENTOS DO CONCURSO",
    action_url: str = "/concursos/disponiveis",
) -> int:
    user_ids = list(
        (await db.execute(select(UserExam.user_id).where(UserExam.exam_id == exam_id))).scalars().all()
    )
    for uid in set(user_ids):
        db.add(
            Notification(
                user_id=uid,
                exam_id=exam_id,
                title=title[:190],
                message=message,
                action_label=action_label,
                action_url=action_url,
            )
        )
    await db.commit()
    return len(set(user_ids))


async def run_retroactive_audit(db: AsyncSession) -> Dict[str, Any]:
    """Auditoria retroativa não destrutiva de todos os concursos cadastrados (sem fabricar validações)."""
    await ensure_ssot_schema(db)
    exams = list((await db.execute(select(Exam).order_by(Exam.created_at.desc()))).scalars().all())
    results = []
    for ex in exams:
        snap = await validate_and_consolidate_ssot(db, ex.id, position_id=None, trigger="retroactive_audit")
        # Conta quantos cargos têm snapshot VALIDATED na SSOT
        val_pos_cnt = int(
            (
                await db.execute(
                    text(
                        """
                        SELECT count(DISTINCT position_id) FROM exam_ssot_snapshots
                        WHERE exam_id = :eid AND position_id IS NOT NULL AND has_validated_syllabus = TRUE
                        """
                    ),
                    {"eid": ex.id},
                )
            ).scalar()
            or 0
        )
        results.append(
            {
                "exam_id": str(ex.id),
                "title": ex.title,
                "state": SSOTStateEnum.VALIDATED.value if val_pos_cnt > 0 else snap["state"],
                "ssot_version": snap["ssot_version"],
                "positions_count": snap["official_facts"]["positions_count"],
                "validated_positions_count": val_pos_cnt,
                "validated_disciplines": snap["official_facts"]["validated_disciplines_count"],
                "unverified_disciplines": snap["official_facts"]["unverified_disciplines_count"],
                "open_dependencies": len(snap["open_dependencies"]),
                "evidence_coverage_score": snap["evidence_coverage_score"],
            }
        )
    return {
        "audited_at": datetime.now(timezone.utc).isoformat(),
        "total_exams_audited": len(results),
        "validated_count": sum(1 for r in results if r["state"] == SSOTStateEnum.VALIDATED.value),
        "pending_count": sum(1 for r in results if r["state"] != SSOTStateEnum.VALIDATED.value),
        "exams": results,
    }


def compute_rectification_diff(old_disciplines: List[str], new_disciplines: List[str]) -> Dict[str, List[str]]:
    old_map = {_norm(x): x for x in old_disciplines if x}
    new_map = {_norm(x): x for x in new_disciplines if x}
    return {
        "added": [new_map[k] for k in new_map if k not in old_map],
        "removed": [old_map[k] for k in old_map if k not in new_map],
        "unchanged": [new_map[k] for k in new_map if k in old_map],
    }


async def resolve_exam_conflict(
    db: AsyncSession,
    *,
    conflict_id: uuid.UUID,
    admin_user_id: uuid.UUID,
    resolution_note: str,
) -> Dict[str, Any]:
    await ensure_ssot_schema(db)
    row = (
        await db.execute(
            text("SELECT id, exam_id, position_id, field_name FROM exam_conflicts WHERE id = :cid"),
            {"cid": conflict_id},
        )
    ).mappings().first()
    if not row:
        raise ValueError("Conflito documental não encontrado.")
    await db.execute(
        text(
            """
            UPDATE exam_conflicts
            SET status = 'RESOLVED',
                resolution_note = :note,
                resolved_by = :uid,
                updated_at = NOW()
            WHERE id = :cid
            """
        ),
        {"note": resolution_note[:1000], "uid": admin_user_id, "cid": conflict_id},
    )
    await db.commit()
    ssot = await validate_and_consolidate_ssot(
        db, row["exam_id"], position_id=row["position_id"], trigger="admin_conflict_resolution"
    )
    return {
        "status": "resolved",
        "conflict_id": str(conflict_id),
        "ssot_version": ssot["ssot_version"],
        "state": ssot["state"],
    }
