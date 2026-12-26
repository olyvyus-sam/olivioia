from datetime import date, datetime, timezone
import logging
from typing import Any, Dict, List, Optional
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
    """Gera um cronograma adaptativo de estudos com idempotência, pesos comprovados e preservação em retificação."""
    query_exam = select(Exam).where(Exam.id == payload.exam_id)
    res_exam = await db.execute(query_exam)
    exam = res_exam.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado.")

    from app.services.ssot_engine import enforce_module_readiness
    ssot_snapshot = await enforce_module_readiness(
        db,
        payload.exam_id,
        "cronograma",
        position_id=payload.position_id,
        notice_id=payload.notice_id,
        user_id=current_user.id,
    )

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

    weights_set = {round(float(d.get("weight", 1.0)), 2) for d in disciplines_data}
    weight_distribution_mode = "official_weights" if len(weights_set) > 1 else "moy_balanced"

    position_id = UUID(ssot_snapshot["position_id"])
    notice_id = UUID(ssot_snapshot["notice_id"])
    snapshot_id = UUID(ssot_snapshot["snapshot_id"])

    # 1. Idempotência: se já existe plano ativo idêntico para este mesmo snapshot/cargo/configuração,
    #    reutiliza sem criar duplicata (protege contra duplo clique, recarga e nova tentativa).
    existing_same_q = (
        select(StudyPlan)
        .where(
            StudyPlan.user_id == current_user.id,
            StudyPlan.exam_id == payload.exam_id,
            StudyPlan.position_id == position_id,
            StudyPlan.notice_id == notice_id,
            StudyPlan.ssot_snapshot_id == snapshot_id,
            StudyPlan.is_active.is_(True),
        )
        .options(selectinload(StudyPlan.items))
        .order_by(StudyPlan.created_at.desc())
    )
    existing_same = (await db.execute(existing_same_q)).scalars().first()
    if (
        existing_same is not None
        and abs(float(existing_same.hours_per_day) - float(payload.hours_per_day)) < 0.01
        and int(existing_same.days_per_week) == int(payload.days_per_week)
        and existing_same.target_date == payload.target_date
    ):
        return StudyPlanResponse.model_validate(existing_same).model_copy(
            update={
                "weight_distribution_mode": weight_distribution_mode,
                "experience_level": payload.experience_level,
                "idempotent_reused": True,
            }
        )

    # 2. Preserva sessões já concluídas de planos anteriores do mesmo concurso+cargo (ex.: após retificação)
    prev_plans_q = (
        select(StudyPlan)
        .where(
            StudyPlan.user_id == current_user.id,
            StudyPlan.exam_id == payload.exam_id,
            StudyPlan.position_id == position_id,
            StudyPlan.is_active.is_(True),
        )
        .options(selectinload(StudyPlan.items))
    )
    prev_plans = (await db.execute(prev_plans_q)).scalars().all()
    preserved_completed_items = []
    for p in prev_plans:
        p.is_active = False
        if payload.preserve_completed_on_rectification:
            for it in p.items:
                if it.is_completed or it.status == "completed":
                    preserved_completed_items.append(it)

    # Gera a grade adaptativa para sessões futuras
    generated_schedule = study_planner_service.generate_schedule(
        exam_title=exam.title,
        disciplines_data=disciplines_data,
        hours_per_day=payload.hours_per_day,
        days_per_week=payload.days_per_week,
        target_date=payload.target_date or (exam.exam_date if hasattr(exam, "exam_date") else None),
        experience_level=payload.experience_level,
    )

    new_plan = StudyPlan(
        user_id=current_user.id,
        exam_id=payload.exam_id,
        position_id=position_id,
        notice_id=notice_id,
        ssot_snapshot_id=snapshot_id,
        title=payload.title,
        hours_per_day=payload.hours_per_day,
        days_per_week=payload.days_per_week,
        target_date=payload.target_date,
        is_active=True,
    )
    db.add(new_plan)
    await db.flush()

    # Reinsere sessões concluídas preservadas antes das futuras (garante continuidade pós-retificação)
    for old_it in preserved_completed_items:
        db.add(
            StudyPlanItem(
                study_plan_id=new_plan.id,
                discipline_id=old_it.discipline_id,
                topic_id=old_it.topic_id,
                title=old_it.title,
                item_type=old_it.item_type,
                target_date=old_it.target_date,
                allocated_minutes=old_it.allocated_minutes,
                study_seconds=old_it.study_seconds,
                is_completed=True,
                completed_at=old_it.completed_at,
                started_at=old_it.started_at,
                status="completed",
                discipline_name=old_it.discipline_name,
                topic_title=old_it.topic_title,
                topic_studied=old_it.topic_studied,
                notes=old_it.notes,
            )
        )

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

    q_full = (
        select(StudyPlan)
        .where(StudyPlan.id == new_plan.id)
        .options(selectinload(StudyPlan.items))
    )
    res_full = await db.execute(q_full)
    full_plan = res_full.scalar_one()
    return StudyPlanResponse.model_validate(full_plan).model_copy(
        update={
            "weight_distribution_mode": weight_distribution_mode,
            "experience_level": payload.experience_level,
            "preserved_completed_sessions": len(preserved_completed_items),
            "idempotent_reused": False,
        }
    )


