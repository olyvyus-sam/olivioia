from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
import uuid

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.catalog import cancel_processing_job
from app.api.v1.endpoints.study_plans import generate_study_plan
from app.models.adaptive import StudyPlan, StudyPlanItem
from app.models.catalog import ProcessingJobStatusEnum
from app.schemas.adaptive import StudyPlanCreate
from app.services.study_planner import study_planner_service


def test_study_planner_respects_official_weights_and_experience_pacing():
    disciplines = [
        {"id": str(uuid.uuid4()), "name": "Peso Alto", "weight": 3.0, "topics": ["T1", "T2"]},
        {"id": str(uuid.uuid4()), "name": "Peso Baixo", "weight": 1.0, "topics": ["B1"]},
    ]
    items_init = study_planner_service.generate_schedule(
        exam_title="Concurso Teste",
        disciplines_data=disciplines,
        hours_per_day=3.0,
        days_per_week=6,
        target_date=date.today().replace(year=date.today().year + 1),
        experience_level="iniciante",
    )
    high_cnt = sum(1 for it in items_init if it["discipline_name"] == "Peso Alto")
    low_cnt = sum(1 for it in items_init if it["discipline_name"] == "Peso Baixo")
    assert high_cnt > low_cnt * 2
    assert any(it["allocated_minutes"] == 45 for it in items_init if it["item_type"] != "simulated_exam")

    items_adv = study_planner_service.generate_schedule(
        exam_title="Concurso Teste",
        disciplines_data=disciplines,
        hours_per_day=3.0,
        days_per_week=6,
        target_date=None,
        experience_level="avancado",
    )
    assert any(it["allocated_minutes"] == 75 for it in items_adv if it["item_type"] != "simulated_exam")


@pytest.mark.asyncio
async def test_cancel_processing_job_cancels_running_and_rejects_terminal():
    uid = uuid.uuid4()
    jid = uuid.uuid4()
    user = SimpleNamespace(id=uid, role="student")

    job = SimpleNamespace(
        id=jid,
        user_id=uid,
        status=ProcessingJobStatusEnum.IDENTIFYING.value,
        current_stage_message="Identificando",
        completed_at=None,
    )
    db = MagicMock()
    res = MagicMock()
    res.scalar_one_or_none.return_value = job
    db.execute = AsyncMock(return_value=res)
    db.add = MagicMock()
    db.commit = AsyncMock()

    out = await cancel_processing_job(jid, user, db)
    assert out["status"] == "CANCELLED"
    assert job.status == "CANCELLED"
    assert db.commit.await_count == 1

    # Terminal job cannot be cancelled again
    with pytest.raises(HTTPException) as exc:
        await cancel_processing_job(jid, user, db)
    assert exc.value.status_code == 409
    assert exc.value.detail["code"] == "JOB_ALREADY_TERMINAL"


@pytest.mark.asyncio
async def test_generate_study_plan_idempotency_returns_existing_without_duplicate():
    uid = uuid.uuid4()
    exam_id = uuid.uuid4()
    pos_id = uuid.uuid4()
    notice_id = uuid.uuid4()
    snap_id = uuid.uuid4()
    plan_id = uuid.uuid4()

    exam = SimpleNamespace(id=exam_id, title="UFRN 151/2026", exam_date=None)
    existing_plan = SimpleNamespace(
        id=plan_id,
        user_id=uid,
        exam_id=exam_id,
        position_id=pos_id,
        notice_id=notice_id,
        ssot_snapshot_id=snap_id,
        context_status="current",
        title="Plano UFRN",
        hours_per_day=2.0,
        days_per_week=6,
        target_date=None,
        is_active=True,
        items=[],
        created_at=datetime.now(timezone.utc),
    )

    res_exam = MagicMock()
    res_exam.scalar_one_or_none.return_value = exam
    res_existing = MagicMock()
    res_existing.scalars.return_value.first.return_value = existing_plan

    db = MagicMock()
    db.execute = AsyncMock(side_effect=[res_exam, res_existing])
    db.add = MagicMock()
    db.commit = AsyncMock()

    ssot_snap = {
        "snapshot_id": str(snap_id),
        "position_id": str(pos_id),
        "notice_id": str(notice_id),
        "official_facts": {
            "validated_disciplines": [
                {"id": str(uuid.uuid4()), "name": "Sociologia", "weight": 1.0, "topics": [{"title": "Tradição do conflito", "validation_status": "VALIDATED"}]}
            ]
        },
    }

    with patch("app.services.ssot_engine.enforce_module_readiness", new=AsyncMock(return_value=ssot_snap)):
        resp = await generate_study_plan(
            StudyPlanCreate(exam_id=exam_id, position_id=pos_id, notice_id=notice_id, title="Plano UFRN", hours_per_day=2.0, days_per_week=6),
            db=db,
            current_user=SimpleNamespace(id=uid),
        )

    assert resp.id == plan_id
    assert resp.idempotent_reused is True
    assert resp.weight_distribution_mode == "moy_balanced"
    assert db.add.call_count == 0


