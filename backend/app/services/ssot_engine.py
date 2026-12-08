"""
Olivio AI — Autonomous Exam Intelligence Engine
Single Source of Truth (SSOT), 8-Layer Documentary Validation & Fail-Closed Functional Authorization Layer.

Princípios arquiteturais obrigatórios:
1. Evidence First — Toda informação oficial exige evidência documental verificável.
2. Zero Fabrication — Jamais inventar disciplinas, tópicos, datas, pesos ou regras.
3. Fail Closed — Módulos dependentes ficam bloqueados até a validação documental mínima.
4. Single Source of Truth (SSOT) — Todos os módulos consomem uma única versão consolidada.
5. Separation of Knowledge — Oficial vs. Histórico da Banca vs. Material Didático/IA.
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

from app.models.document import Document, DocumentChunk
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.catalog import Notification, UserExam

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


# Disciplinas genéricas que jamais podem ser aceitas sem evidência textual literal no edital/anexo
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

# Mensagens amigáveis ao estudante (sem jargões técnicos como RAG/SSOT/JSON/hash)
FRIENDLY_STATE_LABELS: Dict[str, Dict[str, str]] = {
    SSOTStateEnum.VALIDATED.value: {
        "title": "Seu plano de estudos está pronto",
        "message": "As informações oficiais necessárias para sua preparação foram encontradas e conferidas.",
    },
    SSOTStateEnum.PARTIALLY_VALIDATED.value: {
        "title": "Edital parcialmente validado",
        "message": "Já identificamos parte das informações oficiais. Algumas ferramentas avançadas aguardam dados complementares.",
    },
    SSOTStateEnum.AWAITING_COMPLEMENTATION.value: {
        "title": "Precisamos da sua ajuda",
        "message": (
            "O conteúdo programático oficial deste concurso/cargo não consta no documento enviado "
            "e ainda não pôde ser localizado automaticamente nas fontes oficiais consultadas. "
            "Envie o programa da prova ou informe o endereço oficial onde ele está disponível."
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
    SSOTStateEnum.AWAITING_HUMAN_REVIEW.value: {
        "title": "Em revisão de qualidade",
        "message": "Algumas informações precisam de conferência antes de liberar o plano completo.",
    },
}


def _norm(s: str) -> str:
    if not s:
        return ""
    nfkd = unicodedata.normalize("NFKD", str(s))
    clean = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", clean.lower()).strip()


async def ensure_ssot_schema(db: AsyncSession) -> None:
    """Cria as tabelas da Fonte Única da Verdade (SSOT) de forma idempotente."""
    stmts = [
        """
        CREATE TABLE IF NOT EXISTS exam_ssot_snapshots (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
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
        "CREATE INDEX IF NOT EXISTS ix_ssot_exam_pos ON exam_ssot_snapshots(exam_id, position_id)",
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
        "CREATE INDEX IF NOT EXISTS ix_dep_exam ON exam_document_dependencies(exam_id, resolution_status)",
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
            extraction_method VARCHAR(60) NOT NULL DEFAULT 'ai_plus_evidence_check',
            model_used VARCHAR(80) NULL,
            validation_status VARCHAR(40) NOT NULL DEFAULT 'VALIDATED',
            ssot_version INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        "CREATE INDEX IF NOT EXISTS ix_prov_exam ON exam_provenance_records(exam_id, entity_type)",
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
        "CREATE INDEX IF NOT EXISTS ix_research_exam ON exam_research_runs(exam_id, created_at DESC)",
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


def build_readiness_matrix(
    *,
    has_validated_positions: bool,
    has_validated_syllabus: bool,
    has_validated_exam_rules: bool,
    has_validated_test_date: bool,
    is_non_objective_selection: bool,
    has_open_conflicts: bool,
    open_critical_deps: int,
) -> Dict[str, Dict[str, Any]]:
    """
    Camada 7 — Matriz determinística de prontidão por módulo.
    Nunca usa um percentual genérico para liberar ferramentas dependentes de conteúdo oficial.
    """
    syllabus_ready = has_validated_syllabus and not has_open_conflicts

    def _entry(allowed: bool, mode: str, reason: Optional[str] = None) -> Dict[str, Any]:
        return {"allowed": allowed, "mode": mode, "reason": reason}

    missing_syl_reason = (
        "Conteúdo programático oficial ainda não localizado ou validado para este concurso/cargo. "
        "Envie o documento complementar em 'Documentos do meu concurso' ou aguarde a investigação automática."
    )
    conflict_reason = "Há conflito documental pendente de revisão entre publicações oficiais deste concurso."
    block_reason = conflict_reason if has_open_conflicts else missing_syl_reason

    return {
        "painel_geral": _entry(True, "confirmed_only"),
        "concursos_disponiveis": _entry(True, "catalog_status"),
        "documentos_concurso": _entry(True, "always_available"),
        "meus_materiais": _entry(True, "private_study_only"),
        "tutor_virtual": _entry(
            True,
            "official_ssot" if syllabus_ready else "restricted_no_fabrication",
            None if syllabus_ready else "Modo restrito: o Tutor informará explicitamente a ausência do conteúdo programático oficial.",
        ),
        "edital_verticalizado": _entry(syllabus_ready, "official" if syllabus_ready else "blocked", None if syllabus_ready else block_reason),
        "cronograma": _entry(
            syllabus_ready,
            ("official_with_date" if has_validated_test_date else "official_without_date") if syllabus_ready else "blocked",
            None if syllabus_ready else block_reason,
        ),
        "questoes_contextuais": _entry(
            syllabus_ready,
            ("official_format" if has_validated_exam_rules else "official_topics_generic_format") if syllabus_ready else "blocked",
            None if syllabus_ready else block_reason,
        ),
        "simulados_edital": _entry(
            syllabus_ready and not is_non_objective_selection,
            ("faithful_exam" if has_validated_exam_rules else "training_only") if (syllabus_ready and not is_non_objective_selection) else "blocked",
            (
                "Este certame não prevê prova objetiva convencional (seleção docente/didática/títulos)."
                if is_non_objective_selection and not has_validated_exam_rules
                else (None if syllabus_ready else block_reason)
            ),
        ),
        "flashcards_edital": _entry(syllabus_ready, "official" if syllabus_ready else "blocked_free_only", None if syllabus_ready else block_reason),
        "resumos_edital": _entry(syllabus_ready, "official" if syllabus_ready else "blocked", None if syllabus_ready else block_reason),
        "mapas_mentais": _entry(syllabus_ready, "official" if syllabus_ready else "blocked", None if syllabus_ready else block_reason),
        "audio_resumos": _entry(syllabus_ready, "official" if syllabus_ready else "blocked", None if syllabus_ready else block_reason),
        "redacao_discursiva": _entry(
            True,
            "official_criteria" if has_validated_exam_rules else "pedagogical_general",
            None if has_validated_exam_rules else "Critérios oficiais da banca ainda não validados; correção em modo pedagógico geral.",
        ),
        "vade_mecum": _entry(True, "official_plus_recommended" if syllabus_ready else "recommended_only"),
        "raio_x_banca": _entry(True, "evidence_based_only"),
        "caderno_erros": _entry(True, "history_preserved"),
        "meu_desempenho": _entry(True, "history_preserved"),
        "summary": {
            "has_validated_positions": has_validated_positions,
            "has_validated_syllabus": has_validated_syllabus,
            "has_validated_exam_rules": has_validated_exam_rules,
            "has_validated_test_date": has_validated_test_date,
            "is_non_objective_selection": is_non_objective_selection,
            "open_critical_dependencies": open_critical_deps,
            "has_open_conflicts": has_open_conflicts,
        },
    }


async def _collect_official_corpus_text(db: AsyncSession, exam_id: uuid.UUID) -> Tuple[str, List[Document]]:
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
        if cat in ("EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"):
            official_docs.append(d)

    if not official_docs:
        return "", []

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
    return corpus, official_docs


def _verify_discipline_has_evidence(disc_name: str, corpus_norm: str) -> Tuple[bool, str]:
    """
    Camada 3 — Validação de Evidência Documental.
    Garante que disciplinas (especialmente da blacklist genérica) tenham lastro textual real no corpus oficial.
    """
    d_norm = _norm(disc_name)
    if not d_norm:
        return False, "Nome de disciplina vazio."
    if not corpus_norm:
        # Sem corpus textual indexado para conferir -> não pode ser promovido como evidenciado automaticamente
        return False, "Nenhum texto oficial indexado para confirmar a evidência desta disciplina."

    if d_norm in corpus_norm:
        return True, "Evidência literal localizada no texto oficial."

    # Verifica tokens significativos (>=4 letras)
    tokens = [t for t in d_norm.split() if len(t) >= 4 and t not in ("para", "com", "dos", "das", "geral", "basico", "basicos", "especificos")]
    if d_norm in GENERIC_BLACKLIST_DISCIPLINES:
        # Para disciplinas da blacklist genérica, exige correspondência forte
        if tokens and all(t in corpus_norm for t in tokens):
            return True, "Todos os termos essenciais da disciplina constam no texto oficial."
        return False, f"Disciplina genérica '{disc_name}' sem evidência textual no edital/anexos oficiais."

    if tokens:
        matched = sum(1 for t in tokens if t in corpus_norm)
        if matched / len(tokens) >= 0.6:
            return True, f"Evidência parcial forte ({matched}/{len(tokens)} termos) no documento oficial."
    return False, f"Disciplina '{disc_name}' sem evidência textual verificável nos documentos oficiais."


async def validate_and_consolidate_ssot(
    db: AsyncSession,
    exam_id: uuid.UUID,
    *,
    position_id: Optional[uuid.UUID] = None,
    trigger: str = "validation",
) -> Dict[str, Any]:
    """
    Executa as 8 camadas de validação e publica uma nova versão controlada na SSOT (`exam_ssot_snapshots`).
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

    corpus_raw, official_docs = await _collect_official_corpus_text(db, exam_id)
    corpus_norm = _norm(corpus_raw)

    # Layer 1: Extração e cobertura de páginas
    total_pages = sum(int(d.total_pages or 0) for d in official_docs)
    total_chunks = sum(int(d.total_chunks or 0) for d in official_docs)
    extraction_ok = len(official_docs) > 0 and (len(corpus_raw) >= 200 or total_chunks > 0)

    # Layer 2 & 5: Cargos válidos (exclui placeholders "Cargo Geral")
    all_positions: List[ExamPosition] = []
    all_disciplines: List[Discipline] = []
    latest_notice: Optional[ExamNotice] = None
    if exam_obj.notices:
        sorted_notices = sorted(exam_obj.notices, key=lambda n: n.version_sequence, reverse=True)
        latest_notice = sorted_notices[0]
        for n in sorted_notices:
            all_positions.extend(n.positions or [])
            all_disciplines.extend(n.disciplines or [])

    real_positions = [p for p in all_positions if "cargo geral" not in _norm(p.title)]
    has_validated_positions = len(real_positions) > 0

    # Layer 3: Evidência das disciplinas (se houver corpus oficial, confere evidência; se não houver PDF antigo, marca como 'unverified_legacy')
    validated_disciplines: List[Dict[str, Any]] = []
    unverified_disciplines: List[Dict[str, Any]] = []
    for d in all_disciplines:
        topics = [t.title for t in (d.topics or []) if t.title and not t.title.startswith("Fundamentos de ")]
        if corpus_norm:
            ev_ok, ev_note = _verify_discipline_has_evidence(d.name, corpus_norm)
        else:
            # Edital legado já no banco sem chunks oficiais -> aceita somente se tiver tópicos reais (não vazios)
            ev_ok = len(topics) >= 2
            ev_note = "Legado sem chunks oficiais — recomenda-se reanálise documental."
        entry = {
            "id": str(d.id),
            "name": d.name,
            "weight": float(d.weight or 1.0),
            "topics_count": len(topics),
            "evidence_verified": ev_ok,
            "evidence_note": ev_note,
        }
        if ev_ok:
            validated_disciplines.append(entry)
        else:
            unverified_disciplines.append(entry)

    has_validated_syllabus = len(validated_disciplines) > 0

    # Layer 4: Modalidade da seleção (docente/didática/títulos vs prova objetiva)
    title_and_corpus = _norm(f"{exam_obj.title} {corpus_raw[:12000]}")
    has_prova_objetiva = "prova objetiva" in title_and_corpus or "questoes objetivas" in title_and_corpus
    has_prova_didatica = "prova didatica" in title_and_corpus or "professor substituto" in title_and_corpus or "magisterio superior" in title_and_corpus
    is_non_objective_selection = has_prova_didatica and not has_prova_objetiva

    parsed_meta = (latest_notice.parsed_metadata if latest_notice else None) or {}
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
        [exam_rules["has_prova_objetiva"], exam_rules["has_prova_discursiva"], exam_rules["has_prova_didatica"], exam_rules["has_prova_titulos"]]
    ) and has_validated_syllabus

    # Dependências e conflitos abertos no banco
    deps_rows = (
        await db.execute(
            text(
                """
                SELECT id, missing_info, expected_doc_type, criticality, resolution_status, source_page, evidence_excerpt, referenced_urls_json, reason_detail
                FROM exam_document_dependencies
                WHERE exam_id = :eid
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id},
        )
    ).mappings().all()

    open_deps = [d for d in deps_rows if d["resolution_status"] not in ("RESOLVED_AUTO", "RESOLVED_USER")]
    open_critical_deps = sum(1 for d in open_deps if d["criticality"] == "CRITICAL")
    awaiting_pub = any(d["resolution_status"] == "AWAITING_PUBLICATION" for d in open_deps)

    conflicts_rows = (
        await db.execute(
            text("SELECT id, field_name, status FROM exam_conflicts WHERE exam_id = :eid AND status = 'OPEN'"),
            {"eid": exam_id},
        )
    ).mappings().all()
    has_open_conflicts = len(conflicts_rows) > 0

    # Determina o estado oficial da máquina de estados
    if has_open_conflicts:
        state = SSOTStateEnum.CONFLICTING.value
    elif has_validated_positions and has_validated_syllabus:
        state = SSOTStateEnum.VALIDATED.value if open_critical_deps == 0 else SSOTStateEnum.PARTIALLY_VALIDATED.value
    elif awaiting_pub and not has_validated_syllabus:
        state = SSOTStateEnum.AWAITING_PUBLICATION.value
    elif not has_validated_syllabus:
        state = SSOTStateEnum.AWAITING_COMPLEMENTATION.value
    else:
        state = SSOTStateEnum.PARTIALLY_VALIDATED.value

    readiness_matrix = build_readiness_matrix(
        has_validated_positions=has_validated_positions,
        has_validated_syllabus=has_validated_syllabus,
        has_validated_exam_rules=has_validated_exam_rules,
        has_validated_test_date=has_validated_test_date,
        is_non_objective_selection=is_non_objective_selection,
        has_open_conflicts=has_open_conflicts,
        open_critical_deps=open_critical_deps,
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
        "title": exam_obj.title,
        "organization": exam_obj.organization,
        "board_name": exam_obj.board.name if exam_obj.board else "Banca Própria",
        "year": exam_obj.year,
        "state": exam_obj.state,
        "notice_number": latest_notice.notice_number if latest_notice else None,
        "positions_count": len(real_positions),
        "validated_disciplines_count": len(validated_disciplines),
        "unverified_disciplines_count": len(unverified_disciplines),
        "official_documents_count": len(official_docs),
        "official_pages_processed": total_pages,
    }

    validation_report = {
        "trigger": trigger,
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

    # Próxima versão SSOT (controle atômico)
    prev_ver = (
        await db.execute(
            text(
                """
                SELECT COALESCE(MAX(ssot_version), 0)
                FROM exam_ssot_snapshots
                WHERE exam_id = :eid AND (position_id IS NOT DISTINCT FROM :pid)
                """
            ),
            {"eid": exam_id, "pid": position_id},
        )
    ).scalar() or 0
    next_ver = int(prev_ver) + 1

    snap_id = uuid.uuid4()
    await db.execute(
        text(
            """
            INSERT INTO exam_ssot_snapshots (
                id, exam_id, position_id, ssot_version, state,
                has_validated_positions, has_validated_syllabus, has_validated_exam_rules,
                has_validated_test_date, is_non_objective_selection, evidence_coverage_score,
                readiness_matrix_json, official_facts_json, exam_rules_json, validation_report_json
            ) VALUES (
                :id, :eid, :pid, :ver, :state,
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

    # Grava registros de proveniência para as disciplinas validadas
    primary_doc = official_docs[0] if official_docs else None
    for vd in validated_disciplines:
        await db.execute(
            text(
                """
                INSERT INTO exam_provenance_records (
                    id, exam_id, position_id, entity_type, entity_id, field_name, field_value,
                    document_id, document_sha256, excerpt, extraction_method, validation_status, ssot_version
                ) VALUES (
                    :id, :eid, :pid, 'discipline', :ent_id, 'name', :val,
                    :doc_id, :sha, :exc, 'ssot_8layer_validation', 'VALIDATED', :ver
                )
                """
            ),
            {
                "id": uuid.uuid4(),
                "eid": exam_id,
                "pid": position_id,
                "ent_id": vd["id"],
                "val": vd["name"],
                "doc_id": primary_doc.id if primary_doc else None,
                "sha": primary_doc.sha256_hash if primary_doc else None,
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
    auto_compute: bool = True,
) -> Dict[str, Any]:
    """Obtém a versão vigente mais recente da SSOT para um concurso/cargo."""
    await ensure_ssot_schema(db)
    row = (
        await db.execute(
            text(
                """
                SELECT * FROM exam_ssot_snapshots
                WHERE exam_id = :eid AND (position_id IS NOT DISTINCT FROM :pid OR position_id IS NULL)
                ORDER BY (position_id IS NOT NULL) DESC, ssot_version DESC
                LIMIT 1
                """
            ),
            {"eid": exam_id, "pid": position_id},
        )
    ).mappings().first()

    if not row:
        if auto_compute:
            return await validate_and_consolidate_ssot(db, exam_id, position_id=position_id, trigger="on_demand")
        return {}

    deps_rows = (
        await db.execute(
            text(
                """
                SELECT id, missing_info, expected_doc_type, criticality, resolution_status, source_page, evidence_excerpt, referenced_urls_json, reason_detail
                FROM exam_document_dependencies
                WHERE exam_id = :eid AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                ORDER BY created_at DESC
                """
            ),
            {"eid": exam_id},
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
) -> Dict[str, Any]:
    """
    CAMADA CENTRAL DE AUTORIZAÇÃO FUNCIONAL (FAIL-CLOSED).
    Qualquer endpoint de geração contextualizada deve chamar esta função.
    Se o módulo não estiver autorizado pela SSOT, bloqueia com HTTP 422 estruturado.
    """
    ssot = await get_latest_ssot_snapshot(db, exam_id, position_id=position_id, auto_compute=True)
    matrix = ssot.get("readiness_matrix") or {}
    mod_rule = matrix.get(module_key)
    if mod_rule and not mod_rule.get("allowed", False):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "SYLLABUS_PENDING_VALIDATION",
                "module": module_key,
                "exam_id": str(exam_id),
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
    """Notifica apenas os estudantes efetivamente vinculados ao concurso afetado."""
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
    """Auditoria retroativa não destrutiva de todos os concursos cadastrados na plataforma."""
    await ensure_ssot_schema(db)
    exams = list((await db.execute(select(Exam).order_by(Exam.created_at.desc()))).scalars().all())
    results = []
    for ex in exams:
        snap = await validate_and_consolidate_ssot(db, ex.id, trigger="retroactive_audit")
        results.append(
            {
                "exam_id": str(ex.id),
                "title": ex.title,
                "state": snap["state"],
                "ssot_version": snap["ssot_version"],
                "positions_count": snap["official_facts"]["positions_count"],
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
    """Compara lista anterior vs nova de disciplinas/tópicos em uma retificação."""
    old_map = {_norm(x): x for x in old_disciplines if x}
    new_map = {_norm(x): x for x in new_disciplines if x}
    added = [new_map[k] for k in new_map if k not in old_map]
    removed = [old_map[k] for k in old_map if k not in new_map]
    unchanged = [new_map[k] for k in new_map if k in old_map]
    return {"added": added, "removed": removed, "unchanged": unchanged}


async def resolve_exam_conflict(
    db: AsyncSession,
    *,
    conflict_id: uuid.UUID,
    admin_user_id: uuid.UUID,
    resolution_note: str,
) -> Dict[str, Any]:
    """Resolução auditada de conflito documental por administrador com revalidação da SSOT."""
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
    return {"status": "resolved", "conflict_id": str(conflict_id), "ssot_version": ssot["ssot_version"], "state": ssot["state"]}
