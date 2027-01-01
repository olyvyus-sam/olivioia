"""
MOY Intelligence Engine — API REST unificada (`/api/v1/intelligence`).

Garante:
- Isolamento rigoroso por usuário (current_user.id) e por concurso (exam_id)
- Proteção absoluta dos gabaritos (nunca enviados ao cliente antes da submissão)
- Persistência real em PostgreSQL de simulados (draft/pause/resume/submit),
  caderno de erros (24h/72h/7d + motivo do aluno), ensaios didáticos e validações
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import content_access as access
from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user, require_active_access
from app.core.database import get_db
from app.models.catalog import UserExam
from app.models.exam import Discipline, Exam, ExamNotice, Topic
from app.models.intelligence_engine import (
    AdversarialValidationLog,
    BibliographySource,
    ContestIntelligenceProfile,
    DidacticRehearsal,
    DidacticTheme,
    DocumentaryGap,
    ErrorNotebookEntry,
    HistoricalQuestionAnalysis,
    StudyPriorityItem,
    TranspositionMatrixEntry,
    TrapMapEntry,
)
from app.models.question import (
    Question,
    QuestionAttempt,
    SimulatedExam,
    SimulatedExamAttempt,
)
from app.models.user import User, UserRoleEnum
from app.services.adversarial_validator import classify_student_answer
from app.services.entitlement_service import entitlement_service
from app.services.ai_orchestrator import generate_with_fallback, get_ai_ecosystem_matrix
from app.services.autonomous_hack_pipeline import generate_new_ai_questions
from app.services.moy_intelligence_engine import (
    bootstrap_generic_contest,
    build_tutor_grounding_response,
    generate_four_week_study_plan_ufrn,
    generate_grounded_simulation,
    import_ufrn_151_2026,
    record_error_notebook_entry,
)

router = APIRouter(dependencies=[Depends(require_active_access)])


async def _resolve_active_exam_id(db: AsyncSession, user: User, exam_id: Optional[UUID]) -> Optional[UUID]:
    stmt = select(UserExam.exam_id).where(UserExam.user_id == user.id)
    if exam_id:
        stmt = stmt.where(UserExam.exam_id == exam_id)
    result = await db.scalar(stmt.order_by(desc(UserExam.is_primary), desc(UserExam.created_at)).limit(1))
    if exam_id and not result and user.role == UserRoleEnum.ADMIN:
        # Administrative preview of synthetic profiles does not grant student access.
        result = await db.scalar(select(ContestIntelligenceProfile.exam_id).where(
            ContestIntelligenceProfile.exam_id == exam_id,
            ContestIntelligenceProfile.is_synthetic_fixture.is_(True)))
    if exam_id and not result:
        raise HTTPException(404, "Concurso indisponível.")
    return result


def _strip_answer_keys_from_question(q: Question, include_solution: bool = False) -> Dict[str, Any]:
    """Nunca expõe gabarito nem V/F das assertivas antes da submissão."""
    meta = dict(q.taxonomic_metadata or {})
    raw_assertions = meta.get("assertions") or []
    safe_assertions = []
    for a in raw_assertions:
        entry = {
            "label": a.get("label"),
            "text": a.get("text"),
        }
        if include_solution:
            entry["is_true"] = a.get("is_true")
            entry["justification"] = a.get("justification")
        safe_assertions.append(entry)

    payload: Dict[str, Any] = {
        "id": str(q.id),
        "exam_id": str(q.exam_id) if q.exam_id else None,
        "discipline_id": str(q.discipline_id) if q.discipline_id else None,
        "number": q.question_number_in_paper,
        "question_type": q.question_type.value if hasattr(q.question_type, "value") else str(q.question_type),
        "difficulty_level": q.difficulty_level,
        "estimated_difficulty": meta.get("estimated_difficulty") or "Alta",
        "axis_code": meta.get("axis_code"),
        "axis_name": meta.get("axis_name"),
        "topic_title": meta.get("topic_title"),
        "command": meta.get("command") or "Assinale a alternativa correta.",
        "statement": q.statement,
        "assertions": safe_assertions,
        "options": q.options_json or [],
        "question_origin": meta.get("question_origin") or ("inedita_autoral" if not q.is_annulled else "anulada"),
        "is_official_exam_question": bool(meta.get("is_official_exam_question", False)),
        "is_annulled": q.is_annulled,
        "source_reference": q.source_reference,
    }
    if include_solution:
        payload["correct_option"] = q.correct_option
        payload["correct_subset_label"] = meta.get("correct_subset_label")
        payload["vf_sequence"] = meta.get("vf_sequence")
        payload["justification"] = q.justification
        payload["distractor_note"] = meta.get("distractor_note")
        payload["transposition_note"] = meta.get("transposition_note")
    return payload


# --- Schemas ---

class BootstrapContestRequest(BaseModel):
    institution: str
    edital_number: str
    cargo: str
    area: str
    board_name: str
    year: int = 2026
    axes: List[Dict[str, Any]] = Field(default_factory=list)
    evaluation_rules: Dict[str, Any] = Field(default_factory=dict)
    requires_didactic_exam: bool = False
    requires_discursive_exam: bool = False
    is_synthetic_fixture: bool = False


class QuestionAnswerRequest(BaseModel):
    selected_option: str
    assertion_judgments: Optional[Dict[str, bool]] = None
    time_spent_seconds: int = 0
    user_error_reason: Optional[str] = None


class SimulationDraftRequest(BaseModel):
    answers_draft: Dict[str, str] = Field(default_factory=dict)
    assertion_judgments_draft: Dict[str, Dict[str, bool]] = Field(default_factory=dict)
    elapsed_seconds: int = 0
    status: str = "in_progress"


class SimulationSubmitRequest(BaseModel):
    answers: Dict[str, str] = Field(default_factory=dict)
    assertion_judgments: Dict[str, Dict[str, bool]] = Field(default_factory=dict)
    elapsed_seconds: int = 0


class GenerateSimulationRequest(BaseModel):
    exam_id: Optional[UUID] = None
    title: Optional[str] = None
    question_count: int = Field(default=10, ge=1, le=60)
    axis_codes: Optional[List[str]] = None
    duration_minutes: int = Field(default=90, ge=15, le=300)


class TutorQueryRequest(BaseModel):
    exam_id: Optional[UUID] = None
    query: str = Field(..., min_length=3)
    simulate_primary_failure: bool = False


class ErrorNotebookUpdateRequest(BaseModel):
    user_error_reason: Optional[str] = None
    advance_review_stage: bool = False


class FourWeekPlanRequest(BaseModel):
    exam_id: Optional[UUID] = None
    session_minutes: int = Field(default=120, ge=30, le=360)
    days_per_week: int = Field(default=5, ge=2, le=7)


class DidacticRehearsalRequest(BaseModel):
    didactic_theme_id: UUID
    duration_seconds: int = Field(default=0, ge=0)
    target_minutes: int = Field(default=50, ge=15, le=90)
    lesson_plan_notes: str = ""
    self_evaluation: Dict[str, Any] = Field(default_factory=dict)
    arguicao_responses: List[Dict[str, Any]] = Field(default_factory=list)
    request_ai_estimate: bool = False


# --- Endpoints ---

@router.get("/ai-matrix")
async def get_ai_matrix(current_user: User = Depends(get_current_user)):
    """Inventário real e verificável dos provedores de IA (Ollama, Qwen, Gemini, NVIDIA, Groq)."""
    return get_ai_ecosystem_matrix()


@router.post("/ufrn/import")
async def trigger_ufrn_import(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_user("academic:write")),
):
    """Importação administrativa (ADMIN-ONLY) e idempotente do concurso UFRN 151/2026-PROGESP."""
    if current_user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas administradores podem importar ou alterar dados compartilhados de concursos. Use /contests/{exam_id}/enroll para vincular sua conta.",
        )
    return await import_ufrn_151_2026(db, user_id=current_user.id, create_user_simulation=True)


@router.post("/contests/bootstrap")
async def bootstrap_contest_endpoint(
    payload: BootstrapContestRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Inicializa qualquer novo concurso de forma isolada, sem herdar dados da UFRN."""
    return await bootstrap_generic_contest(
        db,
        institution=payload.institution,
        edital_number=payload.edital_number,
        cargo=payload.cargo,
        area=payload.area,
        board_name=payload.board_name,
        year=payload.year,
        axes=payload.axes,
        evaluation_rules=payload.evaluation_rules,
        requires_didactic_exam=payload.requires_didactic_exam,
        requires_discursive_exam=payload.requires_discursive_exam,
        is_synthetic_fixture=payload.is_synthetic_fixture,
    )


