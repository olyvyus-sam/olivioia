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
import hashlib
import logging
import re
import unicodedata
import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.catalog import Notification, UserExam
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.exam import (
    Discipline,
    Exam,
    ExamBoard,
    ExamNotice,
    ExamPosition,
    PositionDiscipline,
    Topic,
)
from app.services.evidence_validation import (
    EvidenceCandidate,
    EvidenceDecision,
    EvidenceSource,
    evaluate_evidence,
    explicit_position_scope,
    find_contextual_excerpt,
    find_document_context,
    find_syllabus_section,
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


def _find_assessment_rule_evidence(
    document_pages: Dict[uuid.UUID, Dict[int, str]],
    official_doc_map: Dict[uuid.UUID, Document],
    patterns: Tuple[str, ...],
) -> Optional[Dict[str, Any]]:
    """Find a positive, page-local assessment rule in selected official sources."""
    pattern = re.compile(r"\b(?:" + "|".join(re.escape(_norm(value)) for value in patterns) + r")\b")
    denied = re.compile(
        r"\bnao\s+(?:havera|sera\s+(?:realizada|aplicada|exigida)|se\s+aplica|"
        r"constara|contemplara|incluira)\b.{0,100}\b(?:prova|avaliacao)\b"
    )
    denied_after = re.compile(
        r"\b(?:prova|avaliacao)\b.{0,70}\bnao\s+(?:havera|sera\s+(?:realizada|aplicada|exigida)|"
        r"se\s+aplica|constara|contemplara|incluira)\b"
    )
    for document_id, pages in document_pages.items():
        source = official_doc_map.get(document_id)
        if source is None or not source.sha256_hash:
            continue
        for page_number, page_text in pages.items():
            for line in page_text.splitlines():
                # Do not let a negated rule elsewhere on the same OCR/PDF line
                # negate or validate this modality; scope the decision to its sentence.
                for sentence in re.split(r"(?<=[.!?;])\s+", line):
                    normalized = _norm(sentence)
                    match = pattern.search(normalized)
                    if not match:
                        continue
                    context = normalized[max(0, match.start() - 110):min(len(normalized), match.end() + 30)]
                    if denied.search(context) or denied_after.search(context):
                        continue
                    return {
                        "document_id": str(document_id), "document_sha256": source.sha256_hash,
                        "page": int(page_number), "excerpt": sentence.strip()[:1200],
                        "method": "deterministic_positive_assessment_rule",
                    }
    return None


async def _record_conflicting_test_dates(
    db: AsyncSession,
    *,
    exam_id: uuid.UUID,
    notice_id: Optional[uuid.UUID],
    position_id: Optional[uuid.UUID],
    document_pages: Dict[uuid.UUID, Dict[int, str]],
    official_doc_map: Dict[uuid.UUID, Document],
) -> Optional[uuid.UUID]:
    """Record two conflicting labeled dates without selecting or overwriting either."""
    candidates: List[Dict[str, Any]] = []
    date_pattern = re.compile(
        r"(?i)(?:aplica[çc][ãa]o\s+da[s]?\s+prova[s]?|data\s+da\s+prova)[^\n.]{0,120}?"
        r"(\d{2}/\d{2}/\d{4})"
    )
    for document_id, pages in document_pages.items():
        document = official_doc_map.get(document_id)
        if document is None or not document.sha256_hash:
            continue
        for page_number, page_text in pages.items():
            for line in page_text.splitlines():
                match = date_pattern.search(line)
                if not match:
                    continue
                value = match.group(1)
                try:
                    datetime.strptime(value, "%d/%m/%Y")
                except ValueError:
                    continue
                candidates.append({
                    "value": value, "document_id": str(document_id),
                    "document_sha256": document.sha256_hash, "page": int(page_number),
                    "excerpt": line.strip()[:1200],
                })
    first_by_value: Dict[str, Dict[str, Any]] = {}
    for candidate in candidates:
        first_by_value.setdefault(candidate["value"], candidate)
    if len(first_by_value) < 2:
        return None
    conflicting_values = list(first_by_value.values())[:2]
    source_a, source_b = conflicting_values
    source_key = lambda source: (
        source["document_id"], source["document_sha256"], source["page"], source["value"],
    )
    pair = {source_key(source_a), source_key(source_b)}
    existing = (await db.execute(text("""
        SELECT id, source_a_json, source_b_json, status
        FROM exam_conflicts
        WHERE exam_id = :eid AND notice_id IS NOT DISTINCT FROM :nid
          AND position_id IS NOT DISTINCT FROM :pid AND field_name = 'test_date'
    """), {"eid": exam_id, "nid": notice_id, "pid": position_id})).mappings().all()
    for row in existing:
        old_a, old_b = row["source_a_json"] or {}, row["source_b_json"] or {}
        if {source_key(old_a), source_key(old_b)} == pair:
            return row["id"]
    conflict_id = uuid.uuid4()
    await db.execute(text("""
        INSERT INTO exam_conflicts (
            id, exam_id, notice_id, position_id, field_name,
            source_a_json, source_b_json, status
        ) VALUES (
            :id, :eid, :nid, :pid, 'test_date',
            CAST(:source_a AS jsonb), CAST(:source_b AS jsonb), 'OPEN'
        )
    """), {
        "id": conflict_id, "eid": exam_id, "nid": notice_id, "pid": position_id,
        "source_a": json.dumps(source_a, ensure_ascii=False),
        "source_b": json.dumps(source_b, ensure_ascii=False),
    })
    return conflict_id


def _semantic_snapshot_fingerprint(
    *, state: str, has_validated_positions: bool, has_validated_syllabus: bool,
    has_validated_exam_rules: bool, has_validated_test_date: bool,
    is_non_objective_selection: bool, evidence_coverage_score: float,
    document_version: int, readiness_matrix: Dict[str, Any],
    official_facts: Dict[str, Any], exam_rules: Dict[str, Any],
    official_corpus: str = "",
) -> str:
    """Hash only consolidated official semantics, excluding trigger/time audit fields."""
    payload = {
        "state": state,
        "has_validated_positions": has_validated_positions,
        "has_validated_syllabus": has_validated_syllabus,
        "has_validated_exam_rules": has_validated_exam_rules,
        "has_validated_test_date": has_validated_test_date,
        "is_non_objective_selection": is_non_objective_selection,
        "evidence_coverage_score": evidence_coverage_score,
        "document_version": document_version,
        "readiness_matrix": readiness_matrix,
        "official_facts": official_facts,
        "exam_rules": exam_rules,
        "official_corpus": _norm(official_corpus),
    }
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


async def ensure_ssot_schema(db: AsyncSession) -> None:
    """Check the provisioned schema without creating or changing it at runtime."""
    schema_ready = await db.scalar(
        text("""
            SELECT
                to_regclass('public.position_disciplines') IS NOT NULL
                AND to_regclass('public.exam_ssot_snapshots') IS NOT NULL
                AND to_regclass('public.exam_document_dependencies') IS NOT NULL
                AND to_regclass('public.exam_provenance_records') IS NOT NULL
                AND to_regclass('public.exam_conflicts') IS NOT NULL
                AND to_regclass('public.exam_research_runs') IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'exam_ssot_snapshots'
                        AND column_name = 'notice_id'
                )
                AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'exam_document_dependencies'
                        AND column_name = 'notice_id'
                )
                AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'documents'
                        AND column_name = 'official_verification_status'
                )
                AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'exam_ssot_snapshots'
                        AND column_name = 'content_fingerprint'
                )
        """)
    )
    if not schema_ready:
        logger.error("SSOT schema is unavailable. Apply the required Alembic revisions.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="A consulta ao edital está temporariamente indisponível.",
        )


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
        doc_cat = (doc.metadata_payload or {}).get("doc_category")
        if doc_cat not in OFFICIAL_DOC_CATEGORIES:
            raise ValueError(
                f"Material privado/não oficial ('{doc_cat}') não pode ser promovido como evidência oficial da SSOT."
            )
        if not _official_document_matches_scope(doc, notice_id, position_id):
            raise ValueError("Documento oficial não pertence à versão documental e ao cargo do vínculo.")

    if validation_status == InfoValidationStatusEnum.VALIDATED.value and evidence_document_id is None:
        raise ValueError("Vínculo não pode ser marcado como VALIDATED sem evidence_document_id oficial.")

    values = dict(
        scope_type=DisciplineScopeTypeEnum(scope_type).value,
        validation_status=InfoValidationStatusEnum(validation_status).value,
        evidence_document_id=evidence_document_id,
        evidence_page=evidence_page,
        evidence_excerpt=evidence_excerpt,
        weight_override=weight_override,
        question_count_override=question_count_override,
    )
    statement = insert(PositionDiscipline).values(
        exam_id=exam_id,
        notice_id=notice_id,
        position_id=position_id,
        discipline_id=discipline_id,
        **values,
    )
    statement = statement.on_conflict_do_update(
        constraint="uq_pos_disc_notice", set_={**values, "updated_at": datetime.now(timezone.utc)}
    ).returning(PositionDiscipline)
    return (await db.scalars(statement.execution_options(populate_existing=True))).one()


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
    syllabus_complete: Optional[bool] = None,
    syllabus_awaiting_publication: bool = False,
    has_validated_exam_board: bool = False,
    essential_field_facts: Optional[Dict[str, Dict[str, Any]]] = None,
    assessment_modalities: Optional[Dict[str, Any]] = None,
) -> Dict[str, Dict[str, Any]]:
    """
    Camada 7 — Matriz determinística de prontidão por módulo.
    Um snapshot geral (position_scoped=False) quando o concurso possui cargos NUNCA autoriza
    a preparação contextualizada sem seleção e validação específica do cargo.
    """
    syllabus_ready = position_scoped and has_validated_syllabus and not has_open_conflicts
    complete = syllabus_ready and open_critical_deps == 0 and syllabus_complete is True
    planning_ready = syllabus_ready and open_critical_deps == 0
    simulation_ready = planning_ready and not is_non_objective_selection

    def _entry(
        allowed: bool,
        mode: str,
        reason: Optional[str] = None,
        *,
        reason_code: Optional[str] = None,
        availability_state: Optional[str] = None,
        action: Optional[Dict[str, str]] = None,
    ) -> Dict[str, Any]:
        state_val = availability_state
        if state_val is None:
            if not allowed:
                state_val = "not_applicable" if mode == "not_applicable" else "awaiting_evidence"
            elif mode in {
                "official_without_date",
                "training_only",
                "official_topics_generic_format",
                "partial",
                "pedagogical_general",
                "restricted_no_fabrication",
                "recommended_only",
            }:
                state_val = "limited"
            else:
                state_val = "available"
        return {
            "allowed": allowed,
            "mode": mode,
            "reason": reason,
            "reason_code": reason_code,
            "availability_state": state_val,
            "action": action,
        }

    if not position_scoped and has_validated_positions:
        block_reason = "Selecione um cargo específico deste concurso para verificar a prontidão e liberar a preparação."
        blocked_mode = "position_required"
        block_reason_code = "POSITION_SELECTION_REQUIRED"
        block_action = {"label": "Selecionar cargo", "url": "/concursos/disponiveis"}
    elif has_open_conflicts:
        block_reason = "Há conflito documental pendente de revisão entre publicações oficiais deste concurso/cargo."
        blocked_mode = "blocked_conflict"
        block_reason_code = "OPEN_DOCUMENT_CONFLICT"
        block_action = {"label": "Revisar documentos do concurso", "url": "/concursos"}
    elif open_critical_deps:
        block_reason = "Há documentação oficial crítica pendente para este cargo."
        blocked_mode = "blocked_critical_dependency"
        block_reason_code = "CRITICAL_DEPENDENCY_OPEN"
        block_action = {"label": "Enviar documento complementar", "url": "/concursos"}
    elif syllabus_awaiting_publication:
        block_reason = "O programa oficial deste cargo ainda aguarda publicação pelo órgão responsável."
        blocked_mode = "awaiting_publication"
        block_reason_code = "SYLLABUS_AWAITING_PUBLICATION"
        block_action = {"label": "Acompanhar documentos do concurso", "url": "/concursos"}
    else:
        block_reason = (
            "Conteúdo programático oficial ainda não validado com evidência documental para o cargo selecionado. "
            "Envie o documento complementar em 'Documentos do meu concurso' ou aguarde a investigação automática."
        )
        blocked_mode = "blocked"
        block_reason_code = "SYLLABUS_PENDING_VALIDATION"
        block_action = {"label": "Enviar documento complementar", "url": "/concursos"}

    field_facts = essential_field_facts or {}
    modalities = assessment_modalities or {}
    objective_identified = bool(modalities.get("has_prova_objetiva"))
    other_mode_identified = any(bool(modalities.get(key)) for key in (
        "has_prova_discursiva", "has_prova_didatica", "has_prova_titulos",
    )) or is_non_objective_selection
    has_any_assessment = objective_identified or other_mode_identified
    def _field_status(name: str, default: str = "NOT_IDENTIFIED") -> str:
        return str((field_facts.get(name) or {}).get("status") or default)

    essential_information = {
        "scope": "campos mínimos usados nesta matriz de prontidão; não representa o universo completo do edital",
        "fields": [
            {
                "field": "cargo",
                "criticality": "CRITICAL",
                "status": "VALIDATED" if has_validated_positions else "PENDING",
                "affects_tools": ["ferramentas contextuais por cargo"],
            },
            {
                "field": "conteudo_programatico",
                "criticality": "CRITICAL",
                "status": (
                    "COMPLETE" if complete else
                    "PARTIAL" if has_validated_syllabus else
                    "AWAITING_PUBLICATION" if syllabus_awaiting_publication else "PENDING"
                ),
                "affects_tools": ["ferramentas pedagógicas oficiais"],
            },
            {
                "field": "modalidade_avaliacao",
                "criticality": "IMPORTANT",
                "status": "IDENTIFIED" if (has_validated_exam_rules or is_non_objective_selection) else "NOT_IDENTIFIED",
                "affects_tools": ["simulados_edital", "questoes_contextuais"],
            },
            {
                "field": "data_prova",
                "criticality": "IMPORTANT",
                "status": "VALIDATED" if has_validated_test_date else "NOT_IDENTIFIED",
                "affects_tools": ["planejamento orientado à data"],
            },
            {
                "field": "banca_examinadora",
                "criticality": "IMPORTANT",
                "status": "VALIDATED" if has_validated_exam_board else "NOT_IDENTIFIED",
                "affects_tools": ["formato fiel de questões e simulados"],
            },
            {
                "field": "escolaridade_exigida",
                "criticality": "IMPORTANT",
                "status": _field_status("escolaridade_exigida"),
                "affects_tools": ["orientação de requisitos do cargo"],
            },
            {
                "field": "requisitos_do_cargo",
                "criticality": "IMPORTANT",
                "status": _field_status("requisitos_do_cargo"),
                "affects_tools": ["orientação de requisitos do cargo"],
            },
            {
                "field": "numero_de_vagas",
                "criticality": "IMPORTANT",
                "status": _field_status("numero_de_vagas"),
                "affects_tools": ["informações do concurso"],
            },
            {
                "field": "remuneracao",
                "criticality": "IMPORTANT",
                "status": _field_status("remuneracao"),
                "affects_tools": ["informações do concurso"],
            },
            {
                "field": "quantidade_questoes",
                "criticality": "IMPORTANT",
                "status": "NOT_APPLICABLE" if (other_mode_identified and not objective_identified) else _field_status("quantidade_questoes"),
                "applicability": "APPLICABLE" if objective_identified else "NOT_APPLICABLE" if (other_mode_identified and not objective_identified) else "UNKNOWN",
                "affects_tools": ["simulados_edital"],
            },
            {
                "field": "pesos_das_disciplinas",
                "criticality": "IMPORTANT",
                "status": _field_status("pesos_das_disciplinas"),
                "applicability": "APPLICABLE" if objective_identified else "NOT_APPLICABLE" if (other_mode_identified and not objective_identified) else "UNKNOWN",
                "affects_tools": ["priorização de estudo e simulados"],
            },
            {
                "field": "criterios_de_aprovacao_e_eliminacao",
                "criticality": "IMPORTANT",
                "status": _field_status("criterios_de_aprovacao_e_eliminacao"),
                "affects_tools": ["estimativa de desempenho e orientação sobre o certame"],
            },
        ],
    }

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
        "edital_verticalizado": _entry(
            syllabus_ready,
            ("official" if complete else "partial") if syllabus_ready else blocked_mode,
            (
                "Exibindo apenas os tópicos oficiais já validados."
                if syllabus_ready and not complete
                else (None if syllabus_ready else block_reason)
            ),
            reason_code=("PARTIAL_SYLLABUS" if syllabus_ready and not complete else (None if syllabus_ready else block_reason_code)),
            action=None if syllabus_ready else block_action,
        ),
        "cronograma": _entry(
            planning_ready,
            ("partial" if syllabus_complete is False else
             "official_with_date" if has_validated_test_date else "official_without_date") if planning_ready else blocked_mode,
            (
                "Cronograma oficial liberado sem data definitiva da prova. Quando a data oficial for publicada, o plano poderá ser ajustado."
                if planning_ready and syllabus_complete is not False and not has_validated_test_date
                else (
                    "Cronograma liberado em modo parcial com os tópicos oficiais já validados."
                    if planning_ready and syllabus_complete is False
                    else (None if planning_ready else block_reason)
                )
            ),
            reason_code=(
                "EXAM_DATE_PENDING"
                if planning_ready and syllabus_complete is not False and not has_validated_test_date
                else ("PARTIAL_SYLLABUS" if planning_ready and syllabus_complete is False else (None if planning_ready else block_reason_code))
            ),
            action=None if planning_ready else block_action,
        ),
        "questoes_contextuais": _entry(
            syllabus_ready,
            ("official_format" if (has_validated_exam_rules and has_validated_exam_board) else "official_topics_generic_format") if syllabus_ready else blocked_mode,
            (
                "Treino em modo pedagógico sobre os tópicos oficiais validados; o estilo fiel de banca ainda não está confirmado."
                if syllabus_ready and not (has_validated_exam_rules and has_validated_exam_board)
                else (None if syllabus_ready else block_reason)
            ),
            reason_code=(
                "EXAM_FORMAT_PEDAGOGICAL"
                if syllabus_ready and not (has_validated_exam_rules and has_validated_exam_board)
                else (None if syllabus_ready else block_reason_code)
            ),
            action=None if syllabus_ready else block_action,
        ),
        "simulados_edital": (
            _entry(
                False,
                "not_applicable",
                "Este certame não prevê prova objetiva convencional (seleção docente/didática/títulos). Os demais recursos de estudo sobre o programa validado permanecem disponíveis.",
                reason_code="NON_OBJECTIVE_SELECTION",
                availability_state="not_applicable",
                action={"label": "Estudar pelo Edital Verticalizado", "url": "/edital-verticalizado"},
            )
            if is_non_objective_selection and syllabus_ready
            else _entry(
                simulation_ready,
                (
                    "faithful_exam"
                    if (complete and has_validated_exam_rules and _field_status("quantidade_questoes") in {"VALIDATED", "COMPLETE"})
                    else "training_only"
                ) if simulation_ready else blocked_mode,
                (
                    "Modo treino pedagógico: a composição exata da prova objetiva (como quantidade de questões) ainda não foi publicada; o simulado usa os tópicos oficiais validados."
                    if simulation_ready and not (complete and has_validated_exam_rules and _field_status("quantidade_questoes") in {"VALIDATED", "COMPLETE"})
                    else (None if simulation_ready else block_reason)
                ),
                reason_code=(
                    "OBJECTIVE_COMPOSITION_PENDING"
                    if simulation_ready and not (complete and has_validated_exam_rules and _field_status("quantidade_questoes") in {"VALIDATED", "COMPLETE"})
                    else (None if simulation_ready else block_reason_code)
                ),
                action=None if simulation_ready else block_action,
            )
        ),
        "flashcards_edital": _entry(
            syllabus_ready,
            "official" if syllabus_ready else "blocked_free_only",
            None if syllabus_ready else block_reason,
            reason_code=None if syllabus_ready else block_reason_code,
            action=None if syllabus_ready else block_action,
        ),
        "resumos_edital": _entry(
            syllabus_ready,
            "official" if syllabus_ready else blocked_mode,
            None if syllabus_ready else block_reason,
            reason_code=None if syllabus_ready else block_reason_code,
            action=None if syllabus_ready else block_action,
        ),
        "mapas_mentais": _entry(
            syllabus_ready,
            "official" if syllabus_ready else blocked_mode,
            None if syllabus_ready else block_reason,
            reason_code=None if syllabus_ready else block_reason_code,
            action=None if syllabus_ready else block_action,
        ),
        "audio_resumos": _entry(
            syllabus_ready,
            "official" if syllabus_ready else blocked_mode,
            None if syllabus_ready else block_reason,
            reason_code=None if syllabus_ready else block_reason_code,
            action=None if syllabus_ready else block_action,
        ),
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
            "syllabus_status": "complete" if complete else "partial" if has_validated_syllabus else "absent",
            "has_validated_exam_rules": has_validated_exam_rules,
            "has_validated_test_date": has_validated_test_date,
            "is_non_objective_selection": is_non_objective_selection,
            "open_critical_dependencies": open_critical_deps,
            "has_open_conflicts": has_open_conflicts,
            "essential_information": essential_information,
            "modality_requirements": {
                "prova_objetiva": {
                    "status": "IDENTIFIED" if objective_identified else "NOT_IDENTIFIED",
                    "critical_fields": ["cargo", "conteudo_programatico", "quantidade_questoes", "criterios_de_aprovacao_e_eliminacao"],
                    "important_fields": ["pesos_das_disciplinas", "banca_examinadora"],
                },
                "prova_discursiva": {
                    "status": "IDENTIFIED" if modalities.get("has_prova_discursiva") else "NOT_IDENTIFIED",
                    "critical_fields": ["cargo", "criterios_de_aprovacao_e_eliminacao"],
                    "important_fields": ["conteudo_programatico", "data_prova"],
                },
                "prova_didatica": {
                    "status": "IDENTIFIED" if modalities.get("has_prova_didatica") else "NOT_IDENTIFIED",
                    "critical_fields": ["cargo", "conteudo_programatico", "criterios_de_aprovacao_e_eliminacao"],
                    "important_fields": ["escolaridade_exigida", "data_prova"],
                },
                "avaliacao_de_titulos": {
                    "status": "IDENTIFIED" if modalities.get("has_prova_titulos") else "NOT_IDENTIFIED",
                    "critical_fields": ["cargo", "criterios_de_aprovacao_e_eliminacao"],
                    "important_fields": ["escolaridade_exigida", "requisitos_do_cargo"],
                },
                "assessment_identified": has_any_assessment,
                "scope_note": "Matriz limitada às modalidades explicitamente localizadas; ausência de evidência não prova modalidade inexistente.",
            },
        },
    }


