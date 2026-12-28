from typing import Any, Dict, List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.catalog import UserExam
from app.models.exam import Discipline, Exam, ExamNotice, ExamPosition, ExamBoard
from app.models.user import User
from app.services.access_control import access_control_service
from app.services.agent_orchestrator import agent_orchestrator
from app.services.entitlement_service import entitlement_service

router = APIRouter()


class AgentExecuteRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=2000, description="Dúvida ou comando para o time de agentes")
    preferred_agent: Optional[str] = Field(default=None, description="'coach', 'examiner' ou 'scholar'")
    context: Optional[str] = Field(default=None, description="Contexto adicional opcional")
    exam_id: Optional[uuid.UUID] = Field(default=None, description="ID do concurso selecionado")
    position_id: Optional[uuid.UUID] = None
    notice_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = Field(default=None, description="ID da disciplina do edital")
    topic_id: Optional[uuid.UUID] = Field(default=None, description="ID do tópico do edital")
    action_mode: Optional[str] = Field(
        default=None,
        description="'explain_and_summarize' | 'generate_questions' | 'generate_flashcards' | 'schedule_blocks'",
    )


class AgentExecuteResponse(BaseModel):
    agent_id: str
    agent_name: str
    agent_role: str
    query: str
    response: str
    tool_calls: List[Dict[str, Any]]
    tools_count: int
    created_artifacts: Dict[str, Any] = Field(default_factory=dict)


@router.get("/", response_model=List[Dict[str, Any]])
async def list_agents(
    current_user: User = Depends(get_current_user),
) -> Any:
    return agent_orchestrator.list_available_agents()


@router.get("/workspace-context")
async def get_agent_workspace_context(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Any:
    """Retorna todos os concursos ativos com suas bancas, disciplinas e tópicos para o seletor em /agentes."""
    stmt = (
        select(Exam)
        .where(Exam.is_active == True)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
        )
        .order_by(Exam.created_at.asc())
    )
    exams = (await db.execute(stmt)).scalars().all()
    if not exams:
        return {"exam": None, "disciplines": [], "exams": []}

    exams_out = []
    for ex in exams:
        disc_list = []
        for notice in ex.notices:
            for d in sorted(notice.disciplines, key=lambda x: x.order_index):
                topics_out = [
                    {"id": str(t.id), "title": t.title, "order_index": t.order_index}
                    for t in sorted(d.topics, key=lambda x: x.order_index)
                ]
                disc_list.append(
                    {
                        "id": str(d.id),
                        "name": d.name,
                        "weight": d.weight,
                        "topics": topics_out,
                    }
                )
        exams_out.append(
            {
                "id": str(ex.id),
                "title": ex.title,
                "organization": ex.organization,
                "year": ex.year,
                "board_name": ex.board.name if ex.board else "Banca não informada",
                "disciplines": disc_list,
            }
        )

    # Identifica o concurso e cargo prioritário do aluno (nunca adota concurso do catálogo sem vínculo ativo)
    active_ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id, UserExam.is_primary == True)
        .options(selectinload(UserExam.position))
    )
    active_ue = (await db.execute(active_ue_stmt)).scalars().first()

    if not active_ue:
        return {
            "exam": None,
            "disciplines": [],
            "exams": exams_out,
            "active_position": None,
            "context_source": "free_mode",
        }

    selected_target = None
    for eo in exams_out:
        if eo["id"] == str(active_ue.exam_id):
            selected_target = eo
            break

    if not selected_target:
        return {
            "exam": None,
            "disciplines": [],
            "exams": exams_out,
            "active_position": None,
            "context_source": "free_mode",
        }

    active_position_dict = None
    scoped_disciplines = []
    if active_ue.position:
        from app.api.v1.endpoints.context import _position_context_fields
        from app.services.ssot_engine import get_latest_ssot_snapshot
        active_position_dict = _position_context_fields(active_ue.position)
        snap = await get_latest_ssot_snapshot(
            db, active_ue.exam_id, position_id=active_ue.position.id, auto_compute=False
        )
        if snap and snap.get("has_validated_syllabus"):
            for vd in ((snap.get("official_facts") or {}).get("validated_disciplines") or []):
                scoped_disciplines.append(
                    {
                        "id": str(vd["id"]),
                        "name": vd["name"],
                        "weight": float(vd.get("weight") or 1.0),
                        "topics": [
                            {"id": str(t["id"]), "title": t.get("title") or "", "order_index": idx}
                            for idx, t in enumerate(vd.get("topics") or [])
                        ],
                    }
                )

    return {
        "exam": {
            "id": selected_target["id"],
            "title": selected_target["title"],
            "organization": selected_target["organization"],
            "year": selected_target["year"],
            "board_name": selected_target["board_name"],
            "active_position": active_position_dict,
        },
        "disciplines": scoped_disciplines,
        "exams": exams_out,
        "active_position": active_position_dict,
        "context_source": "active_exam",
    }