@router.get("/profile")
async def get_intelligence_profile(
    exam_id: Optional[UUID] = Query(default=None),
    basic: bool = Query(False, description="Retorna somente concurso ativo e simulados do aluno (sem dossiê Raio-X)."),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retorna o dossiê completo do MOY Intelligence Engine para o concurso ativo."""
    if not basic:
        await entitlement_service.enforce_feature(db, current_user, "banca_dna_full")
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, exam_id)
    if not resolved_exam_id:
        return {"has_profile": False, "profile": None}

    if basic:
        sims = (
            await db.execute(
                select(SimulatedExam)
                .where(SimulatedExam.user_id == current_user.id, SimulatedExam.exam_id == resolved_exam_id)
                .order_by(desc(SimulatedExam.created_at))
            )
        ).scalars().all()
        return {
            "has_profile": False,
            "profile": None,
            "exam_id": str(resolved_exam_id),
            "simulations": [
                {
                    "id": str(s.id),
                    "title": s.title,
                    "total_questions": s.total_questions,
                    "duration_minutes": s.duration_minutes,
                    "status": s.status,
                    "elapsed_seconds": s.elapsed_seconds,
                    "answered_count": len(s.answers_draft or {}),
                }
                for s in sims
            ],
        }

    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(ContestIntelligenceProfile.exam_id == resolved_exam_id)
        )
    ).scalar_one_or_none()
    if not profile:
        return {"has_profile": False, "exam_id": str(resolved_exam_id), "profile": None}

    hist = (
        await db.execute(
            select(HistoricalQuestionAnalysis)
            .where(HistoricalQuestionAnalysis.profile_id == profile.id)
            .order_by(HistoricalQuestionAnalysis.corpus_role.desc(), HistoricalQuestionAnalysis.question_number.asc())
        )
    ).scalars().all()
    bibs = (
        await db.execute(
            select(BibliographySource)
            .where(BibliographySource.profile_id == profile.id)
            .order_by(BibliographySource.source_code.asc())
        )
    ).scalars().all()
    transp = (
        await db.execute(
            select(TranspositionMatrixEntry)
            .where(TranspositionMatrixEntry.profile_id == profile.id)
            .order_by(TranspositionMatrixEntry.entry_order.asc())
        )
    ).scalars().all()
    traps = (
        await db.execute(
            select(TrapMapEntry)
            .where(TrapMapEntry.profile_id == profile.id)
            .order_by(TrapMapEntry.entry_order.asc())
        )
    ).scalars().all()
    prios = (
        await db.execute(
            select(StudyPriorityItem)
            .where(StudyPriorityItem.profile_id == profile.id)
            .order_by(StudyPriorityItem.entry_order.asc())
        )
    ).scalars().all()
    didactics = (
        await db.execute(
            select(DidacticTheme)
            .where(DidacticTheme.profile_id == profile.id)
            .order_by(DidacticTheme.theme_number.asc())
        )
    ).scalars().all()
    gaps = (
        await db.execute(
            select(DocumentaryGap)
            .where(DocumentaryGap.profile_id == profile.id)
            .order_by(DocumentaryGap.gap_code.asc())
        )
    ).scalars().all()

    # Eixos / Trilhas (Disciplinas + Tópicos)
    notice = (
        await db.execute(select(ExamNotice).where(ExamNotice.exam_id == resolved_exam_id).limit(1))
    ).scalar_one_or_none()
    axes_out = []
    if notice:
        discs = (
            await db.execute(
                select(Discipline).where(Discipline.notice_id == notice.id).order_by(Discipline.order_index.asc())
            )
        ).scalars().all()
        for d in discs:
            topics = (
                await db.execute(
                    select(Topic).where(Topic.discipline_id == d.id).order_by(Topic.order_index.asc())
                )
            ).scalars().all()
            axes_out.append({
                "id": str(d.id),
                "name": d.name,
                "order_index": d.order_index,
                "topics": [{"id": str(t.id), "title": t.title} for t in topics],
            })

    # Simulados do usuário neste concurso
    sims = (
        await db.execute(
            select(SimulatedExam)
            .where(SimulatedExam.user_id == current_user.id, SimulatedExam.exam_id == resolved_exam_id)
            .order_by(desc(SimulatedExam.created_at))
        )
    ).scalars().all()

    return {
        "has_profile": True,
        "exam_id": str(resolved_exam_id),
        "profile": {
            "id": str(profile.id),
            "protocol_version": profile.protocol_version,
            "status": profile.status,
            "is_synthetic_fixture": profile.is_synthetic_fixture,
            "institution": profile.institution,
            "edital_number": profile.edital_number,
            "cargo": profile.cargo,
            "area": profile.area,
            "modalidade": profile.modalidade,
            "vagas_info": profile.vagas_info,
            "requires_written_exam": profile.requires_written_exam,
            "requires_didactic_exam": profile.requires_didactic_exam,
            "requires_discursive_exam": profile.requires_discursive_exam,
            "requires_titles_exam": profile.requires_titles_exam,
            "source_document_name": profile.source_document_name,
            "source_document_sha256": profile.source_document_sha256,
            "source_authority": profile.source_authority,
            "evaluation_rules": profile.evaluation_rules,
            "executive_synthesis": profile.executive_synthesis,
            "corpus_inventory": profile.corpus_inventory,
            "historical_stats": profile.historical_stats,
            "dna_mechanisms": profile.dna_mechanisms,
            "resolution_method": profile.resolution_method,
            "study_plan_template": profile.study_plan_template,
            "official_links": profile.official_links,
            "validation_summary": profile.validation_summary,
        },
        "axes": axes_out,
        "historical_analyses": [
            {
                "id": str(h.id),
                "paper_code": h.paper_code,
                "paper_label": h.paper_label,
                "corpus_role": h.corpus_role,
                "question_number": h.question_number,
                "title": h.title,
                "authors": h.authors,
                "work_cited": h.work_cited,
                "question_format": h.question_format,
                "official_key": h.official_key,
                "is_annulled": h.is_annulled,
                "estimated_difficulty": h.estimated_difficulty,
                "cognitive_reasoning": h.cognitive_reasoning,
                "assertions_analysis": h.assertions_analysis,
                "central_distractor": h.central_distractor,
                "transposition_axes": h.transposition_axes,
                "didactic_connections": h.didactic_connections,
                "has_original_booklet_verified": h.has_original_booklet_verified,
                "provenance_note": h.provenance_note,
            }
            for h in hist
        ],
        "bibliography": [
            {
                "id": str(b.id),
                "source_code": b.source_code,
                "author": b.author,
                "author_role": b.author_role,
                "title": b.title,
                "required_edition": b.required_edition,
                "consulted_edition": b.consulted_edition,
                "publisher": b.publisher,
                "isbn": b.isbn,
                "coverage_status": b.coverage_status,
                "covered_chapters": b.covered_chapters,
                "missing_chapters": b.missing_chapters,
                "edition_caveat": b.edition_caveat,
                "thesis": b.thesis,
                "key_concepts": b.key_concepts,
                "traps": b.traps,
                "directed_reading": b.directed_reading,
                "axes_mapped": b.axes_mapped,
                "external_verification_url": b.external_verification_url,
            }
            for b in bibs
        ],
        "transposition_matrix": [
            {
                "entry_order": t.entry_order,
                "historical_pattern": t.historical_pattern,
                "evidence_ref": t.evidence_ref,
                "target_axis_code": t.target_axis_code,
                "bibliography_foundation": t.bibliography_foundation,
                "training_hypothesis": t.training_hypothesis,
                "trap_description": t.trap_description,
                "confidence_level": t.confidence_level,
                "evidence_class": t.evidence_class,
            }
            for t in transp
        ],
        "trap_map": [
            {
                "entry_order": tr.entry_order,
                "distinction_title": tr.distinction_title,
                "correction_rule": tr.correction_rule,
                "axis_code": tr.axis_code,
                "source_reference": tr.source_reference,
            }
            for tr in traps
        ],
        "study_priorities": [
            {
                "entry_order": p.entry_order,
                "priority_level": p.priority_level,
                "contents": p.contents,
                "justification": p.justification,
                "axes": p.axes,
                "suggested_question_count": p.suggested_question_count,
                "is_recommendation_not_probability": True,
            }
            for p in prios
        ],
        "didactic_themes": [
            {
                "id": str(d.id),
                "theme_number": d.theme_number,
                "title": d.title,
                "reusable_written_core": d.reusable_written_core,
                "specific_complement": d.specific_complement,
                "lesson_plan_template": d.lesson_plan_template,
                "script_outline": d.script_outline,
                "support_materials": d.support_materials,
                "arguicao_questions": d.arguicao_questions,
                "rubric": d.rubric,
            }
            for d in didactics
        ],
        "documentary_gaps": [
            {
                "id": str(g.id),
                "gap_code": g.gap_code,
                "category": g.category,
                "title": g.title,
                "description": g.description,
                "affected_scope": g.affected_scope,
                "recommended_action": g.recommended_action,
                "is_resolved": g.is_resolved,
            }
            for g in gaps
        ],
        "simulations": [
            {
                "id": str(s.id),
                "title": s.title,
                "total_questions": s.total_questions,
                "duration_minutes": s.duration_minutes,
                "status": s.status,
                "elapsed_seconds": s.elapsed_seconds,
                "answered_count": len(s.answers_draft or {}),
            }
            for s in sims
        ],
    }


@router.get("/questions")
async def list_intelligence_questions(
    exam_id: Optional[UUID] = Query(default=None),
    axis_code: Optional[str] = Query(default=None),
    question_origin: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista questões do concurso ativo SEM expor gabaritos antes da resposta."""
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, exam_id)
    if not resolved_exam_id:
        return {"exam_id": None, "total": 0, "questions": []}

    qs = (
        await db.execute(
            select(Question).where(access.reusable_question(current_user.id) | access.authorial_question())
            .where(await access.practice_scope(db, current_user.id, resolved_exam_id, historical_bank=True))
            .order_by(Question.question_number_in_paper.asc(), Question.created_at.asc())
        )
    ).scalars().all()

    out = []
    for q in qs:
        meta = q.taxonomic_metadata or {}
        if axis_code and (meta.get("axis_code") or "").upper() != axis_code.upper():
            continue
        if question_origin and (meta.get("question_origin") or "") != question_origin:
            continue
        out.append(_strip_answer_keys_from_question(q, include_solution=False))

    return {"exam_id": str(resolved_exam_id), "total": len(out), "questions": out}


