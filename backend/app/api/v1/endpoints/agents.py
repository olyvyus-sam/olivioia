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

router = APIRouter()


class AgentExecuteRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=2000, description="Dúvida ou comando para o time de agentes")
    preferred_agent: Optional[str] = Field(default=None, description="'coach', 'examiner' ou 'scholar'")
    context: Optional[str] = Field(default=None, description="Contexto adicional opcional")
    exam_id: Optional[uuid.UUID] = Field(default=None, description="ID do concurso selecionado")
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
                "board_name": ex.board.name if ex.board else "LEGALLE CONCURSOS",
                "disciplines": disc_list,
            }
        )

    # Identifica o concurso e cargo prioritário do aluno
    active_ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id, UserExam.is_primary == True)
        .options(selectinload(UserExam.position))
    )
    active_ue = (await db.execute(active_ue_stmt)).scalars().first()
    
    selected_target = exams_out[0]
    active_position_dict = None

    if active_ue:
        for eo in exams_out:
            if eo["id"] == str(active_ue.exam_id):
                selected_target = eo
                break
        if active_ue.position:
            active_position_dict = {
                "id": str(active_ue.position.id),
                "title": active_ue.position.title,
                "education_level": active_ue.position.education_level,
                "salary_raw": active_ue.position.salary_raw,
            }

    return {
        "exam": {
            "id": selected_target["id"],
            "title": selected_target["title"],
            "organization": selected_target["organization"],
            "year": selected_target["year"],
            "board_name": selected_target["board_name"],
            "active_position": active_position_dict,
        },
        "disciplines": selected_target["disciplines"],
        "exams": exams_out,
        "active_position": active_position_dict,
    }


@router.post("/execute", response_model=AgentExecuteResponse)
async def execute_agent_task(
    payload: AgentExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Any:
    await access_control_service.enforce_active_access(db, current_user)
    try:
        result = await agent_orchestrator.execute_task(
            query=payload.query,
            preferred_agent=payload.preferred_agent,
            context=payload.context,
            user_id=str(current_user.id),
            db=db,
            discipline_id=payload.discipline_id,
            topic_id=payload.topic_id,
            action_mode=payload.action_mode,
        )
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Falha na orquestração dos agentes: {str(e)}",
        )