@pytest.mark.asyncio
async def test_generate_study_plan_preserves_completed_sessions_on_rectification():
    uid = uuid.uuid4()
    exam_id = uuid.uuid4()
    pos_id = uuid.uuid4()
    old_notice_id = uuid.uuid4()
    new_notice_id = uuid.uuid4()
    new_snap_id = uuid.uuid4()

    exam = SimpleNamespace(id=exam_id, title="UFRN Retificado", exam_date=None)
    completed_item = SimpleNamespace(
        id=uuid.uuid4(),
        discipline_id=uuid.uuid4(),
        topic_id=uuid.uuid4(),
        title="Teoria: Sociologia - Tradição do conflito",
        item_type="theory",
        target_date=date.today(),
        allocated_minutes=60,
        study_seconds=1800,
        is_completed=True,
        completed_at=datetime.now(timezone.utc),
        started_at=datetime.now(timezone.utc),
        status="completed",
        discipline_name="Sociologia",
        topic_title="Tradição do conflito",
        topic_studied=True,
        notes="Concluído antes da retificação",
    )
    prev_plan = SimpleNamespace(
        id=uuid.uuid4(),
        user_id=uid,
        exam_id=exam_id,
        position_id=pos_id,
        notice_id=old_notice_id,
        is_active=True,
        items=[completed_item],
    )

    added_objs = []
    def _add(obj):
        if getattr(obj, "id", None) is None:
            obj.id = uuid.uuid4()
        if isinstance(obj, StudyPlanItem):
            if getattr(obj, "created_at", None) is None:
                obj.created_at = datetime.now(timezone.utc)
            if getattr(obj, "study_seconds", None) is None:
                obj.study_seconds = 0
            if getattr(obj, "topic_studied", None) is None:
                obj.topic_studied = False
        added_objs.append(obj)

    res_exam = MagicMock()
    res_exam.scalar_one_or_none.return_value = exam
    res_existing = MagicMock()
    res_existing.scalars.return_value.first.return_value = None
    res_prev = MagicMock()
    res_prev.scalars.return_value.all.return_value = [prev_plan]

    def _build_full_plan():
        p_obj = next(o for o in added_objs if isinstance(o, StudyPlan))
        p_obj.created_at = datetime.now(timezone.utc)
        p_obj.items = [o for o in added_objs if isinstance(o, StudyPlanItem)]
        return p_obj

    res_full = MagicMock()
    db = MagicMock()
    async def _exec(q):
        idx = db.execute.await_count
        if idx == 1:
            return res_exam
        if idx == 2:
            return res_existing
        if idx == 3:
            return res_prev
        res_full.scalar_one.return_value = _build_full_plan()
        return res_full

    db.execute = AsyncMock(side_effect=_exec)
    db.add = MagicMock(side_effect=_add)
    db.flush = AsyncMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()

    ssot_snap = {
        "snapshot_id": str(new_snap_id),
        "position_id": str(pos_id),
        "notice_id": str(new_notice_id),
        "official_facts": {
            "validated_disciplines": [
                {"id": str(uuid.uuid4()), "name": "Sociologia Retificada", "weight": 2.0, "topics": [{"title": "Novo Tópico Retificado", "validation_status": "VALIDATED"}]}
            ]
        },
    }

    with patch("app.services.ssot_engine.enforce_module_readiness", new=AsyncMock(return_value=ssot_snap)):
        resp = await generate_study_plan(
            StudyPlanCreate(exam_id=exam_id, position_id=pos_id, notice_id=new_notice_id, title="Plano Retificado", hours_per_day=2.0, days_per_week=6),
            db=db,
            current_user=SimpleNamespace(id=uid),
        )

    assert prev_plan.is_active is False
    assert resp.preserved_completed_sessions == 1
    assert any(it.is_completed and it.topic_title == "Tradição do conflito" for it in resp.items)
    assert any((not it.is_completed) and it.topic_title == "Novo Tópico Retificado" for it in resp.items)