@router.post("/execute", response_model=AgentExecuteResponse)
async def execute_agent_task(
    payload: AgentExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Any:
    await access_control_service.enforce_active_access(db, current_user)
    if (payload.action_mode or "").strip().lower() in ("generate_mindmap", "mind_map"):
        await entitlement_service.enforce_feature(db, current_user, "mind_maps")
    exam_id = payload.exam_id
    position_id = payload.position_id
    if exam_id is None:
        enrollment = (
            await db.execute(
                select(UserExam).where(UserExam.user_id == current_user.id)
                .order_by(UserExam.is_primary.desc(), UserExam.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if enrollment:
            exam_id = enrollment.exam_id
            position_id = position_id or enrollment.position_id

    discipline_id = payload.discipline_id
    official_topic = None
    snapshot_id = None
    snapshot = None
    action_mode = payload.action_mode
    if exam_id is not None:
        from app.services.ssot_engine import enforce_module_readiness

        module_key = {
            "generate_questions": "questoes_contextuais",
            "generate_flashcards": "flashcards_edital",
            "schedule_blocks": "cronograma",
            "generate_mindmap": "mapas_mentais",
            "mind_map": "mapas_mentais",
            "generate_summary": "resumos_edital",
        }.get(action_mode, "tutor_virtual")
        snapshot = await enforce_module_readiness(
            db, exam_id, module_key, position_id=position_id, notice_id=payload.notice_id,
            user_id=current_user.id,
        )
        position_id = uuid.UUID(snapshot["position_id"])
        notice_id = uuid.UUID(snapshot["notice_id"])
        snapshot_id = uuid.UUID(snapshot["snapshot_id"])
        topics = [
            (discipline, topic)
            for discipline in snapshot["official_facts"].get("validated_disciplines", [])
            if discipline_id is None or discipline["id"] == str(discipline_id)
            for topic in discipline["topics"]
            if topic.get("validation_status") == "VALIDATED"
        ]
        if payload.topic_id is not None:
            match = next((pair for pair in topics if pair[1]["id"] == str(payload.topic_id)), None)
            if match is None:
                raise HTTPException(
                    status_code=422,
                    detail={"code": "SYLLABUS_PENDING_VALIDATION", "message": "Selecione um tópico validado para este cargo e edital."},
                )
            discipline, official_topic = match
            discipline_id = uuid.UUID(discipline["id"])
        else:
            return AgentExecuteResponse(
                agent_id="scholar",
                agent_name="Tutor Virtual",
                agent_role="Orientação de estudo",
                query=payload.query,
                response=(
                    "Selecione um tópico validado deste edital para continuar."
                    if topics else "O conteúdo oficial deste cargo aguarda validação. Confira os documentos do seu concurso."
                ),
                tool_calls=[],
                tools_count=0,
            )
        action_mode = action_mode or "explain_and_summarize"
    try:
        result = await agent_orchestrator.execute_task(
            query=payload.query,
            preferred_agent=payload.preferred_agent,
            context=payload.context,
            user_id=str(current_user.id),
            db=db,
            discipline_id=discipline_id,
            topic_id=payload.topic_id,
            action_mode=action_mode,
            exam_id=exam_id,
            official_topic=official_topic,
            position_id=position_id,
            notice_id=notice_id,
            ssot_snapshot_id=snapshot_id,
            ssot_snapshot=snapshot,
        )
        return result
    except Exception as error:
        from app.services.question_generator import QuestionGenerationInvalid, QuestionProviderUnavailable
        from app.services.evidence_validation import QuestionReviewInternalError, QuestionReviewTimeout, QuestionReviewUnavailable
        if isinstance(error, (QuestionProviderUnavailable, QuestionReviewTimeout, QuestionReviewUnavailable)):
            raise HTTPException(status_code=503, detail={
                "code": "QUESTION_PROVIDER_UNAVAILABLE",
                "message": "Não foi possível validar esta questão agora. Tente novamente em alguns instantes.",
            }) from error
        if isinstance(error, QuestionGenerationInvalid):
            raise HTTPException(status_code=422, detail={
                "code": "QUESTION_VALIDATION_FAILED",
                "message": "O conteúdo gerado não passou pela validação e não foi disponibilizado.",
            }) from error
        if isinstance(error, QuestionReviewInternalError):
            raise HTTPException(status_code=500, detail={
                "code": "QUESTION_REVIEW_INTERNAL_ERROR",
                "message": "Não foi possível validar esta questão agora. Tente novamente mais tarde.",
            }) from error
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível concluir esta solicitação agora.",
        ) from error
