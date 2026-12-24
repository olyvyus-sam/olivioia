import uuid
import pytest
from types import SimpleNamespace
from unittest.mock import AsyncMock
from fastapi import HTTPException

from app.api.v1.endpoints.context import _student_document_status
from app.services.ssot_engine import build_readiness_matrix, enforce_module_readiness


def test_complete_syllabus_with_non_blocking_pendings_enables_tools_and_excludes_identified():
    matrix = build_readiness_matrix(
        has_validated_positions=True,
        has_validated_syllabus=True,
        has_validated_exam_rules=True,
        has_validated_test_date=False,
        is_non_objective_selection=False,
        has_open_conflicts=False,
        open_critical_deps=0,
        position_scoped=True,
        syllabus_complete=True,
        has_validated_exam_board=False,
        essential_field_facts={
            'remuneracao': {'status': 'NOT_IDENTIFIED'},
            'numero_de_vagas': {'status': 'NOT_IDENTIFIED'},
            'quantidade_questoes': {'status': 'NOT_IDENTIFIED'},
            'pesos_das_disciplinas': {'status': 'NOT_IDENTIFIED'},
        },
        assessment_modalities={
            'has_prova_objetiva': {'excerpt': 'questões de múltipla escolha'},
            'has_prova_didatica': {'excerpt': 'prova didática'},
            'has_prova_titulos': {'excerpt': 'prova de títulos'},
            'has_prova_discursiva': None,
        },
    )
    assert matrix['edital_verticalizado']['allowed'] is True
    assert matrix['edital_verticalizado']['availability_state'] == 'available'
    assert matrix['resumos_edital']['allowed'] is True
    assert matrix['flashcards_edital']['allowed'] is True
    assert matrix['mapas_mentais']['allowed'] is True

    # Cronograma without date is allowed in limited mode
    assert matrix['cronograma']['allowed'] is True
    assert matrix['cronograma']['mode'] == 'official_without_date'
    assert matrix['cronograma']['availability_state'] == 'limited'
    assert matrix['cronograma']['reason_code'] == 'EXAM_DATE_PENDING'

    # Simulados without quantidade_questoes MUST be training_only (pedagogical), NOT faithful_exam
    assert matrix['simulados_edital']['allowed'] is True
    assert matrix['simulados_edital']['mode'] == 'training_only'
    assert matrix['simulados_edital']['availability_state'] == 'limited'
    assert matrix['simulados_edital']['reason_code'] == 'OBJECTIVE_COMPOSITION_PENDING'

    # Context document_status must NOT count IDENTIFIED as pending
    doc_status = _student_document_status({
        'snapshot_id': str(uuid.uuid4()),
        'notice_id': str(uuid.uuid4()),
        'ssot_version': 6,
        'document_version': 1,
        'official_facts': {'syllabus_status': 'complete'},
        'readiness_matrix': matrix,
        'open_dependencies': [],
    })
    pending_names = [pf['field'] for pf in doc_status['pending_fields']]
    assert 'modalidade_avaliacao' not in pending_names
    assert doc_status['pending_fields_total'] == 9  # 9 NOT_IDENTIFIED; modalidade_avaliacao is IDENTIFIED!
    assert any(f['field'] == 'modalidade_avaliacao' and f['status'] == 'Identificado' for f in doc_status['identified_fields'])

    # Contract preserves available + label and adds mode, availability_state, reason_code, reason
    tools_by_key = {t['key']: t for t in doc_status['tools']}
    assert tools_by_key['cronograma']['available'] is True
    assert tools_by_key['cronograma']['mode'] == 'official_without_date'
    assert tools_by_key['cronograma']['availability_state'] == 'limited'
    assert tools_by_key['simulados_edital']['available'] is True
    assert tools_by_key['simulados_edital']['mode'] == 'training_only'


