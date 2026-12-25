from datetime import date, datetime, timezone
import logging
from typing import Any, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import StudyPlan, StudyPlanItem
from app.models.exam import Exam, ExamNotice, Topic
from app.models.user import User
from app.schemas.adaptive import (
    StudyPlanCreate,
    StudyPlanItemResponse,
    StudyPlanResponse,
)
from app.services.study_planner import study_planner_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/generate", response_model=StudyPlanResponse, status_code=status.HTTP_201_CREATED)
async def generate_study_plan(
    payload: StudyPlanCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Gera um cronograma adaptativo de estudos com intercalação de matérias."""
    # Busca o concurso e as disciplinas cadastradas
    query_exam = select(Exam).where(Exam.id == payload.exam_id)
    res_exam = await db.execute(query_exam)
    exam = res_exam.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado.")

    # CAMADA CENTRAL DE AUTORIZAÇÃO FUNCIONAL (SSOT FAIL-CLOSED POR CARGO E VERSÃO)
    from app.services.ssot_engine import enforce_module_readiness
    ssot_snapshot = await enforce_module_readiness(
        db,
        payload.exam_id,
        "cronograma",
        position_id=payload.position_id,
        notice_id=payload.notice_id,
        user_id=current_user.id,
    )

    # Isolamento estrito por cargo validado na SSOT (NC-01)
    disciplines_data = [
        {
            "id": discipline["id"],
            "name": discipline["name"],
            "weight": discipline["weight"],
            "topics": [
                {"id": topic.get("id"), "title": topic["title"]} for topic in discipline["topics"]
                if topic.get("validation_status") == "VALIDATED"
            ],
        }
        for discipline in ssot_snapshot["official_facts"]["validated_disciplines"]
    ]
    disciplines_data = [discipline for discipline in disciplines_data if discipline["topics"]]
    if not disciplines_data:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "SYLLABUS_PENDING_VALIDATION", "message": "Não há tópicos validados para este cargo e edital."},
        )

    position_id = UUID(ssot_snapshot["position_id"])
    notice_id = UUID(ssot_snapshot["notice_id"])
    # Desativa qualquer plano ativo anterior do aluno para este concurso
    update_q = select(StudyPlan).where(
        StudyPlan.user_id == current_user.id,
        StudyPlan.exam_id == payload.exam_id,
        StudyPlan.position_id == position_id,
        StudyPlan.notice_id == notice_id,
        StudyPlan.is_active == True,
    )
    res_active = await db.execute(update_q)
    for p in res_active.scalars().all():
        p.is_active = False

    # Gera a grade adaptativa
    generated_schedule = study_planner_service.generate_schedule(
        exam_title=exam.title,
        disciplines_data=disciplines_data,
        hours_per_day=payload.hours_per_day,
        days_per_week=payload.days_per_week,
        target_date=payload.target_date or (exam.exam_date if hasattr(exam, "exam_date") else None),
    )

    # Cria o StudyPlan e os itens
    new_plan = StudyPlan(
        user_id=current_user.id,
        exam_id=payload.exam_id,
        position_id=position_id,
        notice_id=notice_id,
        ssot_snapshot_id=UUID(ssot_snapshot["snapshot_id"]),
        title=payload.title,
        hours_per_day=payload.hours_per_day,
        days_per_week=payload.days_per_week,
        target_date=payload.target_date,
        is_active=True,
    )
    db.add(new_plan)
    await db.flush()

    for item in generated_schedule:
        disc_id = UUID(item["discipline_id"]) if item.get("discipline_id") else None
        top_id = UUID(str(item["topic_id"])) if item.get("topic_id") else None
        plan_item = StudyPlanItem(
            study_plan_id=new_plan.id,
            discipline_id=disc_id,
            topic_id=top_id,
            title=item["title"],
            item_type=item["item_type"],
            target_date=item["target_date"],
            allocated_minutes=item["allocated_minutes"],
            is_completed=False,
            status="pending",
            discipline_name=item.get("discipline_name"),
            topic_title=item.get("topic_name"),
        )
        db.add(plan_item)

    await db.commit()
    await db.refresh(new_plan)

    # Carrega com itens
    q_full = (
        select(StudyPlan)
        .where(StudyPlan.id == new_plan.id)
        .options(selectinload(StudyPlan.items))
    )
    res_full = await db.execute(q_full)
    return res_full.scalar_one()


@router.get("/active", response_model=Optional[StudyPlanResponse])
async def get_active_study_plan(
    exam_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Retorna o plano de estudos ativo do aluno com os itens agendados."""
    from app.services.ssot_engine import get_enrolled_snapshot

    snapshot = await get_enrolled_snapshot(db, current_user.id, exam_id)
    if not snapshot or not snapshot["readiness_matrix"]["cronograma"]["allowed"]:
        return None
    query = (
        select(StudyPlan)
        .where(
            StudyPlan.user_id == current_user.id,
            StudyPlan.is_active.is_(True),
            StudyPlan.exam_id == UUID(snapshot["exam_id"]),
            StudyPlan.position_id == UUID(snapshot["position_id"]),
            StudyPlan.notice_id == UUID(snapshot["notice_id"]),
            StudyPlan.ssot_snapshot_id == UUID(snapshot["snapshot_id"]),
        )
        .options(selectinload(StudyPlan.items))
    )

    query = query.order_by(StudyPlan.created_at.desc())
    result = await db.execute(query)
    plan = result.scalars().first()
    return plan


@router.get("/history", response_model=List[StudyPlanResponse])
async def get_study_plan_history(
    exam_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.services.ssot_engine import get_enrolled_snapshot

    snapshot = await get_enrolled_snapshot(db, current_user.id, exam_id)
    current_snapshot = UUID(snapshot["snapshot_id"]) if snapshot else None
    plans = (await db.scalars(
        select(StudyPlan)
        .where(StudyPlan.user_id == current_user.id, StudyPlan.exam_id == exam_id)
        .options(selectinload(StudyPlan.items))
        .order_by(StudyPlan.created_at.desc())
    )).all()
    return [
        StudyPlanResponse.model_validate(plan).model_copy(update={
            "context_status": "current" if plan.ssot_snapshot_id is not None
            and plan.ssot_snapshot_id == current_snapshot else "historical",
        })
        for plan in plans
    ]


@router.patch("/items/{item_id}/toggle", response_model=StudyPlanItemResponse)
async def toggle_plan_item_status(
    item_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Alterna o status de uma tarefa entre concluída e pendente."""
    query = (
        select(StudyPlanItem)
        .join(StudyPlan)
        .where(StudyPlanItem.id == item_id, StudyPlan.user_id == current_user.id)
    )
    result = await db.execute(query)
    item = result.scalar_one_or_none()

    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item do plano não encontrado.")

    item.is_completed = not item.is_completed
    item.completed_at = datetime.now(timezone.utc) if item.is_completed else None
    item.status = "completed" if item.is_completed else "pending"

    await db.commit()
    await db.refresh(item)
    return item


@router.post("/{plan_id}/recalculate", response_model=StudyPlanResponse)
async def recalculate_study_plan(
    plan_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Rebalanceia tarefas atrasadas para dias futuros mantendo a coerência pedagógica."""
    query = (
        select(StudyPlan)
        .where(StudyPlan.id == plan_id, StudyPlan.user_id == current_user.id)
        .options(selectinload(StudyPlan.items))
    )
    result = await db.execute(query)
    plan = result.scalar_one_or_none()

    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plano de estudos não encontrado.")
    from app.services.ssot_engine import get_enrolled_snapshot

    snapshot = await get_enrolled_snapshot(db, current_user.id, plan.exam_id)
    if not snapshot or plan.ssot_snapshot_id != UUID(snapshot["snapshot_id"]):
        raise HTTPException(status_code=409, detail="Este plano pertence ao histórico de outro cargo ou versão.")

    today = date.today()
    items_raw = [
        {
            "id": it.id,
            "target_date": it.target_date,
            "is_completed": it.is_completed,
            "title": it.title,
            "allocated_minutes": it.allocated_minutes,
            "item_obj": it,
        }
        for it in plan.items
    ]

    reallocated = study_planner_service.recalculate_schedule(
        existing_items=items_raw,
        today=today,
        hours_per_day=plan.hours_per_day,
    )

    for item_data in reallocated:
        it_obj = item_data.get("item_obj")
        if it_obj:
            it_obj.target_date = item_data["target_date"]
            it_obj.title = item_data["title"]

    await db.commit()
    await db.refresh(plan)
    return plan