@router.post("/questions/{question_id}/answer")
async def answer_single_question(
    question_id: UUID,
    payload: QuestionAnswerRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Submete resposta individual, classifica erro conceitual vs combinatório e registra no Caderno de Erros."""
    q = (await db.execute(select(Question).where(access.reusable_question(current_user.id) | access.authorial_question()).where(Question.id == question_id))).scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Questão não encontrada.")

    if q.exam_id is not None and not await db.scalar(select(Question.id).where(
        Question.id == question_id, await access.practice_scope(db, current_user.id, q.exam_id, historical_bank=True)
    )):
        raise HTTPException(404, "Questão indisponível.")
    meta = q.taxonomic_metadata or {}
    diag = classify_student_answer(
        selected_option=payload.selected_option,
        correct_option=q.correct_option,
        assertions=meta.get("assertions") or None,
        assertion_judgments=payload.assertion_judgments,
    )

    attempt = QuestionAttempt(
        user_id=current_user.id,
        question_id=q.id,
        selected_option=payload.selected_option.strip().upper(),
        is_correct=diag["is_correct"],
        time_spent_seconds=payload.time_spent_seconds,
        assertion_judgments=payload.assertion_judgments,
        error_classification=diag["error_classification"],
    )
    db.add(attempt)

    err_entry_id = None
    if not diag["is_correct"]:
        err_entry = await record_error_notebook_entry(
            db,
            user_id=current_user.id,
            exam_id=q.exam_id,
            question=q,
            selected_option=payload.selected_option.strip().upper(),
            assertion_judgments=payload.assertion_judgments,
            user_error_reason=payload.user_error_reason,
        )
        err_entry_id = str(err_entry.id)

    await db.commit()

    return {
        "attempt_id": str(attempt.id),
        "error_notebook_entry_id": err_entry_id,
        "diagnosis": diag,
        "question_solution": _strip_answer_keys_from_question(q, include_solution=True),
    }


@router.post("/simulations/generate")
async def generate_simulation_endpoint(
    payload: GenerateSimulationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Gera novo simulado fundamentado na bibliografia aprovada e no DNA histórico."""
    await entitlement_service.enforce_feature(db, current_user, "adaptive_simulated_exams")
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, payload.exam_id)
    if not resolved_exam_id:
        raise HTTPException(status_code=400, detail="Nenhum concurso ativo selecionado.")
    res = await generate_grounded_simulation(
        db,
        user_id=current_user.id,
        exam_id=resolved_exam_id,
        title=payload.title,
        question_count=payload.question_count,
        axis_codes=payload.axis_codes,
        duration_minutes=payload.duration_minutes,
    )
    if not res.get("ok"):
        raise HTTPException(status_code=422, detail=res)
    return res


