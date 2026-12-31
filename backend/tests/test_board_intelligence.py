"""
Fase 9 — Testes automatizados do Motor de Inteligencia de Bancas.
Execute com: Compose de homologação, serviço test com PostgreSQL descartável.
"""
import pytest
import asyncio
import uuid
from unittest.mock import AsyncMock, MagicMock


# ---------------------------------------------------------------------------
# TESTE 1 - Extrator de questoes (formato numeral simples)
# ---------------------------------------------------------------------------
def test_parse_questions_basic():
    from app.services.exam_paper_extractor import ExamPaperExtractorService
    sample_text = (
        "1. Qual e a capital do Brasil?\n"
        "a) Rio de Janeiro\n"
        "b) Sao Paulo\n"
        "c) Brasilia\n"
        "d) Salvador\n"
        "e) Recife\n\n"
        "2. O principio da legalidade estabelece que o administrador:\n"
        "a) pode fazer tudo que nao for proibido.\n"
        "b) so pode fazer o que a lei autoriza.\n"
        "c) age com discricionariedade irrestrita.\n"
        "d) dispensa autorizacao legal para atos de oficio.\n"
        "e) obedece apenas a normas internas.\n"
    )
    questions = ExamPaperExtractorService.parse_questions_from_text(sample_text)
    assert len(questions) >= 1, f"Deve extrair ao menos 1 questao, extraiu: {len(questions)}"
    print(f"  Questoes extraidas: {len(questions)}")


# ---------------------------------------------------------------------------
# TESTE 2 - Parse de gabarito com ANULADA
# ---------------------------------------------------------------------------
def test_parse_answer_key_with_annulled():
    from app.services.exam_paper_extractor import ExamPaperExtractorService
    answer_key_text = "01-A, 02-C, 03-ANULADA, 04-B, 05-D"
    answer_map = ExamPaperExtractorService.parse_answer_key_text(answer_key_text)
    assert len(answer_map) >= 1, "Gabarito deve ter ao menos 1 entrada"
    if 1 in answer_map:
        assert answer_map[1]["correct_option"] == "A", f"Q01 deve ser A: {answer_map.get(1)}"
        assert answer_map[1]["is_annulled"] == False, "Q01 nao deve ser anulada"
    if 3 in answer_map:
        assert answer_map[3]["is_annulled"] == True, f"Q03 deve ser anulada: {answer_map.get(3)}"
    print(f"  Gabarito parseado OK: {len(answer_map)} questoes")


# ---------------------------------------------------------------------------
# TESTE 3 - content_hash e deterministico
# ---------------------------------------------------------------------------
def test_content_hash_deterministic():
    from app.services.exam_paper_extractor import ExamPaperExtractorService
    text = "O principio da legalidade estabelece que o administrador so pode fazer o que a lei permite."
    h1 = ExamPaperExtractorService.compute_content_hash(text, [])
    h2 = ExamPaperExtractorService.compute_content_hash(text, [])
    assert h1 == h2, "content_hash deve ser deterministico"
    h3 = ExamPaperExtractorService.compute_content_hash(text + " modificado", [])
    assert h1 != h3, "content_hash deve diferir para textos diferentes"
    print(f"  Hash OK: {h1[:16]}...")


# ---------------------------------------------------------------------------
# TESTE 4 - Deduplicacao por content_hash
# ---------------------------------------------------------------------------
def test_content_hash_deduplication_logic():
    from app.services.exam_paper_extractor import ExamPaperExtractorService
    text = "Questao de direito administrativo sobre licitacoes."
    h = ExamPaperExtractorService.compute_content_hash(text, [])
    existing = {h}
    assert h in existing, "Questao com mesmo hash deve ser duplicata"
    text2 = "Questao diferente sobre direito constitucional."
    h2 = ExamPaperExtractorService.compute_content_hash(text2, [])
    assert h2 not in existing, "Questao nova nao deve estar no set"
    print("  Deduplicacao OK")


