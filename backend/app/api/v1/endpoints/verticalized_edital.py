from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints.auth import get_current_user
from app.api.v1.endpoints.context import (
    _position_context_fields,
    resolve_user_exam_context,
    resolve_valid_position_for_notice,
)
from app.core.database import get_db
from app.models.adaptive import StudentTopicMastery, StudyPlan, StudyPlanItem
from app.models.exam import Exam, ExamPosition
from app.models.user import User
from app.services.ssot_engine import get_latest_ssot_snapshot

router = APIRouter()


def _empty_verticalized(
    *,
    exam_dict: Optional[dict] = None,
    position_dict: Optional[dict] = None,
    has_validated_syllabus: bool = False,
    position_invalidated: bool = False,
    syllabus_message: Optional[str] = None,
) -> dict:
    return {
        "exam": exam_dict,
        "position": position_dict,
        "position_invalidated": position_invalidated,
        "has_validated_syllabus": has_validated_syllabus,
        "syllabus_message": syllabus_message,
        "summary": {
            "total_topics": 0,
            "scheduled_topics": 0,
            "completed_topics": 0,
            "mastered_topics": 0,
            "coverage_pct": 0.0,
        },
        "disciplines": [],
    }


@router.get("/verticalized")
async def get_verticalized_edital(
    exam_id: Optional[UUID] = Query(None, description="ID do concurso (opcional; usa o contexto primário ativo do aluno)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Edital Verticalizado Vivo:
    - Sem exam_id explícito: usa estritamente a regra canônica de contexto ativo (is_primary=True).
      Um concurso apenas salvo não se torna ativo por ser o mais recente.
    - Com exam_id explícito: respeita o vínculo daquele concurso sem alterar o primário da conta.
    - Valida que o cargo pertence ao concurso e à versão vigente do edital e segue elegível
      ANTES de consultar o snapshot SSOT. Nunca retorna position=None com has_validated_syllabus=True.
    """
    user_exam = await resolve_user_exam_context(db, current_user.id, exam_id=exam_id)

    if not user_exam:
        return _empty_verticalized(
            syllabus_message="Nenhum concurso ativo selecionado. Escolha seu concurso para visualizar o edital verticalizado."
        )

    exam = (
        await db.execute(
            select(Exam)
            .where(Exam.id == user_exam.exam_id)
            .options(selectinload(Exam.board), selectinload(Exam.notices))
        )
    ).scalar_one_or_none()
    if not exam:
        return _empty_verticalized()

    latest_notice = max(exam.notices, key=lambda n: n.version_sequence) if exam.notices else None
    exam_dict = {
        "id": str(exam.id),
        "title": exam.title,
        "organization": exam.organization,
        "year": exam.year,
        "board_name": exam.board.name if exam.board else "Banca não informada",
        "notice_id": str(latest_notice.id) if latest_notice else None,
        "notice_version": latest_notice.version_sequence if latest_notice else None,
    }

    if not user_exam.position_id or not latest_notice:
        return _empty_verticalized(
            exam_dict=exam_dict,
            position_dict=None,
            has_validated_syllabus=False,
            position_invalidated=False,
            syllabus_message="Selecione seu cargo e sua área para visualizar o conteúdo programático correspondente.",
        )

    raw_position = await db.get(ExamPosition, user_exam.position_id)
    valid_position = resolve_valid_position_for_notice(raw_position, latest_notice)
    if valid_position is None:
        return _empty_verticalized(
            exam_dict=exam_dict,
            position_dict=None,
            has_validated_syllabus=False,
            position_invalidated=True,
            syllabus_message=(
                "O cargo selecionado anteriormente pertence a uma versão anterior do edital "
                "ou não está mais elegível. Selecione seu cargo novamente para continuar."
            ),
        )

    position_dict = _position_context_fields(valid_position)

    snapshot = await get_latest_ssot_snapshot(
        db,
        exam.id,
        position_id=valid_position.id,
        notice_id=latest_notice.id,
        auto_compute=False,
    )
    snapshot_matches_scope = bool(
        snapshot
        and str(snapshot.get("position_id") or "") == str(valid_position.id)
        and str(snapshot.get("notice_id") or "") == str(latest_notice.id)
    )
    has_validated_syllabus = bool(snapshot_matches_scope and snapshot.get("has_validated_syllabus"))
    validated_discs = ((snapshot or {}).get("official_facts") or {}).get("validated_disciplines") or []

    if not has_validated_syllabus or not validated_discs:
        return _empty_verticalized(
            exam_dict=exam_dict,
            position_dict=position_dict,
            has_validated_syllabus=False,
            position_invalidated=False,
            syllabus_message="O programa oficial deste cargo ainda precisa ser validado antes de exibir os tópicos do edital verticalizado.",
        )

    active_plan = (
        await db.execute(
            select(StudyPlan)
            .where(
                StudyPlan.user_id == current_user.id,
                StudyPlan.exam_id == exam.id,
                StudyPlan.position_id == valid_position.id,
                StudyPlan.notice_id == latest_notice.id,
                StudyPlan.is_active == True,  # noqa: E712
            )
            .order_by(StudyPlan.created_at.desc())
            .limit(1)
        )
    ).scalars().first()

    all_topic_uuids = []
    for d in validated_discs:
        for t in d.get("topics") or []:
            try:
                all_topic_uuids.append(UUID(str(t["id"])))
            except Exception:
                pass

    mastery_map = {}
    if all_topic_uuids:
        m_res = await db.execute(
            select(StudentTopicMastery).where(
                StudentTopicMastery.user_id == current_user.id,
                StudentTopicMastery.topic_id.in_(all_topic_uuids),
            )
        )
        for m in m_res.scalars().all():
            mastery_map[str(m.topic_id)] = m

    plan_items_by_topic: dict[str, list] = {}
    if active_plan:
        pi_res = await db.execute(
            select(StudyPlanItem).where(StudyPlanItem.study_plan_id == active_plan.id)
        )
        for item in pi_res.scalars().all():
            if item.topic_id:
                plan_items_by_topic.setdefault(str(item.topic_id), []).append(item)

    total_topics = 0
    scheduled_topics = 0
    completed_topics = 0
    mastered_topics = 0
    serialized_disciplines = []

    for d in validated_discs:
        d_topics = d.get("topics") or []
        t_list = []
        d_completed = 0
        for t in d_topics:
            tid = str(t["id"])
            total_topics += 1
            m = mastery_map.get(tid)
            p_items = plan_items_by_topic.get(tid, [])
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

            status_tag = (
                "mastered"
                if mastery_score >= 80.0
                else (
                    "attention"
                    if (attempted > 0 and mastery_score < 60.0)
                    else ("in_progress" if (is_scheduled or attempted > 0) else "unstudied")
                )
            )
            t_list.append(
                {
                    "id": tid,
                    "name": t.get("title") or t.get("name") or "",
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
                "id": str(d["id"]),
                "name": d["name"],
                "weight": float(d.get("weight") or 1.0),
                "total_topics": len(d_topics),
                "completed_topics": d_completed,
                "topics": t_list,
            }
        )

    coverage_pct = round((scheduled_topics / total_topics) * 100, 1) if total_topics > 0 else 0.0

    return {
        "exam": exam_dict,
        "position": position_dict,
        "position_invalidated": False,
        "has_validated_syllabus": True,
        "syllabus_message": None,
        "summary": {
            "total_topics": total_topics,
            "scheduled_topics": scheduled_topics,
            "completed_topics": completed_topics,
            "mastered_topics": mastered_topics,
            "coverage_pct": coverage_pct,
        },
        "disciplines": serialized_disciplines,
    }