def _official_document_matches_scope(
    doc: Document, notice_id: uuid.UUID, position_id: Optional[uuid.UUID]
) -> bool:
    metadata = doc.metadata_payload or {}
    category = metadata.get("doc_category")
    document_position = metadata.get("position_id")
    return (
        doc.status == DocumentStatusEnum.COMPLETED
        and category in OFFICIAL_DOC_CATEGORIES
        and metadata.get("is_shared_catalog") is True
        and doc.official_verification_status == "verified"
        and doc.official_notice_id == notice_id
        and metadata.get("notice_id") == str(notice_id)
        and (
            document_position is None
            or (position_id is not None and document_position == str(position_id))
        )
    )


async def _collect_official_corpus_text(
    db: AsyncSession,
    exam_id: uuid.UUID,
    notice_id: Optional[uuid.UUID],
    position_id: Optional[uuid.UUID],
) -> Tuple[str, List[Document], Dict[uuid.UUID, Dict[int, str]]]:
    if notice_id is None:
        return "", [], {}

    docs = (
        await db.execute(
            select(Document)
            .where(
                Document.exam_id == exam_id,
                Document.official_notice_id == notice_id,
                Document.official_verification_status == "verified",
            )
            .order_by(Document.created_at, Document.id)
        )
    ).scalars().all()
    official_docs = [doc for doc in docs if _official_document_matches_scope(doc, notice_id, position_id)]
    if not official_docs:
        return "", [], {}

    chunks = (
        await db.execute(
            select(DocumentChunk.document_id, DocumentChunk.page_number, DocumentChunk.text_content)
            .where(DocumentChunk.document_id.in_([doc.id for doc in official_docs]))
            .order_by(DocumentChunk.document_id, DocumentChunk.page_number, DocumentChunk.chunk_index)
        )
    ).all()
    page_chunks: Dict[uuid.UUID, Dict[int, List[str]]] = {}
    for document_id, page, chunk in chunks:
        if chunk:
            page_chunks.setdefault(document_id, {}).setdefault(page, []).append(chunk)

    document_pages = {
        document_id: {page: "\n".join(parts) for page, parts in pages.items()}
        for document_id, pages in page_chunks.items()
    }
    corpus = "\n".join(page for pages in document_pages.values() for page in pages.values())
    return corpus, official_docs, document_pages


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