def test_non_objective_selection_marks_simulados_not_applicable_and_preserves_other_tools():
    matrix = build_readiness_matrix(
        has_validated_positions=True,
        has_validated_syllabus=True,
        has_validated_exam_rules=True,
        has_validated_test_date=False,
        is_non_objective_selection=True,
        has_open_conflicts=False,
        open_critical_deps=0,
        position_scoped=True,
        syllabus_complete=True,
        assessment_modalities={
            'has_prova_objetiva': None,
            'has_prova_didatica': {'excerpt': 'prova didática'},
            'has_prova_titulos': {'excerpt': 'prova de títulos'},
            'has_prova_discursiva': None,
        },
    )
    sim = matrix['simulados_edital']
    assert sim['allowed'] is False
    assert sim['mode'] == 'not_applicable'
    assert sim['availability_state'] == 'not_applicable'
    assert sim['reason_code'] == 'NON_OBJECTIVE_SELECTION'
    assert sim['action'] is not None

    # Compatible tools remain enabled
    assert matrix['edital_verticalizado']['allowed'] is True
    assert matrix['cronograma']['allowed'] is True
    assert matrix['resumos_edital']['allowed'] is True
    assert matrix['flashcards_edital']['allowed'] is True
    assert matrix['mapas_mentais']['allowed'] is True


def test_pending_syllabus_and_conflict_block_with_exact_reason_codes():
    # Pending syllabus (e.g. Matemática)
    m_pending = build_readiness_matrix(
        has_validated_positions=True,
        has_validated_syllabus=False,
        has_validated_exam_rules=False,
        has_validated_test_date=False,
        is_non_objective_selection=False,
        has_open_conflicts=False,
        open_critical_deps=0,
        position_scoped=True,
        syllabus_complete=False,
    )
    for k in ('edital_verticalizado', 'cronograma', 'questoes_contextuais', 'resumos_edital', 'flashcards_edital', 'mapas_mentais', 'simulados_edital'):
        assert m_pending[k]['allowed'] is False
        assert m_pending[k]['availability_state'] == 'awaiting_evidence'
        assert m_pending[k]['reason_code'] == 'SYLLABUS_PENDING_VALIDATION'
    # Independent resources stay accessible
    for k in ('painel_geral', 'documentos_concurso', 'meus_materiais', 'vade_mecum', 'caderno_erros', 'meu_desempenho', 'tutor_virtual'):
        assert m_pending[k]['allowed'] is True

    # Open conflict
    m_conflict = build_readiness_matrix(
        has_validated_positions=True,
        has_validated_syllabus=True,
        has_validated_exam_rules=True,
        has_validated_test_date=True,
        is_non_objective_selection=False,
        has_open_conflicts=True,
        open_critical_deps=0,
        position_scoped=True,
        syllabus_complete=True,
    )
    assert m_conflict['resumos_edital']['allowed'] is False
    assert m_conflict['resumos_edital']['mode'] == 'blocked_conflict'
    assert m_conflict['resumos_edital']['reason_code'] == 'OPEN_DOCUMENT_CONFLICT'
    assert m_conflict['resumos_edital']['availability_state'] == 'awaiting_evidence'


@pytest.mark.asyncio
async def test_enforce_module_readiness_blocks_invalidated_position_by_rectification():
    exam_id = uuid.uuid4()
    old_notice_id = uuid.uuid4()
    new_notice_id = uuid.uuid4()
    old_pos_id = uuid.uuid4()

    latest_notice = SimpleNamespace(id=new_notice_id, exam_id=exam_id, version_sequence=2)
    old_notice = SimpleNamespace(id=old_notice_id, exam_id=exam_id, version_sequence=1)
    old_pos = SimpleNamespace(id=old_pos_id, notice_id=old_notice_id, validation_status='VALIDATED', title='Cargo Antigo')

    db = AsyncMock()
    scalars_res = SimpleNamespace(first=lambda: latest_notice)
    db.scalars = AsyncMock(return_value=scalars_res)
    async def fake_get(model, obj_id):
        if obj_id == old_pos_id:
            return old_pos
        if obj_id == old_notice_id:
            return old_notice
        return None
    db.get = AsyncMock(side_effect=fake_get)

    with pytest.raises(HTTPException) as exc_info:
        await enforce_module_readiness(db, exam_id, 'resumos_edital', position_id=old_pos_id)
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail['code'] == 'POSITION_INVALIDATED'
    assert exc_info.value.detail['mode'] == 'position_invalidated'