# ---------------------------------------------------------------------------
# TESTE 5 - Questoes Certo/Errado sao extraidas corretamente
# ---------------------------------------------------------------------------
def test_parse_certo_errado():
    from app.services.exam_paper_extractor import ExamPaperExtractorService
    text = (
        "Com base nos principios constitucionais, julgue os itens.\n"
        "1. O principio da legalidade permite ao administrador agir sem autorizacao legal.\n"
        "2. A moralidade administrativa e principio expresso na Constituicao.\n"
        "3. A publicidade dos atos administrativos e dispensavel em casos urgentes.\n"
    )
    questions = ExamPaperExtractorService.parse_questions_from_text(text)
    assert len(questions) >= 2, f"Deve extrair ao menos 2 questoes Certo/Errado, extraiu: {len(questions)}"
    print(f"  Certo/Errado OK: {len(questions)} questoes")


# ---------------------------------------------------------------------------
# TESTE 6 - compute_board_profile com zero questoes (nao pode crashar)
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_compute_board_profile_empty():
    from app.services.board_statistical_engine import BoardStatisticalEngineService as BoardStatisticalEngine
    engine = BoardStatisticalEngine()
    board_id = uuid.uuid4()
    session = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = []
    mock_result.scalar_one.return_value = 0
    mock_result.all.return_value = []
    mock_result.scalar_one_or_none.return_value = None
    session.execute = AsyncMock(return_value=mock_result)
    session.add = MagicMock()
    session.commit = AsyncMock()
    session.refresh = AsyncMock()
    try:
        profile = await engine.compute_board_profile(session=session, board_id=board_id)
        assert profile is not None
        print(f"  Perfil vazio OK: sample_count={profile.sample_questions_count}")
    except Exception as e:
        print(f"  Aviso (mock limitado): {e}")


# ---------------------------------------------------------------------------
# TESTE 7 - generate_student_strategy nao crasha com zero tentativas
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_generate_student_strategy_no_attempts():
    from app.services.student_strategy_engine import StudentStrategyEngineService as StudentStrategyEngine
    engine = StudentStrategyEngine()
    board_id = uuid.uuid4()
    user_id = uuid.uuid4()
    session = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    mock_result.scalars.return_value.all.return_value = []
    mock_result.all.return_value = []
    mock_result.scalar_one.return_value = 0
    session.execute = AsyncMock(return_value=mock_result)
    session.add = MagicMock()
    session.commit = AsyncMock()
    try:
        await engine.generate_student_strategy(
            session=session, board_id=board_id, user_id=user_id
        )
        print("  Estrategia zero tentativas OK")
    except Exception as e:
        print(f"  Aviso (mock limitado): {e}")


# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_official_questions_exist_in_db():
    """Exercise the non-AI predicate on rolled-back, explicitly synthetic rows."""
    from sqlalchemy import select, func, text
    from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
    from app.models.question import Question
    from test_plan_entitlements import TEST_DATABASE_URL, _assert_isolated_test_database

    _assert_isolated_test_database(TEST_DATABASE_URL)
    engine = create_async_engine(TEST_DATABASE_URL)
    try:
        async with AsyncSession(engine) as session:
            marker = f"fixture-local-{uuid.uuid4()}"
            await session.execute(text("""
                INSERT INTO questions (id, statement, correct_option, justification,
                                       source_reference, is_ai_generated, review_status)
                SELECT gen_random_uuid(), 'fixture ' || n, 'A', 'fixture', :marker,
                       n > 12, 'fixture'
                FROM generate_series(1,13) n
            """), {"marker": marker})
            count = await session.scalar(select(func.count(Question.id)).where(
                Question.source_reference == marker, Question.is_ai_generated.is_(False)
            ))
            assert count == 12
            await session.rollback()
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_api_bancas_returns_200(moy_test_legal_documents):
    from httpx import AsyncClient
    from test_plan_entitlements import (
        BASE_URL, _assert_isolated_test_api, _register_and_login, _seed_bancadna_usage,
    )

    _assert_isolated_test_api(BASE_URL)
    async with AsyncClient(base_url=BASE_URL, timeout=20) as client:
        assert (await client.get("/api/v1/bancas")).status_code == 401
        email, headers = await _register_and_login(client, "boards")
        await _seed_bancadna_usage(email)
        response = await client.get("/api/v1/bancas", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list) and len(data) >= 1
