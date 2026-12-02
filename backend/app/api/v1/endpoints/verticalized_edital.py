from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import StudentTopicMastery, StudyPlan, StudyPlanItem
from app.models.exam import Discipline, Exam, Topic
from app.models.user import User

router = APIRouter()


@router.get("/verticalized")
async def get_verticalized_edital(
    exam_id: Optional[UUID] = Query(None, description="ID do concurso (opcional; usa o plano ativo por padrão)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Edital Verticalizado Vivo:
    Retorna todas as disciplinas e tópicos do concurso ativo cruzados com:
    - Cobertura no cronograma (sessões agendadas e concluídas)
    - Domínio real do aluno (StudentTopicMastery: acurácia e score)
    """
    active_plan = None
    target_exam_id = exam_id

    if not target_exam_id:
        plan_res = await db.execute(
            select(StudyPlan)
            .where(StudyPlan.user_id == current_user.id, StudyPlan.is_active == True)  # noqa: E712
            .order_by(StudyPlan.created_at.desc())
            .limit(1)
        )
        active_plan = plan_res.scalar_one_or_none()
        if active_plan:
            target_exam_id = active_plan.exam_id
        else:
            # Fallback para o concurso mais recente do usuário
            exam_res = await db.execute(
                select(Exam).order_by(Exam.created_at.desc()).limit(1)
            )
            fallback_exam = exam_res.scalar_one_or_none()
            if fallback_exam:
                target_exam_id = fallback_exam.id

    if not target_exam_id:
        return {
            "exam": None,
            "summary": {
                "total_topics": 0,
                "scheduled_topics": 0,
                "completed_topics": 0,
                "mastered_topics": 0,
                "coverage_pct": 0.0,
            },
            "disciplines": [],
        }

    exam_res = await db.execute(select(Exam).where(Exam.id == target_exam_id))
    exam = exam_res.scalar_one_or_none()
    if not exam:
        return {
            "exam": None,
            "summary": {
                "total_topics": 0,
                "scheduled_topics": 0,
                "completed_topics": 0,
                "mastered_topics": 0,
                "coverage_pct": 0.0,
            },
            "disciplines": [],
        }

    disc_res = await db.execute(
        select(Discipline).where(Discipline.exam_id == exam.id).order_by(Discipline.weight.desc(), Discipline.name.asc())
    )
    disciplines = disc_res.scalars().all()
    disc_ids = [d.id for d in disciplines]

    topics_by_disc = {d.id: [] for d in disciplines}
    all_topic_ids = []
    if disc_ids:
        t_res = await db.execute(
            select(Topic).where(Topic.discipline_id.in_(disc_ids)).order_by(Topic.name.asc())
        )
        for t in t_res.scalars().all():
            topics_by_disc.setdefault(t.discipline_id, []).append(t)
            all_topic_ids.append(t.id)

    # Mastery map
    mastery_map = {}
    if all_topic_ids:
        m_res = await db.execute(
            select(StudentTopicMastery).where(
                StudentTopicMastery.user_id == current_user.id,
                StudentTopicMastery.topic_id.in_(all_topic_ids),
            )
        )
        for m in m_res.scalars().all():
            mastery_map[m.topic_id] = m

    # StudyPlanItem map
    plan_items_by_topic = {}
    if active_plan:
        pi_res = await db.execute(
            select(StudyPlanItem).where(StudyPlanItem.study_plan_id == active_plan.id)
        )
        for item in pi_res.scalars().all():
            if item.topic_id:
                plan_items_by_topic.setdefault(item.topic_id, []).append(item)

    total_topics = 0
    scheduled_topics = 0
    completed_topics = 0
    mastered_topics = 0
    serialized_disciplines = []

    for d in disciplines:
        d_topics = topics_by_disc.get(d.id, [])
        t_list = []
        d_completed = 0
        for t in d_topics:
            total_topics += 1
            m = mastery_map.get(t.id)
            p_items = plan_items_by_topic.get(t.id, [])
            is_scheduled = len(p_items) > 0
            is_completed = any(pi.is_completed for pi in p_items)
            mastery_score = round(float(m.mastery_score), 1) if m else 0.0
            attempted = int(m.total_questions_attempted) if m else 0
            correct = int(m.correct_questions_count) if m else 0

            if is_scheduled:
                scheduled_topics += 1
            if is_completed:
                completed_topics += 1
                d_completed += 1
            if mastery_score >= 80.0:
                mastered_topics += 1

            status_tag = "mastered" if mastery_score >= 80.0 else (
                "attention" if (attempted > 0 and mastery_score < 60.0) else (
                    "in_progress" if (is_scheduled or attempted > 0) else "unstudied"
                )
            )
            t_list.append(
                {
                    "id": str(t.id),
                    "name": t.name,
                    "is_scheduled": is_scheduled,
                    "is_completed": is_completed,
                    "mastery_score": mastery_score,
                    "questions_attempted": attempted,
                    "questions_correct": correct,
                    "status": status_tag,
                }
            )

        serialized_disciplines.append(
            {
                "id": str(d.id),
                "name": d.name,
                "weight": float(d.weight) if d.weight else 1.0,
                "total_topics": len(d_topics),
                "completed_topics": d_completed,
                "topics": t_list,
            }
        )

    coverage_pct = round((scheduled_topics / total_topics) * 100, 1) if total_topics > 0 else 0.0

    return {
        "exam": {
            "id": str(exam.id),
            "title": exam.title,
            "organization": getattr(exam, "organization", None),
            "year": getattr(exam, "year", None),
        },
        "summary": {
            "total_topics": total_topics,
            "scheduled_topics": scheduled_topics,
            "completed_topics": completed_topics,
            "mastered_topics": mastered_topics,
            "coverage_pct": coverage_pct,
        },
        "disciplines": serialized_disciplines,
    }