_ESSENTIAL_FIELD_PATTERNS = {
    "escolaridade_exigida": re.compile(r"(?:escolaridade|requisito(?:s)?(?:\s+de\s+escolaridade)?|formação exigida)\s*[:—-]\s*(.{8,400})", re.I),
    "requisitos_do_cargo": re.compile(r"(?:requisitos?\s+(?:do|para o)\s+cargo|requisitos?\s+de\s+investidura)\s*[:—-]\s*(.{8,500})", re.I),
    "numero_de_vagas": re.compile(r"(?:total\s+de\s+vagas|vagas\s+totais|n[uú]mero\s+de\s+vagas|vagas)\s*[:—-]?\s*(\d{1,5})|\bTotal\s*\n\s*[\d\s]+\s+(\d{1,5})", re.I),
    "cadastro_reserva": re.compile(r"(?:cadastro\s+de\s+reserva|cadastro\s+reserva|\bCR\b)\s*[:—-]?\s*(sim|n[aã]o|previsto|formado|\d{1,5})?", re.I),
    "remuneracao": re.compile(r"(?:remunera[cç][aã]o|subs[ií]dio|vencimento(?:\s+b[aá]sico)?)\s*[:—-]\s*((?:R\$\s*)?[\d.]+,\d{2}(?:\s*(?:mensais|por\s+m[eê]s))?)", re.I),
    "carga_horaria": re.compile(r"(?:carga\s+hor[aá]ria|jornada\s+(?:de\s+)?trabalho)\s*[:—-]\s*(.{2,100})", re.I),
    "quantidade_questoes": re.compile(r"(?:(?:total\s+de\s+quest[oõ]es|quantidade\s+de\s+quest[oõ]es)\s*[:—-]?\s*(\d{1,3})|(\d{1,3})\s+quest[oõ]es\s+(?:objetivas|de\s+m[uú]ltipla\s+escolha))", re.I),
    "pesos_das_disciplinas": re.compile(r"(?:peso\s+(?:da\s+)?disciplina|disciplina.{0,50}peso)\s*[:—-]?\s*(.{1,120})", re.I),
    "criterios_de_aprovacao_e_eliminacao": re.compile(r"(?:ser[aá]\s+eliminad[oa]|nota\s+m[ií]nima|crit[eé]rio\s+de\s+aprova[cç][aã]o)\b.{0,350}", re.I),
}