@router.get("/overview")
async def get_study_plans_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Resumo consolidado para o Dashboard: sessões em andamento (Continue de onde você parou) e lista Todos os Meus Concursos com cargo obrigatório."""
    from app.models.catalog import UserExam
    from app.models.exam import ExamBoard, ExamPosition
    from app.services.ssot_engine import get_enrolled_snapshot

    today = date.today()
    ue_rows = (await db.execute(
        select(UserExam)
        .where(UserExam.user_id == current_user.id)
        .order_by(UserExam.is_primary.desc(), UserExam.created_at.desc())
    )).scalars().all()

    in_progress_sessions: List[Dict[str, Any]] = []
    my_exams_overview: List[Dict[str, Any]] = []

    for ue in ue_rows:
        exam = (await db.execute(select(Exam).where(Exam.id == ue.exam_id))).scalar_one_or_none()
        if not exam:
            continue
        board = (await db.execute(select(ExamBoard).where(ExamBoard.id == exam.board_id))).scalar_one_or_none() if exam.board_id else None
        pos = (await db.execute(select(ExamPosition).where(ExamPosition.id == ue.position_id))).scalar_one_or_none() if ue.position_id else None

        position_label = None
        if pos:
            pos_title = (pos.title or "").strip()
            pos_area = (pos.area or "").strip()
            if pos_area and pos_area.lower() not in pos_title.lower():
                position_label = f"{pos_title} — {pos_area}"
            else:
                position_label = pos_title or pos_area
        if not position_label:
            position_label = "Cargo pendente de seleção"

        snapshot = await get_enrolled_snapshot(db, current_user.id, exam.id)
        has_validated_syllabus = bool(snapshot and snapshot.get("readiness_matrix", {}).get("cronograma", {}).get("allowed"))

        plan_q = (
            select(StudyPlan)
            .where(
                StudyPlan.user_id == current_user.id,
                StudyPlan.exam_id == exam.id,
                StudyPlan.is_active.is_(True),
            )
            .options(selectinload(StudyPlan.items))
            .order_by(StudyPlan.created_at.desc())
        )
        active_plan = (await db.execute(plan_q)).scalars().first()

        items = sorted(active_plan.items, key=lambda x: (x.target_date, x.created_at)) if active_plan else []
        total_sessions = len(items)
        completed_sessions = sum(1 for it in items if it.is_completed or it.status == "completed")
        progress_percent = int(round((completed_sessions / total_sessions) * 100)) if total_sessions > 0 else 0

        # Sessão em andamento ou próxima pendente
        resume_item = next((it for it in items if it.status in ("in_progress", "paused") and not it.is_completed), None)
        if not resume_item:
            resume_item = next((it for it in items if not it.is_completed and it.status != "completed"), None)

        for it in items:
            if it.status in ("in_progress", "paused") and not it.is_completed:
                elapsed_min = int((it.study_seconds or 0) // 60)
                alloc = max(1, int(it.allocated_minutes or 30))
                pct = min(99, int(round((elapsed_min / alloc) * 100)))
                in_progress_sessions.append({
                    "session_id": str(it.id),
                    "title": it.discipline_name or it.title,
                    "topic_title": it.topic_title or it.title,
                    "exam_id": str(exam.id),
                    "exam_title": exam.title,
                    "position_label": position_label,
                    "status": it.status,
                    "elapsed_minutes": elapsed_min,
                    "allocated_minutes": alloc,
                    "progress_percent": pct,
                })

        # Classificação honesta da data do concurso
        exam_date_val = getattr(exam, "test_date", None) or getattr(exam, "exam_date", None)
        if exam_date_val is None and active_plan and active_plan.target_date:
            exam_date_val = active_plan.target_date
        if isinstance(exam_date_val, datetime):
            exam_date_val = exam_date_val.date()

        if exam_date_val:
            if exam_date_val < today:
                date_status = "historical"
                fmt_date = exam_date_val.strftime("%d/%m/%Y")
                date_label = f"Edital histórico ({fmt_date})"
            else:
                date_status = "confirmed"
                date_label = exam_date_val.strftime("%d/%m/%Y")
        else:
            date_status = "pending"
            date_label = "Data pendente no edital"

        my_exams_overview.append({
            "exam_id": str(exam.id),
            "exam_title": exam.title,
            "organization": exam.organization,
            "position_id": str(ue.position_id) if ue.position_id else None,
            "position_label": position_label,
            "board_name": board.name if board else "Banca não informada",
            "date_status": date_status,
            "exam_date": exam_date_val.isoformat() if exam_date_val else None,
            "date_label": date_label,
            "has_validated_syllabus": has_validated_syllabus,
            "active_plan_id": str(active_plan.id) if active_plan else None,
            "completed_sessions": completed_sessions,
            "total_sessions": total_sessions,
            "progress_percent": progress_percent,
            "hours_per_week": round(float(active_plan.hours_per_day) * int(active_plan.days_per_week), 1) if active_plan else None,
            "resume_session_id": str(resume_item.id) if resume_item else None,
            "is_primary": bool(ue.is_primary),
        })

    # Se não houver sessão explícita em andamento, sugere a próxima sessão utilizável do concurso primário
    if not in_progress_sessions:
        for ov in my_exams_overview:
            if ov["resume_session_id"]:
                plan_item = (await db.execute(select(StudyPlanItem).where(StudyPlanItem.id == UUID(ov["resume_session_id"])))).scalar_one_or_none()
                if plan_item:
                    in_progress_sessions.append({
                        "session_id": str(plan_item.id),
                        "title": plan_item.discipline_name or plan_item.title,
                        "topic_title": plan_item.topic_title or plan_item.title,
                        "exam_id": ov["exam_id"],
                        "exam_title": ov["exam_title"],
                        "position_label": ov["position_label"],
                        "status": plan_item.status or "pending",
                        "elapsed_minutes": int((plan_item.study_seconds or 0) // 60),
                        "allocated_minutes": int(plan_item.allocated_minutes or 60),
                        "progress_percent": 0,
                    })
                    break

    return {
        "in_progress_sessions": in_progress_sessions[:4],
        "my_exams_overview": my_exams_overview,
    }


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