@router.get("/simulations/{simulated_id}")
async def get_simulation_session(
    simulated_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Recupera um simulado do próprio usuário com rascunho salvo (pause/resume).
    SEGURANÇA: NUNCA envia gabaritos antes da finalização (status == 'completed').
    """
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulado não encontrado ou acesso negado.")

    q_uuids = [UUID(qid) for qid in (sim.question_ids or [])]
    qs = (await db.execute(select(Question).where(access.simulation_question(current_user.id, ssot_snapshot_id=sim.ssot_snapshot_id, exam_id=sim.exam_id)).where(Question.id.in_(q_uuids)))).scalars().all() if q_uuids else []
    if not q_uuids or len(qs) != len(q_uuids):
        raise HTTPException(409, "Caderno indisponível.")
    q_map = {str(q.id): q for q in qs}
    ordered_qs = [q_map[qid] for qid in (sim.question_ids or []) if qid in q_map]

    is_completed = sim.status == "completed"
    return {
        "id": str(sim.id),
        "exam_id": str(sim.exam_id) if sim.exam_id else None,
        "title": sim.title,
        "total_questions": sim.total_questions,
        "duration_minutes": sim.duration_minutes,
        "status": sim.status,
        "elapsed_seconds": sim.elapsed_seconds,
        "answers_draft": sim.answers_draft or {},
        "assertion_judgments_draft": sim.assertion_judgments_draft or {},
        "questions": [_strip_answer_keys_from_question(q, include_solution=is_completed) for q in ordered_qs],
    }


@router.patch("/simulations/{simulated_id}/draft")
async def save_simulation_draft(
    simulated_id: UUID,
    payload: SimulationDraftRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Salva rascunho de respostas, julgamentos de assertivas e cronômetro para pausar/retomar."""
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulado não encontrado ou acesso negado.")
    if sim.status == "completed":
        raise HTTPException(status_code=400, detail="Simulado já finalizado não pode ter rascunho alterado.")

    sim.answers_draft = payload.answers_draft
    sim.assertion_judgments_draft = payload.assertion_judgments_draft
    sim.elapsed_seconds = payload.elapsed_seconds
    sim.status = payload.status if payload.status in ("in_progress", "paused") else "in_progress"
    await db.commit()
    return {
        "saved": True,
        "status": sim.status,
        "answered_count": len(sim.answers_draft or {}),
        "elapsed_seconds": sim.elapsed_seconds,
    }


@router.post("/simulations/{simulated_id}/submit")
async def submit_simulation_session(
    simulated_id: UUID,
    payload: SimulationSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Finaliza o simulado, corrige questões e assertivas, diferencia erro conceitual vs combinatório,
    alimenta automaticamente o Caderno de Erros (24h/72h/7d) e libera gabarito + resoluções comentadas.
    """
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulado não encontrado ou acesso negado.")

    q_uuids = [UUID(qid) for qid in (sim.question_ids or [])]
    qs = (await db.execute(select(Question).where(access.simulation_question(current_user.id, ssot_snapshot_id=sim.ssot_snapshot_id, exam_id=sim.exam_id)).where(Question.id.in_(q_uuids)))).scalars().all() if q_uuids else []
    if not q_uuids or len(qs) != len(q_uuids):
        raise HTTPException(409, "Caderno indisponível.")
    q_map = {str(q.id): q for q in qs}
    ordered_qs = [q_map[qid] for qid in (sim.question_ids or []) if qid in q_map]

    # Merge submitted answers with saved draft
    final_answers = dict(sim.answers_draft or {})
    final_answers.update(payload.answers or {})
    final_judgments = dict(sim.assertion_judgments_draft or {})
    final_judgments.update(payload.assertion_judgments or {})

    sim_attempt = SimulatedExamAttempt(
        user_id=current_user.id,
        simulated_exam_id=sim.id,
        total_score=0.0,
        correct_count=0,
        incorrect_count=0,
        time_spent_seconds=payload.elapsed_seconds or sim.elapsed_seconds,
        breakdown_by_discipline={},
    )
    db.add(sim_attempt)
    await db.flush()

    correct_count = 0
    incorrect_count = 0
    blank_count = 0
    conceptual_errors = 0
    combinatorial_errors = 0
    assertions_correct_total = 0
    assertions_evaluated_total = 0
    axis_breakdown: Dict[str, Dict[str, Any]] = {}
    detailed_results = []

    for q in ordered_qs:
        qid = str(q.id)
        meta = q.taxonomic_metadata or {}
        axis_code = meta.get("axis_code") or "GERAL"
        axis_name = meta.get("axis_name") or axis_code
        if axis_code not in axis_breakdown:
            axis_breakdown[axis_code] = {"axis_code": axis_code, "axis_name": axis_name, "correct": 0, "total": 0}
        axis_breakdown[axis_code]["total"] += 1

        selected = (final_answers.get(qid) or "").strip().upper()
        q_judgments = final_judgments.get(qid)
        if not selected:
            blank_count += 1
            incorrect_count += 1
            diag = {
                "is_correct": False,
                "error_classification": "em_branco",
                "missed_assertions": [],
                "assertions_correct_count": 0,
                "assertions_total_count": len(meta.get("assertions") or []),
            }
        else:
            diag = classify_student_answer(
                selected_option=selected,
                correct_option=q.correct_option,
                assertions=meta.get("assertions") or None,
                assertion_judgments=q_judgments,
            )
            if diag["is_correct"]:
                correct_count += 1
                axis_breakdown[axis_code]["correct"] += 1
            else:
                incorrect_count += 1
                if diag["error_classification"] == "erro_conceitual":
                    conceptual_errors += 1
                elif diag["error_classification"] == "erro_combinatorio":
                    combinatorial_errors += 1

        if q_judgments:
            assertions_correct_total += diag["assertions_correct_count"]
            assertions_evaluated_total += len(q_judgments)

        db.add(
            QuestionAttempt(
                user_id=current_user.id,
                question_id=q.id,
                simulated_exam_attempt_id=sim_attempt.id,
                selected_option=selected or "BRANCO",
                is_correct=diag["is_correct"],
                time_spent_seconds=0,
                assertion_judgments=q_judgments,
                error_classification=diag["error_classification"],
            )
        )

        if not diag["is_correct"]:
            await record_error_notebook_entry(
                db,
                user_id=current_user.id,
                exam_id=sim.exam_id,
                question=q,
                selected_option=selected or "BRANCO",
                assertion_judgments=q_judgments,
                simulated_exam_attempt_id=sim_attempt.id,
            )

        detailed_results.append({
            "question_id": qid,
            "number": q.question_number_in_paper,
            "selected_option": selected or None,
            "diagnosis": diag,
            "solution": _strip_answer_keys_from_question(q, include_solution=True),
        })

    total_q = len(ordered_qs)
    score_pct = round((correct_count / total_q) * 100.0, 2) if total_q else 0.0
    score_10 = round((correct_count / total_q) * 10.0, 2) if total_q else 0.0

    sim_attempt.total_score = score_10
    sim_attempt.correct_count = correct_count
    sim_attempt.incorrect_count = incorrect_count
    sim_attempt.breakdown_by_discipline = {
        "axes": axis_breakdown,
        "conceptual_errors": conceptual_errors,
        "combinatorial_errors": combinatorial_errors,
        "blank_count": blank_count,
        "assertions_correct": assertions_correct_total,
        "assertions_evaluated": assertions_evaluated_total,
    }
    sim.answers_draft = final_answers
    sim.assertion_judgments_draft = final_judgments
    sim.elapsed_seconds = payload.elapsed_seconds or sim.elapsed_seconds
    sim.status = "completed"

    await db.commit()

    return {
        "attempt_id": str(sim_attempt.id),
        "simulated_exam_id": str(sim.id),
        "total_questions": total_q,
        "correct_count": correct_count,
        "incorrect_count": incorrect_count,
        "blank_count": blank_count,
        "score_0_10": score_10,
        "score_percent": score_pct,
        "error_diagnosis": {
            "erro_conceitual": conceptual_errors,
            "erro_combinatorio": combinatorial_errors,
            "em_branco": blank_count,
            "assertions_correct": assertions_correct_total,
            "assertions_evaluated": assertions_evaluated_total,
        },
        "breakdown_by_axis": list(axis_breakdown.values()),
        "results": detailed_results,
    }


@router.post("/tutor/query")
async def tutor_grounded_query(
    payload: TutorQueryRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Tutor Virtual com base documental verificada e detecção explícita de lacunas."""
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, payload.exam_id)
    if not resolved_exam_id:
        raise HTTPException(status_code=400, detail="Nenhum concurso ativo selecionado.")
    return await build_tutor_grounding_response(
        db,
        exam_id=resolved_exam_id,
        query=payload.query,
        simulate_primary_failure=payload.simulate_primary_failure,
    )


@router.get("/error-notebook")
async def list_error_notebook(
    exam_id: Optional[UUID] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista entradas do Caderno de Erros enriquecido do usuário para o concurso ativo."""
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, exam_id)
    stmt = select(ErrorNotebookEntry).where(ErrorNotebookEntry.user_id == current_user.id)
    if resolved_exam_id:
        stmt = stmt.where(ErrorNotebookEntry.exam_id == resolved_exam_id)
    entries = (await db.execute(stmt.order_by(desc(ErrorNotebookEntry.created_at)))).scalars().all()

    return {
        "exam_id": str(resolved_exam_id) if resolved_exam_id else None,
        "total": len(entries),
        "entries": [
            {
                "id": str(e.id),
                "question_id": str(e.question_id),
                "axis_code": e.axis_code,
                "author_name": e.author_name,
                "concept_name": e.concept_name,
                "selected_option": e.selected_option,
                "correct_option": e.correct_option,
                "missed_assertions": e.missed_assertions,
                "error_type": e.error_type,
                "falsifier_predicate": e.falsifier_predicate,
                "user_error_reason": e.user_error_reason,
                "justification": e.justification,
                "reformulated_assertion": e.reformulated_assertion,
                "next_review_24h": e.next_review_24h.isoformat() if e.next_review_24h else None,
                "next_review_72h": e.next_review_72h.isoformat() if e.next_review_72h else None,
                "next_review_7d": e.next_review_7d.isoformat() if e.next_review_7d else None,
                "review_stage": e.review_stage,
                "last_reviewed_at": e.last_reviewed_at.isoformat() if e.last_reviewed_at else None,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in entries
        ],
    }


@router.patch("/error-notebook/{entry_id}")
async def update_error_notebook_entry(
    entry_id: UUID,
    payload: ErrorNotebookUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Permite registrar o motivo do erro informado pelo estudante e avançar o estágio 24h -> 72h -> 7d -> concluido."""
    entry = (
        await db.execute(
            select(ErrorNotebookEntry).where(
                ErrorNotebookEntry.id == entry_id,
                ErrorNotebookEntry.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Registro do Caderno de Erros não encontrado.")

    if payload.user_error_reason is not None:
        entry.user_error_reason = payload.user_error_reason.strip()
    if payload.advance_review_stage:
        transitions = {"24h": "72h", "72h": "7d", "7d": "concluido", "concluido": "concluido"}
        entry.review_stage = transitions.get(entry.review_stage, "concluido")
        entry.last_reviewed_at = datetime.now(timezone.utc)

    await db.commit()
    return {
        "id": str(entry.id),
        "user_error_reason": entry.user_error_reason,
        "review_stage": entry.review_stage,
        "last_reviewed_at": entry.last_reviewed_at.isoformat() if entry.last_reviewed_at else None,
    }


@router.post("/study-plan/4-cycles")
async def create_four_cycle_plan(
    payload: FourWeekPlanRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Gera o plano estratégico de 4 ciclos semanais (120 min ajustável: 45/30/30/15 + 24h/72h/7d)."""
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, payload.exam_id)
    if not resolved_exam_id:
        raise HTTPException(status_code=400, detail="Nenhum concurso ativo selecionado.")
    return await generate_four_week_study_plan_ufrn(
        db,
        user_id=current_user.id,
        exam_id=resolved_exam_id,
        session_minutes=payload.session_minutes,
        days_per_week=payload.days_per_week,
    )


@router.get("/didactic/themes")
async def list_didactic_themes(
    exam_id: Optional[UUID] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista os temas de Prova Didática do concurso ativo + ensaios do usuário."""
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, exam_id)
    if not resolved_exam_id:
        return {"exam_id": None, "themes": [], "rehearsals": []}

    themes = (
        await db.execute(
            select(DidacticTheme)
            .where(DidacticTheme.exam_id == resolved_exam_id)
            .order_by(DidacticTheme.theme_number.asc())
        )
    ).scalars().all()
    rehearsals = (
        await db.execute(
            select(DidacticRehearsal)
            .where(
                DidacticRehearsal.user_id == current_user.id,
                DidacticRehearsal.exam_id == resolved_exam_id,
            )
            .order_by(desc(DidacticRehearsal.created_at))
        )
    ).scalars().all()

    return {
        "exam_id": str(resolved_exam_id),
        "themes": [
            {
                "id": str(t.id),
                "theme_number": t.theme_number,
                "title": t.title,
                "reusable_written_core": t.reusable_written_core,
                "specific_complement": t.specific_complement,
                "lesson_plan_template": t.lesson_plan_template,
                "script_outline": t.script_outline,
                "support_materials": t.support_materials,
                "arguicao_questions": t.arguicao_questions,
                "rubric": t.rubric,
            }
            for t in themes
        ],
        "rehearsals": [
            {
                "id": str(r.id),
                "didactic_theme_id": str(r.didactic_theme_id),
                "duration_seconds": r.duration_seconds,
                "target_minutes": r.target_minutes,
                "lesson_plan_notes": r.lesson_plan_notes,
                "self_evaluation": r.self_evaluation,
                "arguicao_responses": r.arguicao_responses,
                "ai_estimated_feedback": r.ai_estimated_feedback,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rehearsals
        ],
    }


@router.post("/didactic/rehearsals")
async def save_didactic_rehearsal(
    payload: DidacticRehearsalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Salva ensaio cronometrado (~50 min) de Prova Didática e gera estimativa pedagógica (nunca nota oficial)."""
    theme = (
        await db.execute(select(DidacticTheme).where(DidacticTheme.id == payload.didactic_theme_id))
    ).scalar_one_or_none()
    if not theme:
        raise HTTPException(status_code=404, detail="Tema didático não encontrado.")
    await _resolve_active_exam_id(db, current_user, theme.exam_id)

    ai_feedback: Dict[str, Any] = {
        "is_pedagogical_estimate": True,
        "not_official_grade": True,
        "disclaimer": "Avaliação pedagógica estimada pela IA para fins de treino — NÃO constitui nota oficial da banca examinadora.",
    }
    if payload.request_ai_estimate:
        duration_min = round(payload.duration_seconds / 60.0, 1)
        from app.services.pedagogical_retrieval import pedagogical_retrieval

        rip = await pedagogical_retrieval.collect_study_evidence(
            db,
            user_id=current_user.id,
            topic_title=theme.title,
            discipline_name="Prova Didática",
            exam_id=theme.exam_id,
        )
        evidence_lines: List[str] = []
        for ev in (rip.evidence or [])[:4]:
            text = (ev.text or "").strip()
            if len(text) >= 40:
                evidence_lines.append(f"[{ev.title}]\n{text[:800]}")
        evidence_block = ""
        if evidence_lines:
            from app.services.document_security import wrap_untrusted_document_block

            evidence_block = (
                "\n\nEVIDÊNCIAS PEDAGÓGICAS RECUPERADAS (use apenas como apoio; não invente citações):\n"
                + wrap_untrusted_document_block("\n\n".join(evidence_lines))
            )
        prompt = (
            f"Tema da aula: {theme.title}\n"
            f"Duração ensaiada: {duration_min} min (faixa oficial 45-60 min, meta 50 min).\n"
            f"Plano de aula / anotações do candidato: {payload.lesson_plan_notes or 'Não preenchido'}\n"
            f"Respostas à arguição: {payload.arguicao_responses}\n"
            "Forneça uma devolutiva pedagógica objetiva baseada na rubrica (Plano 1pt, Didática/Metodologia 6pts, Recursos 1pt, Arguição 2pts), "
            "destacando pontos fortes e melhorias práticas."
            + evidence_block
        )
        private_source_types = {"internal_document", "internal_question_bank"}
        public_source_only = not any(
            (p.get("source_type") in private_source_types) for p in rip.provenance
        )
        ai_res = await generate_with_fallback(
            prompt=prompt,
            system_prompt="Você é um mentor pedagógico de concursos docentes. Deixe explícito que sua avaliação é estimativa formativa, nunca nota oficial.",
            max_tokens=500,
            public_source_only=public_source_only,
        )
        ai_feedback["rip_provenance"] = {
            "policy": "MOY-RIP-001",
            "strategy": rip.strategy,
            "scenario": rip.scenario,
            "sources_used": list(rip.sources_used),
            "sources": list(rip.provenance),
            "warnings": list(rip.warnings),
            "grounded": bool(rip.evidence),
            "content_origin": "conteudo_fonte_oficial" if rip.evidence else "conteudo_interpretativo",
        }
        ai_feedback["feedback_text"] = (
            ai_res["text"]
            if ai_res["ok"]
            else (
                f"Ensaio registrado ({duration_min} min para meta de {payload.target_minutes} min). "
                "Revise se o plano cobre objetivos verificáveis, comparação conceitual, estudo de caso, síntese e arguição."
            )
        )
        ai_feedback["provider"] = ai_res.get("provider") or "deterministic_rubric_guide"

    rehearsal = DidacticRehearsal(
        user_id=current_user.id,
        exam_id=theme.exam_id,
        didactic_theme_id=theme.id,
        duration_seconds=payload.duration_seconds,
        target_minutes=payload.target_minutes,
        lesson_plan_notes=payload.lesson_plan_notes,
        self_evaluation=payload.self_evaluation,
        arguicao_responses=payload.arguicao_responses,
        ai_estimated_feedback=ai_feedback,
        status="concluido",
    )
    db.add(rehearsal)
    await db.commit()
    await db.refresh(rehearsal)

    return {
        "id": str(rehearsal.id),
        "didactic_theme_id": str(rehearsal.didactic_theme_id),
        "duration_seconds": rehearsal.duration_seconds,
        "target_minutes": rehearsal.target_minutes,
        "ai_estimated_feedback": rehearsal.ai_estimated_feedback,
        "status": rehearsal.status,
    }


@router.get("/dashboard-metrics")
async def get_real_dashboard_metrics(
    exam_id: Optional[UUID] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Painel de Desempenho 100% real (Etapa 7.12).
    Utiliza estados vazios honestos enquanto não existirem tentativas reais.
    """
    resolved_exam_id = await _resolve_active_exam_id(db, current_user, exam_id)
    if not resolved_exam_id:
        return {"has_data": False, "exam_id": None}

    # Tentativas reais de questões deste usuário neste concurso
    q_attempts = (
        await db.execute(
            select(QuestionAttempt, Question)
            .join(Question, QuestionAttempt.question_id == Question.id).where(access.reusable_question(current_user.id) | access.authorial_question())
            .where(
                QuestionAttempt.user_id == current_user.id,
                Question.exam_id == resolved_exam_id,
            )
            .order_by(QuestionAttempt.created_at.asc())
        )
    ).all()

    sim_attempts = (
        await db.execute(
            select(SimulatedExamAttempt, SimulatedExam)
            .join(SimulatedExam, SimulatedExamAttempt.simulated_exam_id == SimulatedExam.id)
            .where(
                SimulatedExamAttempt.user_id == current_user.id,
                SimulatedExam.exam_id == resolved_exam_id,
            )
            .order_by(desc(SimulatedExamAttempt.created_at))
        )
    ).all()

    err_entries = (
        await db.execute(
            select(ErrorNotebookEntry).where(
                ErrorNotebookEntry.user_id == current_user.id,
                ErrorNotebookEntry.exam_id == resolved_exam_id,
            )
        )
    ).scalars().all()

    rehearsals = (
        await db.execute(
            select(DidacticRehearsal).where(
                DidacticRehearsal.user_id == current_user.id,
                DidacticRehearsal.exam_id == resolved_exam_id,
            )
        )
    ).scalars().all()

    gaps = (
        await db.execute(
            select(DocumentaryGap).where(
                DocumentaryGap.exam_id == resolved_exam_id,
                DocumentaryGap.is_resolved == False,  # noqa: E712
            )
        )
    ).scalars().all()

    total_attempts = len(q_attempts)
    correct_attempts = sum(1 for a, _ in q_attempts if a.is_correct)
    by_axis: Dict[str, Dict[str, Any]] = {}
    conceptual_errors = 0
    combinatorial_errors = 0

    for a, q in q_attempts:
        meta = q.taxonomic_metadata or {}
        code = meta.get("axis_code") or "GERAL"
        name = meta.get("axis_name") or code
        if code not in by_axis:
            by_axis[code] = {"axis_code": code, "axis_name": name, "correct": 0, "total": 0, "accuracy_pct": 0.0}
        by_axis[code]["total"] += 1
        if a.is_correct:
            by_axis[code]["correct"] += 1
        elif a.error_classification == "erro_conceitual":
            conceptual_errors += 1
        elif a.error_classification == "erro_combinatorio":
            combinatorial_errors += 1

    for ax in by_axis.values():
        ax["accuracy_pct"] = round((ax["correct"] / ax["total"]) * 100.0, 1) if ax["total"] else 0.0

    pending_reviews = sum(1 for e in err_entries if e.review_stage != "concluido")

    return {
        "has_data": total_attempts > 0 or len(sim_attempts) > 0 or len(rehearsals) > 0,
        "exam_id": str(resolved_exam_id),
        "total_question_attempts": total_attempts,
        "correct_question_attempts": correct_attempts,
        "overall_accuracy_pct": round((correct_attempts / total_attempts) * 100.0, 1) if total_attempts else None,
        "error_breakdown": {
            "erro_conceitual": conceptual_errors,
            "erro_combinatorio": combinatorial_errors,
            "total_errors_logged": len(err_entries),
            "pending_reviews": pending_reviews,
        },
        "accuracy_by_axis": sorted(by_axis.values(), key=lambda x: x["axis_code"]),
        "simulations_completed": [
            {
                "attempt_id": str(sa.id),
                "title": s.title,
                "score_0_10": sa.total_score,
                "correct_count": sa.correct_count,
                "incorrect_count": sa.incorrect_count,
                "created_at": sa.created_at.isoformat() if sa.created_at else None,
            }
            for sa, s in sim_attempts
        ],
        "didactic_rehearsals_count": len(rehearsals),
        "open_documentary_gaps_count": len(gaps),
    }


class EnrollContestRequest(BaseModel):
    set_as_primary: bool = False


class GenerateAIQuestionsRequest(BaseModel):
    exam_id: Optional[UUID] = None
    quantity: int = Field(default=2, ge=1, le=5)
    question_format: str = Field(default="multipla_escolha_5")
    axis_code: Optional[str] = None


@router.get("/contests")
async def list_intelligence_contests(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista todos os concursos com perfil no MOY Intelligence Engine para alternância segura de contexto."""
    profs = (
        await db.execute(
            select(ContestIntelligenceProfile)
            .where(ContestIntelligenceProfile.is_synthetic_fixture == False)  # noqa: E712
            .order_by(desc(ContestIntelligenceProfile.created_at))
        )
    ).scalars().all()
    return {
        "total": len(profs),
        "contests": [
            {
                "exam_id": str(p.exam_id),
                "profile_id": str(p.id),
                "institution": p.institution,
                "edital_number": p.edital_number,
                "cargo": p.cargo,
                "area": p.area,
                "status": p.status,
                "requires_didactic_exam": p.requires_didactic_exam,
                "requires_discursive_exam": p.requires_discursive_exam,
            }
            for p in profs
        ],
    }


@router.post("/contests/{exam_id}/enroll")
async def enroll_student_in_contest(
    exam_id: UUID,
    payload: EnrollContestRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Vincula um estudante a um concurso já aprovado SEM alterar dados compartilhados."""
    profile = (
        await db.execute(select(ContestIntelligenceProfile).where(ContestIntelligenceProfile.exam_id == exam_id))
    ).scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Concurso não encontrado no MOY Intelligence Engine.")

    existing = (
        await db.execute(select(UserExam).where(UserExam.user_id == current_user.id, UserExam.exam_id == exam_id))
    ).scalar_one_or_none()
    if payload.set_as_primary:
        others = (await db.execute(select(UserExam).where(UserExam.user_id == current_user.id))).scalars().all()
        for o in others:
            o.is_primary = False
    if not existing:
        db.add(UserExam(user_id=current_user.id, exam_id=exam_id, position_id=profile.position_id, is_primary=payload.set_as_primary))
    elif payload.set_as_primary:
        existing.is_primary = True
    await db.commit()
    return {"enrolled": True, "exam_id": str(exam_id), "set_as_primary": payload.set_as_primary}


@router.post("/questions/generate-ai")
async def generate_ai_questions_endpoint(
    payload: GenerateAIQuestionsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Geração REAL de questões inéditas com deduplicação BGE-M3 e validação adversarial em 5 dimensões."""
    async with entitlement_service.quota_reservation(
        db, current_user, "banca_dna_generations_per_month", increment=payload.quantity
    ):
        resolved_exam_id = await _resolve_active_exam_id(db, current_user, payload.exam_id)
        if not resolved_exam_id:
            raise HTTPException(status_code=400, detail="Nenhum concurso ativo selecionado.")
        try:
            return await generate_new_ai_questions(
                db,
                commit=False,  # Persist with the quota reservation.
                exam_id=resolved_exam_id,
                quantity=payload.quantity,
                question_format=payload.question_format,
                axis_code=payload.axis_code,
                generated_by_user_id=current_user.id,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))


@router.get("/control-center/summary")
async def get_control_center_integration_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_user("academic:read")),
):
    """Contrato de integração somente leitura para o MOY Control Center (ADMIN-ONLY)."""
    if current_user.role != UserRoleEnum.ADMIN:
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores do MOY Control Center.")

    profiles_count = (await db.execute(select(func.count(ContestIntelligenceProfile.id)))).scalar_one()
    questions_total = (await db.execute(select(func.count(Question.id)))).scalar_one()
    questions_ai = (await db.execute(select(func.count(Question.id)).where(Question.is_ai_generated == True))).scalar_one()  # noqa: E712
    val_approved = (await db.execute(select(func.count(AdversarialValidationLog.id)).where(AdversarialValidationLog.verdict == "approved"))).scalar_one()
    val_blocked = (await db.execute(select(func.count(AdversarialValidationLog.id)).where(AdversarialValidationLog.verdict == "blocked"))).scalar_one()
    gaps_open = (await db.execute(select(func.count(DocumentaryGap.id)).where(DocumentaryGap.is_resolved == False))).scalar_one()  # noqa: E712
    bib_sources = (await db.execute(select(func.count(BibliographySource.id)))).scalar_one()

    return {
        "contract_version": "1.0",
        "profiles_count": profiles_count,
        "questions_total": questions_total,
        "questions_ai_generated": questions_ai,
        "validations_approved": val_approved,
        "validations_blocked": val_blocked,
        "open_documentary_gaps": gaps_open,
        "bibliography_sources": bib_sources,
        "ai_matrix": get_ai_ecosystem_matrix(),
    }