def _extract_essential_field_evidence(official_docs, document_pages, exam_id, position, notice_id, document_version, all_positions=None):
    """Extract only explicitly labelled, page-local official values; never infer absent values."""
    fields: Dict[str, Dict[str, Any]] = {}
    coverage_complete = bool(official_docs) and all(
        len(document_pages.get(doc.id, {})) >= int(doc.total_pages or 0) for doc in official_docs
    )
    for field_name, pattern in _ESSENTIAL_FIELD_PATTERNS.items():
        candidates = []
        for doc in official_docs:
            pages = document_pages.get(doc.id, {})
            doc_position = (doc.metadata_payload or {}).get("position_id")
            for page, page_text in pages.items():
                for match in pattern.finditer(page_text):
                    scope_label = " ".join(filter(None, (position.title if position else None, position.specialty if position else None)))
                    excerpt = find_contextual_excerpt(page_text, match.group(0), position_title=scope_label or None)
                    excerpt = excerpt or match.group(0)
                    captured = next((group for group in match.groups() if group), None)
                    normalized = " ".join(captured.split()) if captured else " ".join(match.group(0).split())
                    scoped_text = find_document_context(pages, int(page))
                    local_position_heading = re.search(
                        r"(?:cargo|fun[cç][aã]o)\s*[:—-]\s*([^\n]+)", excerpt, re.IGNORECASE,
                    )
                    if position is not None and local_position_heading:
                        local_label = _norm(local_position_heading.group(1))
                        if _norm(position.title) not in local_label or (
                            position.specialty and _norm(position.specialty) not in local_label
                        ):
                            continue
                    # Cargo attribution must be local to the fact/row. A mention
                    # elsewhere on the page or in the broad document context is
                    # not evidence that a salary/requirement belongs to it.
                    single_position_notice = bool(
                        position and all_positions is not None and len(all_positions) == 1
                        and all_positions[0].id == position.id
                    )
                    position_explicit = bool(
                        position and scope_label and explicit_position_scope(excerpt, scope_label)
                    ) or single_position_notice
                    if position is not None and doc_position is not None and doc_position != str(position.id):
                        continue
                    common_explicit = bool(re.search(
                        r"\b(?:comum a todos os cargos|para todos os cargos|aplic[aá]vel a todos os cargos|todos os cargos)\b",
                        _norm(excerpt),
                    ))
                    scoped_position = position is not None and (
                        doc_position == str(position.id) or position_explicit
                    )
                    candidate_position_id = position.id if scoped_position else None
                    try:
                        deterministic = evaluate_evidence(
                            EvidenceCandidate(
                                exam_id=exam_id, notice_id=notice_id,
                                position_id=candidate_position_id,
                                position_title=position.title if scoped_position else None,
                                document_version=int(document_version), entity_type="essential_information",
                                field_name=field_name, value=normalized,
                                expected_document_id=doc.id, expected_document_sha256=doc.sha256_hash,
                            ),
                            EvidenceSource(
                                document_id=doc.id, sha256=doc.sha256_hash,
                                exam_id=exam_id, notice_id=notice_id,
                                position_id=uuid.UUID(str(doc_position)) if doc_position else candidate_position_id,
                                official=True, verified=doc.official_verification_status == "verified",
                                page_number=int(page), total_pages=max(1, int(doc.total_pages or page)),
                                page_text=page_text, excerpt=excerpt,
                                context_text=scoped_text,
                                common_to_all_positions=common_explicit,
                                document_version=int(document_version),
                            ),
                        ).decision.value
                    except (TypeError, ValueError):
                        deterministic = EvidenceDecision.INSUFFICIENT_EVIDENCE.value
                    candidates.append({
                        "value": normalized, "original_value": match.group(0).strip(),
                        "normalized_value": _norm(normalized),
                        "validation_status": deterministic,
                        "document_id": str(doc.id), "document_sha256": doc.sha256_hash,
                        "source_url": doc.official_source_url, "page": int(page),
                        "excerpt": excerpt, "position_id": str(candidate_position_id) if candidate_position_id else None,
                        "position_title": position.title if scoped_position else None,
                        "specialty": position.specialty if scoped_position else None,
                        "exam_id": str(exam_id), "notice_id": str(notice_id),
                        "document_version": int(document_version),
                    })
        # Multiple distinct values in scope are conflicts; preserve them but do not select arbitrarily.
        supported = [item for item in candidates if item["validation_status"] == EvidenceDecision.SUPPORTED.value]
        distinct_supported = {item["value"].casefold() for item in supported}
        status_value = "VALIDATED" if len({item["value"].casefold() for item in supported}) == 1 and supported and len(supported) == len(candidates) else (
            "PARTIAL" if field_name in {"pesos_das_disciplinas", "criterios_de_aprovacao_e_eliminacao", "requisitos_do_cargo"} and len(distinct_supported) > 1 and len(supported) == len(candidates) else
            "CONFLICTING" if len(distinct_supported) > 1 or any(item["validation_status"] == EvidenceDecision.CONTRADICTED.value for item in candidates) else
            "PARTIAL" if supported or any(item["validation_status"] == EvidenceDecision.PARTIALLY_SUPPORTED.value for item in candidates) else
            "INCONCLUSIVE" if candidates or (official_docs and not coverage_complete) else
            "NOT_IDENTIFIED" if coverage_complete else "PENDING"
        )
        fields[field_name] = {
            "status": status_value,
            "value": supported[0]["value"] if status_value == "VALIDATED" else None,
            "evidence": candidates if candidates else [],
        }

    # Reconcile verified position-scoped portal/edital evidence (never fabricate unverified fields).
    if position is not None:
        stages = position.test_stages if isinstance(position.test_stages, dict) else {}
        portal_prov = stages.get("official_portal_provenance") if isinstance(stages.get("official_portal_provenance"), dict) else {}
        edital_ev = stages.get("edital_evidence") if isinstance(stages.get("edital_evidence"), dict) else {}

        if (
            fields.get("numero_de_vagas", {}).get("status") != "VALIDATED"
            and position.vacancies_direct is not None
            and portal_prov.get("source_url")
        ):
            v_ev = edital_ev.get("numero_de_vagas") if isinstance(edital_ev.get("numero_de_vagas"), dict) else {}
            v_val = v_ev.get("value") or f"{int(position.vacancies_direct)} vaga(s) imediata(s) ({position.position_code or 'SIGRH'})"
            fields["numero_de_vagas"] = {
                "status": "VALIDATED",
                "value": v_val,
                "evidence": [{
                    "value": v_val,
                    "original_value": v_ev.get("excerpt") or f"vacancies_direct={position.vacancies_direct} ({position.position_code})",
                    "normalized_value": _norm(v_val),
                    "validation_status": EvidenceDecision.SUPPORTED.value,
                    "document_id": v_ev.get("document_id"),
                    "document_sha256": v_ev.get("document_sha256"),
                    "source_url": v_ev.get("source_url") or portal_prov.get("source_url"),
                    "page": v_ev.get("page"),
                    "excerpt": v_ev.get("excerpt") or f"Portal oficial ({portal_prov.get('portal_name', 'oficial')}): {position.position_code}, {position.vacancies_direct} vaga(s).",
                    "position_id": str(position.id),
                    "position_title": position.title,
                    "specialty": position.specialty,
                    "exam_id": str(exam_id),
                    "notice_id": str(notice_id),
                    "document_version": int(document_version),
                }],
            }

        pos_field_map = {
            "escolaridade_exigida": position.education_level,
            "requisitos_do_cargo": position.requirements,
            "remuneracao": position.salary_raw,
            "criterios_de_aprovacao_e_eliminacao": (
                edital_ev.get("criterios_de_aprovacao_e_eliminacao", {}).get("value")
                if isinstance(edital_ev.get("criterios_de_aprovacao_e_eliminacao"), dict)
                else None
            ),
        }
        for fname, raw_val in pos_field_map.items():
            ev_meta = edital_ev.get(fname) if isinstance(edital_ev.get(fname), dict) else None
            val_str = str(raw_val or "").strip()
            if (
                fields.get(fname, {}).get("status") != "VALIDATED"
                and ev_meta
                and ev_meta.get("document_id")
                and ev_meta.get("page") is not None
                and ev_meta.get("excerpt")
                and val_str
                and val_str.casefold() != "não informado"
            ):
                fields[fname] = {
                    "status": "VALIDATED",
                    "value": val_str,
                    "evidence": [{
                        "value": val_str,
                        "original_value": ev_meta.get("excerpt"),
                        "normalized_value": _norm(val_str),
                        "validation_status": EvidenceDecision.SUPPORTED.value,
                        "document_id": ev_meta.get("document_id"),
                        "document_sha256": ev_meta.get("document_sha256"),
                        "source_url": ev_meta.get("source_url") or portal_prov.get("source_url"),
                        "page": int(ev_meta["page"]),
                        "excerpt": ev_meta.get("excerpt"),
                        "position_id": str(position.id),
                        "position_title": position.title,
                        "specialty": position.specialty,
                        "exam_id": str(exam_id),
                        "notice_id": str(notice_id),
                        "document_version": int(document_version),
                    }],
                }

    return fields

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
            .execution_options(populate_existing=True)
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

    corpus_raw, official_docs, document_pages = await _collect_official_corpus_text(
        db, exam_id, resolved_notice_id, position_id
    )
    official_doc_map = {doc.id: doc for doc in official_docs}

    total_pages = sum(int(d.total_pages or 0) for d in official_docs)
    total_chunks = sum(int(d.total_chunks or 0) for d in official_docs)
    processed_pages = sum(len(pages) for pages in document_pages.values())
    extraction_ok = len(official_docs) > 0 and (len(corpus_raw) >= 120 or total_chunks > 0)
    essential_field_facts = _extract_essential_field_evidence(
        official_docs, document_pages, exam_obj.id, target_position, resolved_notice_id, doc_version,
        all_positions=list(target_notice.positions or []) if target_notice else [],
    )

    # Preserve every identified position for reporting, but readiness must only
    # treat positions explicitly validated against an official source as facts.
    notice_positions = list(target_notice.positions or []) if target_notice else []
    real_positions = [p for p in notice_positions if "cargo geral" not in _norm(p.title)]
    parsed_meta = (target_notice.parsed_metadata if target_notice else None) or {}
    candidate_validated_positions = [
        p for p in real_positions
        if p.validation_status == InfoValidationStatusEnum.VALIDATED.value
    ]
    if target_position is not None:
        candidate_validated_positions = [
            p for p in candidate_validated_positions if p.id == target_position.id
        ]
    position_refs = parsed_meta.get("validated_position_evidence") or []
    verified_position_refs: List[Dict[str, Any]] = []
    for ref in position_refs:
        try:
            ref_position_id = uuid.UUID(str(ref.get("position_id")))
            ref_document_id = uuid.UUID(str(ref.get("document_id")))
            ref_page = int(ref.get("page"))
        except (TypeError, ValueError, AttributeError):
            continue
        position = next((p for p in candidate_validated_positions if p.id == ref_position_id), None)
        source_doc = official_doc_map.get(ref_document_id)
        page_text = document_pages.get(ref_document_id, {}).get(ref_page, "")
        excerpt = str(ref.get("excerpt") or "").strip()
        if (
            position is None or source_doc is None
            or not source_doc.sha256_hash
            or source_doc.sha256_hash != ref.get("document_sha256")
            or ref_page < 1 or ref_page > int(source_doc.total_pages or 0)
            or not page_text or not excerpt
            or _norm(excerpt) not in _norm(page_text)
            or not all(token in _norm(excerpt) for token in _norm(position.title).split())
            or _norm(position.title) != _norm(str(ref.get("title") or ""))
            or _norm(position.specialty or "") != _norm(str(ref.get("specialty") or ""))
        ):
            continue
        verified_position_refs.append({**ref, "position_id": str(position.id)})
    # Existing VALIDATED rows created by the canonical verified syllabus linker
    # remain supported; explicit references, when present, must pass this
    # stronger document/page/hash check before a cargo is considered validated.
    validated_position_ids = {ref["position_id"] for ref in verified_position_refs}
    validated_positions = [
        p for p in candidate_validated_positions
        if not position_refs or str(p.id) in validated_position_ids
    ]
    has_validated_positions = len(validated_positions) > 0

    validated_disciplines: List[Dict[str, Any]] = []
    unverified_disciplines: List[Dict[str, Any]] = []
    candidate_topic_count = 0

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
            scoped_topics = []
            for topic in d.topics or []:
                if (
                    not topic.title
                    or topic.title.startswith("Fundamentos de ")
                    or topic.scope_position_id not in (None, target_position.id)
                ):
                    continue
                candidate_topic_count += 1
                if topic.validation_status != InfoValidationStatusEnum.VALIDATED.value:
                    continue
                topic_document = topic.evidence_document_id or link.evidence_document_id
                topic_doc = official_doc_map.get(topic_document)
                if not topic_doc or not topic_doc.total_pages:
                    continue
                topic_metadata = topic_doc.metadata_payload or {}
                topic_source_position = topic_metadata.get("position_id")
                for page, page_text in document_pages.get(topic_document, {}).items():
                    if topic.evidence_page is not None and page != topic.evidence_page:
                        continue
                    if page > topic_doc.total_pages:
                        continue
                    excerpt = find_contextual_excerpt(
                        page_text, topic.title,
                        position_title=(None if link.scope_type == DisciplineScopeTypeEnum.COMMON_ALL.value
                                        and topic.scope_position_id is None else
                                        " ".join(filter(None, (target_position.title, target_position.specialty)))),
                    ) or topic.evidence_excerpt
                    if not excerpt:
                        continue
                    try:
                        topic_source = EvidenceSource(
                            document_id=topic_doc.id,
                            sha256=topic_doc.sha256_hash,
                            exam_id=exam_id,
                            notice_id=resolved_notice_id,
                            position_id=uuid.UUID(str(topic_source_position)) if topic_source_position else None,
                            official=(topic_metadata.get("is_shared_catalog") is True
                                      and topic_metadata.get("doc_category") in OFFICIAL_DOC_CATEGORIES),
                            verified=topic_doc.official_verification_status == "verified",
                            page_number=int(page),
                            total_pages=int(topic_doc.total_pages),
                            page_text=page_text,
                            excerpt=excerpt,
                            section=find_syllabus_section(
                                "\n".join(
                                    text for number, text in sorted(document_pages.get(topic_document, {}).items())
                                    if number <= int(page)
                                )[-12_000:],
                                topic.title,
                            ),
                            context_text=find_document_context(document_pages.get(topic_document, {}), int(page)),
                            common_to_all_positions=link.scope_type == DisciplineScopeTypeEnum.COMMON_ALL.value,
                            document_version=doc_version,
                        )
                        topic_candidate = EvidenceCandidate(
                            exam_id=exam_id,
                            notice_id=resolved_notice_id,
                            position_id=target_position.id,
                            position_title=target_position.title,
                            document_version=doc_version,
                            entity_type="topic",
                            entity_id=str(topic.id),
                            field_name="topic",
                            value=topic.title,
                            expected_document_id=topic_doc.id,
                            expected_document_sha256=topic_doc.sha256_hash,
                        )
                    except (ValueError, TypeError):
                        continue
                    if evaluate_evidence(topic_candidate, topic_source).decision != EvidenceDecision.SUPPORTED:
                        continue
                    scoped_topics.append({
                        "id": str(topic.id),
                        "title": topic.title,
                        "parent_topic_id": str(topic.parent_topic_id) if topic.parent_topic_id else None,
                        "validation_status": topic.validation_status,
                        "evidence_document_id": str(topic_document),
                        "evidence_document_sha256": topic_doc.sha256_hash,
                        "evidence_document_title": official_doc_map[topic_document].title,
                        "evidence_page": page,
                        "evidence_excerpt": excerpt,
                        "evidence_section": topic_source.section,
                    })
                    break

            # NC-04 & NC-05: Validação rigorosa — exige status VALIDATED no vínculo + documento oficial válido + evidência textual
            has_official_doc_ref = bool(
                link.evidence_document_id and link.evidence_document_id in official_doc_map
            )
            link_marked_valid = link.validation_status == InfoValidationStatusEnum.VALIDATED.value
            evidence_page = None
            ev_note = "Disciplina não localizada na página do documento oficial referenciado."
            evidence_doc = official_doc_map.get(link.evidence_document_id)
            verified_excerpt = None
            verified_section = None
            for page, page_text in document_pages.get(link.evidence_document_id, {}).items():
                if link.evidence_page is not None and page != link.evidence_page:
                    continue
                if not evidence_doc:
                    continue
                if not evidence_doc.total_pages or page > evidence_doc.total_pages:
                    ev_note = "A página da evidência não confere com a paginação registrada do documento."
                    continue
                source_metadata = evidence_doc.metadata_payload or {}
                source_position = source_metadata.get("position_id")
                excerpt = find_contextual_excerpt(
                    page_text, d.name,
                    position_title=(None if link.scope_type == DisciplineScopeTypeEnum.COMMON_ALL.value else
                                    " ".join(filter(None, (target_position.title, target_position.specialty)))),
                ) or link.evidence_excerpt
                if not excerpt:
                    ev_note = "Não foi localizado trecho contextualizado para a disciplina na página indicada."
                    continue
                try:
                    source = EvidenceSource(
                        document_id=evidence_doc.id,
                        sha256=evidence_doc.sha256_hash,
                        exam_id=exam_id,
                        notice_id=resolved_notice_id,
                        position_id=uuid.UUID(str(source_position)) if source_position else None,
                        official=(source_metadata.get("is_shared_catalog") is True
                                  and source_metadata.get("doc_category") in OFFICIAL_DOC_CATEGORIES),
                        verified=evidence_doc.official_verification_status == "verified",
                        page_number=int(page),
                        total_pages=int(evidence_doc.total_pages or 0),
                        page_text=page_text,
                        excerpt=excerpt,
                        section=find_syllabus_section(
                            "\n".join(
                                text for number, text in sorted(
                                    document_pages.get(link.evidence_document_id, {}).items()
                                ) if number <= int(page)
                            )[-12_000:],
                            d.name,
                        ),
                        context_text=find_document_context(
                            document_pages.get(link.evidence_document_id, {}), int(page),
                        ),
                        common_to_all_positions=link.scope_type == DisciplineScopeTypeEnum.COMMON_ALL.value,
                        document_version=doc_version,
                    )
                    candidate = EvidenceCandidate(
                        exam_id=exam_id,
                        notice_id=resolved_notice_id,
                        position_id=target_position.id,
                        position_title=target_position.title,
                        document_version=doc_version,
                        entity_type="discipline",
                        entity_id=str(d.id),
                        field_name="discipline_name",
                        value=d.name,
                        expected_document_id=link.evidence_document_id,
                        expected_document_sha256=evidence_doc.sha256_hash,
                    )
                except (ValueError, TypeError):
                    ev_note = "Metadados de origem, hash ou escopo inválidos; evidência mantida pendente."
                    continue
                assessment = evaluate_evidence(candidate, source)
                if assessment.decision == EvidenceDecision.SUPPORTED:
                    evidence_page, verified_excerpt, verified_section, ev_note = (
                        page, excerpt, source.section, assessment.rationale
                    )
                    break
                ev_note = assessment.rationale

            if link_marked_valid and has_official_doc_ref and evidence_page is not None:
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
                "evidence_document_sha256": evidence_doc.sha256_hash if ev_ok and evidence_doc else None,
                "evidence_page": evidence_page if ev_ok else link.evidence_page,
                "evidence_excerpt": verified_excerpt if ev_ok else None,
                "evidence_section": verified_section if ev_ok else None,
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
    verified_topics_count = sum(len(d["topics"]) for d in validated_disciplines)
    has_validated_syllabus = position_scoped and verified_topics_count > 0

    # Layer 4: classify only modalities explicitly located in verified pages.
    obj_ev = _find_assessment_rule_evidence(
        document_pages, official_doc_map, ("prova objetiva", "questões objetivas", "questões de múltipla escolha"),
    )
    disc_ev = _find_assessment_rule_evidence(
        document_pages, official_doc_map, ("prova discursiva", "prova escrita"),
    )
    if disc_ev is not None:
        disc_excerpt_norm = _norm(str(disc_ev.get("excerpt") or ""))
        # Se a única menção for 'prova escrita' definida como múltipla escolha/objetiva, não é prova discursiva.
        if "prova discursiva" not in disc_excerpt_norm and (
            "multipla escolha" in disc_excerpt_norm
            or "questoes objetivas" in disc_excerpt_norm
            or "prova objetiva" in disc_excerpt_norm
        ):
            disc_ev = None
    assessment_evidence = {
        "has_prova_objetiva": obj_ev,
        "has_prova_discursiva": disc_ev,
        "has_prova_didatica": _find_assessment_rule_evidence(
            document_pages, official_doc_map,
            ("prova didática", "prova de desempenho didático", "prova aula", "aula pública"),
        ),
        "has_prova_titulos": _find_assessment_rule_evidence(
            document_pages, official_doc_map, ("prova de títulos", "avaliação de títulos", "análise curricular"),
        ),
    }
    has_prova_objetiva = assessment_evidence["has_prova_objetiva"] is not None
    has_prova_didatica = assessment_evidence["has_prova_didatica"] is not None
    has_non_objective_modality = any(assessment_evidence[key] is not None for key in (
        "has_prova_discursiva", "has_prova_didatica", "has_prova_titulos",
    ))
    is_non_objective_selection = has_non_objective_modality and not has_prova_objetiva
    if is_non_objective_selection:
        essential_field_facts["quantidade_questoes"] = {
            "status": "NOT_APPLICABLE", "value": None, "evidence": [],
        }

    test_date_ref = parsed_meta.get("test_date_evidence_candidate") or {}
    test_date_raw = str(test_date_ref.get("value") or "").strip()
    verified_test_date_ref: Optional[Dict[str, Any]] = None
    try:
        date_doc_id = uuid.UUID(str(test_date_ref.get("document_id")))
        date_page = int(test_date_ref.get("page"))
        date_doc = official_doc_map.get(date_doc_id)
        date_excerpt = str(test_date_ref.get("excerpt") or "").strip()
        date_page_text = document_pages.get(date_doc_id, {}).get(date_page, "")
        datetime.strptime(test_date_raw, "%d/%m/%Y")
        if (
            date_doc is not None and date_doc.sha256_hash
            and date_doc.sha256_hash == test_date_ref.get("document_sha256")
            and 1 <= date_page <= int(date_doc.total_pages or 0)
            and date_excerpt and _norm(date_excerpt) in _norm(date_page_text)
            and _norm(test_date_raw) in _norm(date_excerpt)
            and re.search(r"(?i)(aplica[çc][ãa]o da[s]? prova[s]?|data da prova)", date_excerpt)
        ):
            verified_test_date_ref = {
                **test_date_ref, "document_id": str(date_doc_id), "page": date_page,
                "value": test_date_raw,
            }
    except (TypeError, ValueError):
        verified_test_date_ref = None
    has_validated_test_date = verified_test_date_ref is not None

    board_ref = parsed_meta.get("exam_board_evidence_candidate") or {}
    verified_board_ref: Optional[Dict[str, Any]] = None
    try:
        board_doc_id = uuid.UUID(str(board_ref.get("document_id")))
        board_page = int(board_ref.get("page"))
        board_doc = official_doc_map.get(board_doc_id)
        board_excerpt = str(board_ref.get("excerpt") or "").strip()
        board_page_text = document_pages.get(board_doc_id, {}).get(board_page, "")
        board_value = str(board_ref.get("value") or "").strip()
        board_markers = (
            "banca organizadora", "banca examinadora", "organizadora do concurso",
            "organizadora do certame", "responsavel pela organizacao", "responsavel pela execucao",
        )
        if (
            board_doc is not None and board_doc.sha256_hash
            and board_doc.sha256_hash == board_ref.get("document_sha256")
            and 1 <= board_page <= int(board_doc.total_pages or 0)
            and board_excerpt and _norm(board_excerpt) in _norm(board_page_text)
            and board_value and _norm(board_value) in _norm(board_excerpt)
            and any(marker in _norm(board_excerpt) for marker in board_markers)
            and exam_obj.board is not None
            and _norm(board_value) == _norm(exam_obj.board.name)
        ):
            verified_board_ref = {
                **board_ref, "document_id": str(board_doc_id), "page": board_page,
                "value": board_value,
            }
    except (TypeError, ValueError):
        verified_board_ref = None
    verified_board_name = verified_board_ref["value"] if verified_board_ref else None

    exam_rules = {
        "has_prova_objetiva": has_prova_objetiva,
        "has_prova_discursiva": assessment_evidence["has_prova_discursiva"] is not None,
        "has_prova_didatica": has_prova_didatica,
        "has_prova_titulos": assessment_evidence["has_prova_titulos"] is not None,
        "test_date": test_date_raw if has_validated_test_date else None,
        "board_name": verified_board_name,
        "assessment_evidence": assessment_evidence,
    }
    has_validated_exam_rules = any(
        [
            value is not None for value in assessment_evidence.values()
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
                WHERE exam_id = :eid AND notice_id IS NOT DISTINCT FROM :nid
                  AND (position_id IS NULL OR position_id = :pid)
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id, "pid": position_id, "nid": resolved_notice_id},
        )
    ).mappings().all()

    open_deps = [d for d in deps_rows if d["resolution_status"] not in ("RESOLVED_AUTO", "RESOLVED_USER")]
    open_critical_deps = sum(1 for d in open_deps if d["criticality"] == "CRITICAL")
    awaiting_pub = any(d["resolution_status"] == "AWAITING_PUBLICATION" for d in open_deps)

    await _record_conflicting_test_dates(
        db, exam_id=exam_id, notice_id=resolved_notice_id, position_id=position_id,
        document_pages=document_pages, official_doc_map=official_doc_map,
    )

    conflicts_rows = (
        await db.execute(
            text(
                """
                SELECT id, field_name, status FROM exam_conflicts
                WHERE exam_id = :eid AND status = 'OPEN'
                  AND notice_id IS NOT DISTINCT FROM :nid
                  AND (position_id IS NULL OR position_id = :pid)
                """
            ),
            {"eid": exam_id, "pid": position_id, "nid": resolved_notice_id},
        )
    ).mappings().all()
    has_open_conflicts = len(conflicts_rows) > 0
    syllabus_complete = (
        has_validated_syllabus
        and all(d["topics"] for d in validated_disciplines)
        and not unverified_disciplines
        and not has_open_conflicts
        and open_critical_deps == 0
        and any(
            str(position_id) in (doc.metadata_payload or {}).get("complete_syllabus_positions", [])
            for doc in official_docs
        )
    )

    if has_open_conflicts:
        state = SSOTStateEnum.CONFLICTING.value
    elif not position_scoped:
        state = SSOTStateEnum.PARTIALLY_VALIDATED.value if has_validated_positions else SSOTStateEnum.PENDING.value
    elif has_validated_positions and has_validated_syllabus:
        state = SSOTStateEnum.VALIDATED.value if syllabus_complete else SSOTStateEnum.PARTIALLY_VALIDATED.value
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
        syllabus_complete=syllabus_complete,
        syllabus_awaiting_publication=awaiting_pub,
        has_validated_exam_board=verified_board_name is not None,
        essential_field_facts=essential_field_facts,
        assessment_modalities=assessment_evidence,
    )
    for field_entry in readiness_matrix.get("summary", {}).get("essential_information", {}).get("fields", []):
        field_fact = essential_field_facts.get(field_entry.get("field"))
        if field_fact:
            field_entry["value"] = field_fact.get("value")
            field_entry["evidence"] = field_fact.get("evidence", [])

    known_candidate_facts = len(validated_disciplines) + len(unverified_disciplines) + candidate_topic_count
    validated_candidate_facts = len(validated_disciplines) + verified_topics_count
    # Coverage is limited to structured candidate facts found in this run. It
    # is not a measure of the whole notice or a statistical confidence score.
    evidence_score = round((validated_candidate_facts / known_candidate_facts) * 100.0, 1) if known_candidate_facts else 0.0

    official_facts = {
        "exam_id": str(exam_obj.id),
        "notice_id": str(resolved_notice_id) if resolved_notice_id else None,
        "document_version": doc_version,
        "title": exam_obj.title,
        "organization": exam_obj.organization,
        "board_name": verified_board_name,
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
        "validated_positions_count": len(validated_positions),
        "pending_positions_count": len(real_positions) - len(validated_positions),
        "validated_positions": [
            {"id": str(position.id), "title": position.title, "specialty": position.specialty}
            for position in validated_positions
        ],
        "validated_disciplines_count": len(validated_disciplines),
        "validated_topics_count": verified_topics_count,
        "test_date_evidence": verified_test_date_ref,
        "exam_board_evidence": verified_board_ref,
        "assessment_evidence": assessment_evidence,
        "essential_information": essential_field_facts,
        "syllabus_status": readiness_matrix["summary"]["syllabus_status"],
        "validated_disciplines": [
            {
                "id": d["id"],
                "name": d["name"],
                "scope_type": d["scope_type"],
                "weight": d["weight"],
                "topics": d["topics"],
                "evidence_document_id": d["evidence_document_id"],
                "evidence_document_sha256": d.get("evidence_document_sha256"),
                "evidence_page": d["evidence_page"],
                "evidence_excerpt": d.get("evidence_excerpt"),
            }
            for d in validated_disciplines
        ],
        "unverified_disciplines_count": len(unverified_disciplines),
        "official_documents_count": len(official_docs),
        "official_pages_processed": processed_pages,
        "official_pages_total": total_pages,
    }

    validation_report = {
        "trigger": trigger,
        "evidence_scope_version": 2,
        "scope": "position" if position_scoped else "exam_general",
        "document_version": doc_version,
        "layer_1_extraction_ok": extraction_ok,
        "layer_2_structured_positions": len(real_positions),
        "layer_2_validated_positions": [
            {"id": str(position.id), "title": position.title, "specialty": position.specialty}
            for position in validated_positions
        ],
        "layer_2_pending_positions_count": len(real_positions) - len(validated_positions),
        "layer_3_validated_disciplines": validated_disciplines,
        "layer_3_rejected_or_unverified_disciplines": unverified_disciplines,
        "evidence_coverage": {
            "validated_candidate_facts": validated_candidate_facts,
            "known_candidate_facts": known_candidate_facts,
            "percent": evidence_score,
            "universe": "fatos candidatos estruturados nesta execução; não mede completude integral do edital nem probabilidade de acerto",
            "unprocessed_pages": max(0, total_pages - processed_pages),
        },
        "layer_4_is_non_objective_selection": is_non_objective_selection,
        "layer_5_deterministic_checks_passed": not has_open_conflicts,
        "layer_6_open_conflicts_count": len(conflicts_rows),
        "layer_7_open_critical_dependencies": open_critical_deps,
        "validated_at": datetime.now(timezone.utc).isoformat(),
    }

    content_fingerprint = _semantic_snapshot_fingerprint(
        state=state,
        has_validated_positions=has_validated_positions,
        has_validated_syllabus=has_validated_syllabus,
        has_validated_exam_rules=has_validated_exam_rules,
        has_validated_test_date=has_validated_test_date,
        is_non_objective_selection=is_non_objective_selection,
        evidence_coverage_score=evidence_score,
        document_version=doc_version,
        readiness_matrix=readiness_matrix,
        official_facts=official_facts,
        exam_rules=exam_rules,
        official_corpus=corpus_raw,
    )

    latest_snapshot = (
        await db.execute(
            text("""
                SELECT id, ssot_version, state, has_validated_positions,
                       has_validated_syllabus, has_validated_exam_rules,
                       has_validated_test_date, is_non_objective_selection,
                       evidence_coverage_score, document_version,
                       readiness_matrix_json, official_facts_json, exam_rules_json,
                       content_fingerprint
                FROM exam_ssot_snapshots
                WHERE exam_id = :eid
                  AND position_id IS NOT DISTINCT FROM :pid
                  AND notice_id IS NOT DISTINCT FROM :nid
                ORDER BY ssot_version DESC
                LIMIT 1
            """),
            {"eid": exam_id, "pid": position_id, "nid": resolved_notice_id},
        )
    ).mappings().first()
    if latest_snapshot is not None:
        previous_fingerprint = latest_snapshot["content_fingerprint"]
        if previous_fingerprint is None:
            # Snapshots created before revision 014 have no fingerprint. Compare
            # their persisted canonical facts, then require the provenance hashes
            # to match before reusing a previously validated syllabus snapshot.
            previous_fingerprint = _semantic_snapshot_fingerprint(
                state=latest_snapshot["state"],
                has_validated_positions=latest_snapshot["has_validated_positions"],
                has_validated_syllabus=latest_snapshot["has_validated_syllabus"],
                has_validated_exam_rules=latest_snapshot["has_validated_exam_rules"],
                has_validated_test_date=latest_snapshot["has_validated_test_date"],
                is_non_objective_selection=latest_snapshot["is_non_objective_selection"],
                evidence_coverage_score=float(latest_snapshot["evidence_coverage_score"]),
                document_version=latest_snapshot["document_version"],
                readiness_matrix=latest_snapshot["readiness_matrix_json"],
                official_facts=latest_snapshot["official_facts_json"],
                exam_rules=latest_snapshot["exam_rules_json"],
            )
            if previous_fingerprint == _semantic_snapshot_fingerprint(
                state=state,
                has_validated_positions=has_validated_positions,
                has_validated_syllabus=has_validated_syllabus,
                has_validated_exam_rules=has_validated_exam_rules,
                has_validated_test_date=has_validated_test_date,
                is_non_objective_selection=is_non_objective_selection,
                evidence_coverage_score=evidence_score,
                document_version=doc_version,
                readiness_matrix=readiness_matrix,
                official_facts=official_facts,
                exam_rules=exam_rules,
            ):
                legacy_sources_verified = True
                if latest_snapshot["has_validated_syllabus"]:
                    evidence_ids = {
                        str(item["evidence_document_id"])
                        for discipline in validated_disciplines
                        for item in [discipline, *discipline["topics"]]
                        if item.get("evidence_document_id")
                    }
                    current_hashes = {
                        str(official_doc_map[uuid.UUID(doc_id)].sha256_hash)
                        for doc_id in evidence_ids
                        if uuid.UUID(doc_id) in official_doc_map
                    }
                    old_hashes = set((await db.execute(text("""
                        SELECT DISTINCT document_sha256 FROM exam_provenance_records
                        WHERE exam_id = :eid
                          AND position_id IS NOT DISTINCT FROM :pid
                          AND notice_id IS NOT DISTINCT FROM :nid
                          AND ssot_version = :version
                          AND document_sha256 IS NOT NULL
                    """), {
                        "eid": exam_id, "pid": position_id, "nid": resolved_notice_id,
                        "version": latest_snapshot["ssot_version"],
                    })).scalars().all())
                    legacy_sources_verified = bool(old_hashes) and old_hashes == current_hashes
                if legacy_sources_verified:
                    return await get_latest_ssot_snapshot(
                        db, exam_id, position_id=position_id,
                        notice_id=resolved_notice_id, auto_compute=False,
                    )
        elif previous_fingerprint == content_fingerprint:
            return await get_latest_ssot_snapshot(
                db, exam_id, position_id=position_id,
                notice_id=resolved_notice_id, auto_compute=False,
            )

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
    for field_fact in essential_field_facts.values():
        for evidence in field_fact.get("evidence", []):
            evidence["ssot_version"] = next_ver

    snap_id = uuid.uuid4()
    await db.execute(
        text(
            """
            INSERT INTO exam_ssot_snapshots (
                id, exam_id, position_id, notice_id, document_version, ssot_version, content_fingerprint, state,
                has_validated_positions, has_validated_syllabus, has_validated_exam_rules,
                has_validated_test_date, is_non_objective_selection, evidence_coverage_score,
                readiness_matrix_json, official_facts_json, exam_rules_json, validation_report_json
            ) VALUES (
                :id, :eid, :pid, :nid, :dver, :ver, :fingerprint, :state,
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
            "fingerprint": content_fingerprint,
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
                    id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                    document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
                ) VALUES (
                    :id, :eid, :nid, :pid, 'discipline', :ent_id, 'name', :val,
                    :doc_id, :sha, :pg, :exc, 'ssot_8layer_validation', 'VALIDATED', :ver
                )
                """
            ),
            {
                "id": uuid.uuid4(),
                "eid": exam_id,
                "nid": resolved_notice_id,
                "pid": position_id,
                "ent_id": vd["id"],
                "val": vd["name"],
                "doc_id": ev_doc.id if ev_doc else None,
                "sha": ev_doc.sha256_hash if ev_doc else None,
                "pg": vd.get("evidence_page"),
                "exc": vd.get("evidence_excerpt") or vd["evidence_note"],
                "ver": next_ver,
            },
        )
        for topic in vd.get("topics", []):
            topic_doc = official_doc_map.get(uuid.UUID(topic["evidence_document_id"])) if topic.get("evidence_document_id") else None
            if not topic_doc:
                continue
            await db.execute(
                text(
                    """
                    INSERT INTO exam_provenance_records (
                        id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                        document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
                    ) VALUES (
                        :id, :eid, :nid, :pid, 'topic', :ent_id, 'title', :val,
                        :doc_id, :sha, :pg, :exc, 'ssot_8layer_validation', 'VALIDATED', :ver
                    )
                    """
                ),
                {
                    "id": uuid.uuid4(),
                    "eid": exam_id,
                    "nid": resolved_notice_id,
                    "pid": position_id,
                    "ent_id": topic["id"],
                    "val": topic["title"],
                    "doc_id": topic_doc.id,
                    "sha": topic_doc.sha256_hash,
                    "pg": topic.get("evidence_page"),
                    "exc": topic.get("evidence_excerpt"),
                    "ver": next_ver,
                },
            )

    if verified_position_refs:
        position_map = {str(position.id): position for position in validated_positions}
        for ref in verified_position_refs:
            position = position_map.get(ref["position_id"])
            if position is None:
                continue
            doc = official_doc_map[uuid.UUID(str(ref["document_id"]))]
            await db.execute(text("""
                INSERT INTO exam_provenance_records (
                    id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                    document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
                ) VALUES (
                    :id, :eid, :nid, :pid, 'position', :ent_id, 'title', :val,
                    :doc_id, :sha, :pg, :exc, :method, 'VALIDATED', :ver
                )
            """), {
                "id": uuid.uuid4(), "eid": exam_id, "nid": resolved_notice_id,
                "pid": position.id, "ent_id": str(position.id), "val": position.title,
                "doc_id": doc.id, "sha": doc.sha256_hash, "pg": int(ref["page"]),
                "exc": ref["excerpt"], "method": ref.get("method") or "verified_position_evidence",
                "ver": next_ver,
            })

    if verified_test_date_ref:
        date_doc = official_doc_map[uuid.UUID(verified_test_date_ref["document_id"])]
        await db.execute(text("""
            INSERT INTO exam_provenance_records (
                id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
            ) VALUES (
                :id, :eid, :nid, NULL, 'exam_rule', NULL, 'test_date', :val,
                :doc_id, :sha, :pg, :exc, :method, 'VALIDATED', :ver
            )
        """), {
            "id": uuid.uuid4(), "eid": exam_id, "nid": resolved_notice_id,
            "val": verified_test_date_ref["value"], "doc_id": date_doc.id,
            "sha": date_doc.sha256_hash, "pg": verified_test_date_ref["page"],
            "exc": verified_test_date_ref["excerpt"],
            "method": verified_test_date_ref.get("method") or "verified_date_evidence",
            "ver": next_ver,
        })

    if verified_board_ref:
        board_doc = official_doc_map[uuid.UUID(verified_board_ref["document_id"])]
        await db.execute(text("""
            INSERT INTO exam_provenance_records (
                id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
            ) VALUES (
                :id, :eid, :nid, :pid, 'exam_rule', NULL, 'exam_board', :val,
                :doc_id, :sha, :pg, :exc, :method, 'VALIDATED', :ver
            )
        """), {
            "id": uuid.uuid4(), "eid": exam_id, "nid": resolved_notice_id,
            "pid": position_id, "val": verified_board_ref["value"],
            "doc_id": board_doc.id, "sha": board_doc.sha256_hash,
            "pg": verified_board_ref["page"], "exc": verified_board_ref["excerpt"],
            "method": verified_board_ref.get("method") or "verified_board_evidence",
            "ver": next_ver,
        })

    for field_name, reference in assessment_evidence.items():
        if reference is None:
            continue
        rule_doc = official_doc_map[uuid.UUID(reference["document_id"])]
        await db.execute(text("""
            INSERT INTO exam_provenance_records (
                id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                document_id, document_sha256, page_number, excerpt, extraction_method, validation_status, ssot_version
            ) VALUES (
                :id, :eid, :nid, :pid, 'exam_rule', NULL, :field, 'true',
                :doc_id, :sha, :pg, :exc, :method, 'VALIDATED', :ver
            )
        """), {
            "id": uuid.uuid4(), "eid": exam_id, "nid": resolved_notice_id,
            "pid": position_id, "field": field_name, "doc_id": rule_doc.id,
            "sha": rule_doc.sha256_hash, "pg": reference["page"],
            "exc": reference["excerpt"], "method": reference["method"], "ver": next_ver,
        })

    for field_name, field_fact in essential_field_facts.items():
        for evidence in field_fact.get("evidence", []):
            doc = official_doc_map.get(evidence["document_id"] if isinstance(evidence.get("document_id"), uuid.UUID) else uuid.UUID(str(evidence["document_id"]))) if evidence.get("document_id") else None
            if doc is None:
                continue
            await db.execute(text("""
                INSERT INTO exam_provenance_records (
                    id, exam_id, notice_id, position_id, entity_type, entity_id, field_name, field_value,
                    document_id, document_sha256, source_url, page_number, excerpt, extraction_method, validation_status, ssot_version
                ) VALUES (
                    :id, :eid, :nid, :pid, 'essential_information', NULL, :field, :value,
                    :doc_id, :sha, :url, :page, :excerpt, 'labelled_page_local_extraction', :status, :ver
                )
            """), {
                "id": uuid.uuid4(), "eid": exam_id, "nid": resolved_notice_id,
                "pid": evidence.get("position_id"), "field": field_name,
                "value": evidence["original_value"], "doc_id": doc.id,
                "sha": doc.sha256_hash, "url": evidence.get("source_url"), "page": evidence["page"],
                "excerpt": evidence["excerpt"],
                "status": {
                    "SUPPORTED": "VALIDATED", "PARTIALLY_SUPPORTED": "INCONCLUSIVE",
                    "CONTRADICTED": "CONFLICTING", "AMBIGUOUS_SCOPE": "PENDING",
                    "INSUFFICIENT_EVIDENCE": "PENDING", "NOT_FOUND": "PENDING",
                }.get(evidence["validation_status"], "PENDING"),
                "ver": next_ver,
            })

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

    if not row or (row["validation_report_json"] or {}).get("evidence_scope_version") != 2:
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
                WHERE exam_id = :eid AND notice_id IS NOT DISTINCT FROM :nid
                  AND (position_id IS NULL OR position_id = :pid)
                  AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id, "pid": position_id, "nid": row["notice_id"]},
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
    if user_id is not None:
        ue_row = (
            await db.execute(
                select(UserExam.position_id).where(
                    UserExam.user_id == user_id,
                    UserExam.exam_id == exam_id,
                )
            )
        ).first()
        selected_position = ue_row[0] if ue_row else None
        if position_id is not None and position_id != selected_position:
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "POSITION_SELECTION_REQUIRED",
                    "message": "Selecione este cargo no seu concurso antes de acessar o conteúdo oficial.",
                },
            )
        resolved_pos_id = selected_position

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

    # Valida se o cargo ainda pertence à versão vigente do edital (retificação / invalidação)
    if notice_id is None:
        from app.api.v1.endpoints.context import resolve_valid_position_for_notice
        latest_notice_row = (
            await db.scalars(
                select(ExamNotice)
                .where(ExamNotice.exam_id == exam_id)
                .order_by(ExamNotice.version_sequence.desc())
                .limit(1)
            )
        ).first()
        raw_pos = await db.get(ExamPosition, resolved_pos_id)
        if raw_pos is not None and latest_notice_row is not None:
            if raw_pos.notice_id != latest_notice_row.id:
                # Verifica se pertencia a uma versão anterior deste mesmo concurso (invalidado por retificação)
                prev_notice = await db.get(ExamNotice, raw_pos.notice_id)
                if prev_notice is not None and prev_notice.exam_id == exam_id:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail={
                            "code": "POSITION_INVALIDATED",
                            "mode": "position_invalidated",
                            "availability_state": "awaiting_evidence",
                            "module": module_key,
                            "exam_id": str(exam_id),
                            "position_id": str(resolved_pos_id),
                            "notice_id": str(latest_notice_row.id),
                            "friendly_title": "Cargo atualizado ou invalidado por retificação",
                            "message": "O cargo selecionado anteriormente pertence a uma versão anterior do edital e foi invalidado pela retificação vigente. Selecione seu cargo novamente para continuar.",
                            "action_label": "Selecionar cargo atualizado",
                            "action_url": "/concursos/disponiveis",
                        },
                    )
            elif resolve_valid_position_for_notice(raw_pos, latest_notice_row) is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail={
                        "code": "POSITION_INVALIDATED",
                        "mode": "position_invalidated",
                        "availability_state": "awaiting_evidence",
                        "module": module_key,
                        "exam_id": str(exam_id),
                        "position_id": str(resolved_pos_id),
                        "notice_id": str(latest_notice_row.id),
                        "friendly_title": "Cargo não elegível na versão vigente",
                        "message": "O cargo selecionado não está mais elegível nesta versão do edital. Selecione outro cargo para continuar.",
                        "action_label": "Selecionar cargo atualizado",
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

    matrix = ssot.get("readiness_matrix")
    mod_rule = matrix.get(module_key) if isinstance(matrix, dict) else None
    if not isinstance(mod_rule, dict) or mod_rule.get("allowed") is not True:
        reason = mod_rule.get("reason") if isinstance(mod_rule, dict) else None
        reason_code = (mod_rule.get("reason_code") if isinstance(mod_rule, dict) else None) or "SYLLABUS_PENDING_VALIDATION"
        mode = mod_rule.get("mode") if isinstance(mod_rule, dict) else "blocked"
        availability_state = (mod_rule.get("availability_state") if isinstance(mod_rule, dict) else None) or (
            "not_applicable" if mode == "not_applicable" else "awaiting_evidence"
        )
        action = mod_rule.get("action") if isinstance(mod_rule, dict) else None
        default_title = (
            "Recurso não aplicável a este certame"
            if availability_state == "not_applicable"
            else "Conflito documental em revisão"
            if reason_code == "OPEN_DOCUMENT_CONFLICT"
            else ssot.get("friendly_title", "Conteúdo programático pendente")
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": reason_code,
                "mode": mode,
                "availability_state": availability_state,
                "module": module_key,
                "exam_id": str(exam_id),
                "position_id": str(resolved_pos_id),
                "notice_id": ssot.get("notice_id"),
                "snapshot_id": ssot.get("snapshot_id"),
                "state": ssot.get("state"),
                "friendly_title": default_title,
                "message": reason or ssot.get("friendly_message") or "Conteúdo programático pendente de validação.",
                "open_dependencies": ssot.get("open_dependencies", []),
                "action_label": (action or {}).get("label") or "Enviar Documento do Edital",
                "action_url": (action or {}).get("url") or "/concursos/disponiveis",
            },
        )
    return ssot


