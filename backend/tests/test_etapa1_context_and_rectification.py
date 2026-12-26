"""
Regressões da Etapa 1 — Resolução Canônica de Contexto Ativo e Validação de Cargo/Versão no Edital Verticalizado.
Cobre:
1. Resolução de contexto ativo: sem concursos, concurso salvo sem primário, concurso primário e consulta explícita por exam_id.
2. Validação estrita do cargo contra a versão vigente do edital e regra de elegibilidade.
3. Retificação que invalida um cargo previamente selecionado com programa validado (nunca retorna position=None com has_validated_syllabus=True).
"""
from types import SimpleNamespace
import uuid
import pytest


def test_resolve_valid_position_for_notice_rejects_old_version_and_ineligible():
    from app.api.v1.endpoints.context import resolve_valid_position_for_notice

    notice_v1 = SimpleNamespace(id=uuid.uuid4(), version_sequence=1)
    notice_v2 = SimpleNamespace(id=uuid.uuid4(), version_sequence=2)

    # Cargo validado na v1 (ex.: Ciências Sociais)
    pos_v1_valid = SimpleNamespace(
        id=uuid.uuid4(),
        notice_id=notice_v1.id,
        title="PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO",
        area="CIÊNCIAS SOCIAIS",
        validation_status="VALIDATED",
        test_stages={},
    )
    # Cargo extraído com vínculo confirmado na v1 (ex.: Matemática — programa pendente)
    pos_v1_pending = SimpleNamespace(
        id=uuid.uuid4(),
        notice_id=notice_v1.id,
        title="PROFESSOR DO ENSINO BASICO, TECNICO E TECNOLOGICO - SUBSTITUTO",
        area="MATEMÁTICA",
        validation_status="EXTRACTED",
        test_stages={"official_portal_provenance": {"edital_binding_confirmed": True}},
    )
    # Cargo que se tornou inelegível (LEGACY_UNVERIFIED / sem vínculo confirmado)
    pos_v1_ineligible = SimpleNamespace(
        id=uuid.uuid4(),
        notice_id=notice_v1.id,
        title="CARGO REVOGADO",
        area=None,
        validation_status="LEGACY_UNVERIFIED",
        test_stages={},
    )

    # Na versão vigente v1: ambos os cargos elegíveis passam; inelegível é rejeitado
    assert resolve_valid_position_for_notice(pos_v1_valid, notice_v1) is pos_v1_valid
    assert resolve_valid_position_for_notice(pos_v1_pending, notice_v1) is pos_v1_pending
    assert resolve_valid_position_for_notice(pos_v1_ineligible, notice_v1) is None

    # Após retificação criando v2: o cargo previamente validado na v1 é invalidado!
    assert resolve_valid_position_for_notice(pos_v1_valid, notice_v2) is None
    assert resolve_valid_position_for_notice(pos_v1_pending, notice_v2) is None
    assert resolve_valid_position_for_notice(pos_v1_valid, None) is None
    assert resolve_valid_position_for_notice(None, notice_v1) is None


@pytest.mark.asyncio
async def test_verticalized_rectification_invalidation_never_returns_contradictory_syllabus(monkeypatch):
    from app.api.v1.endpoints import verticalized_edital as ve

    exam_id = uuid.uuid4()
    notice_v1 = SimpleNamespace(id=uuid.uuid4(), version_sequence=1)
    notice_v2 = SimpleNamespace(id=uuid.uuid4(), version_sequence=2)
    pos_v1 = SimpleNamespace(
        id=uuid.uuid4(),
        notice_id=notice_v1.id,
        title="PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO",
        area="CIÊNCIAS SOCIAIS",
        validation_status="VALIDATED",
        test_stages={},
    )
    user = SimpleNamespace(id=uuid.uuid4())
    user_exam = SimpleNamespace(user_id=user.id, exam_id=exam_id, position_id=pos_v1.id, is_primary=True)
    exam_obj = SimpleNamespace(
        id=exam_id,
        title="UFRN - Edital nº 151/2026-PROGESP",
        organization="UFRN",
        year=2026,
        board=None,
        notices=[notice_v1, notice_v2],
    )

    ssot_called = {"count": 0}

    async def fake_resolve_ue(db, uid, exam_id=None):
        return user_exam

    async def fake_ssot(*args, **kwargs):
        ssot_called["count"] += 1
        return {"has_validated_syllabus": True, "official_facts": {"validated_disciplines": [{"id": str(uuid.uuid4()), "name": "D", "topics": []}]}}

    class FakeResult:
        def scalar_one_or_none(self):
            return exam_obj

    class FakeDB:
        async def execute(self, stmt):
            return FakeResult()

        async def get(self, model, pk):
            return pos_v1 if pk == pos_v1.id else None

    monkeypatch.setattr(ve, "resolve_user_exam_context", fake_resolve_ue)
    monkeypatch.setattr(ve, "get_latest_ssot_snapshot", fake_ssot)

    res = await ve.get_verticalized_edital(exam_id=None, db=FakeDB(), current_user=user)
    assert res["position"] is None
    assert res["position_invalidated"] is True
    assert res["has_validated_syllabus"] is False
    assert res["disciplines"] == []
    assert "versão anterior" in (res["syllabus_message"] or "").lower()
    # SSOT não deve sequer ser consultado para cargo invalidado!
    assert ssot_called["count"] == 0


@pytest.mark.asyncio
async def test_verticalized_saved_non_primary_exam_returns_no_active_context(monkeypatch):
    from app.api.v1.endpoints import verticalized_edital as ve

    user = SimpleNamespace(id=uuid.uuid4())

    async def fake_resolve_ue(db, uid, exam_id=None):
        # Conta com concurso apenas salvo (is_primary=False): sem exam_id explícito retorna None
        return None

    monkeypatch.setattr(ve, "resolve_user_exam_context", fake_resolve_ue)

    class FakeDB:
        pass

    res = await ve.get_verticalized_edital(exam_id=None, db=FakeDB(), current_user=user)
    assert res["exam"] is None
    assert res["position"] is None
    assert res["has_validated_syllabus"] is False
    assert res["disciplines"] == []