async def get_enrolled_snapshot(
    db: AsyncSession, user_id: uuid.UUID, exam_id: Optional[uuid.UUID] = None,
) -> Optional[Dict[str, Any]]:
    from app.api.v1.endpoints.context import (
        resolve_user_exam_context,
        resolve_valid_position_for_notice,
    )

    enrollment = await resolve_user_exam_context(db, user_id, exam_id=exam_id)
    if enrollment is None or enrollment.position_id is None:
        return None
    latest_notice = (
        await db.scalars(
            select(ExamNotice)
            .where(ExamNotice.exam_id == enrollment.exam_id)
            .order_by(ExamNotice.version_sequence.desc())
            .limit(1)
        )
    ).first()
    raw_position = await db.get(ExamPosition, enrollment.position_id)
    valid_position = resolve_valid_position_for_notice(raw_position, latest_notice)
    if valid_position is None or latest_notice is None:
        return None
    return await get_latest_ssot_snapshot(
        db,
        enrollment.exam_id,
        position_id=valid_position.id,
        notice_id=latest_notice.id,
    )


def require_ssot_topic(
    snapshot: Dict[str, Any], title: str, discipline_id: Optional[uuid.UUID]
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    matches = [
        (discipline, topic)
        for discipline in snapshot["official_facts"]["validated_disciplines"]
        if discipline_id is None or discipline["id"] == str(discipline_id)
        for topic in discipline["topics"]
        if topic.get("validation_status") == "VALIDATED" and _norm(topic["title"]) == _norm(title)
    ]
    if len(matches) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "SYLLABUS_PENDING_VALIDATION",
                "message": "Selecione um tópico validado para este cargo e edital.",
            },
        )
    return matches[0]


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
            text("SELECT id, exam_id, notice_id, position_id, field_name FROM exam_conflicts WHERE id = :cid"),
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
        db, row["exam_id"], position_id=row["position_id"], notice_id=row["notice_id"],
        trigger="admin_conflict_resolution",
    )
    return {
        "status": "resolved",
        "conflict_id": str(conflict_id),
        "ssot_version": ssot["ssot_version"],
        "state": ssot["state"],
    }
