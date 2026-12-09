"""
Fase 9 — Testes automatizados do Motor de Inteligencia de Bancas.
Execute com pytest no backend, usando o PostgreSQL descartável da suíte.
"""
import pytest
from sqlalchemy import func, select

from app.models.exam import ExamBoard
from app.models.question import Question
from app.models.user import User
from app.services.board_statistical_engine import board_statistical_engine
from app.services.student_strategy_engine import student_strategy_engine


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
async def test_compute_board_profile_empty(db_session):
    board = ExamBoard(name="Banca sintética sem questões")
    db_session.add(board)
    await db_session.flush()

    profile = await board_statistical_engine.compute_board_profile(db_session, board.id)

    assert profile.board_id == board.id
    assert profile.sample_questions_count == 0
    assert profile.topic_frequencies == {}
    assert profile.robustness_level == "limitada"


# ---------------------------------------------------------------------------
# TESTE 7 - generate_student_strategy nao crasha com zero tentativas
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_generate_student_strategy_no_attempts(db_session):
    board = ExamBoard(name="Banca sintética")
    user = User(email="student@example.test", full_name="Estudante sintético", hashed_password="unused")
    db_session.add_all([board, user])
    await db_session.flush()

    strategy = await student_strategy_engine.generate_student_strategy(
        db_session, user_id=user.id, board_id=board.id
    )

    assert strategy.user_id == user.id
    assert strategy.board_id == board.id
    assert strategy.student_weaknesses == {"top_weaknesses": []}
    assert strategy.recommended_actions


# ---------------------------------------------------------------------------
# TESTE 8 - Filtro de origem distingue registros sintéticos oficiais e gerados
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_official_questions_exist_in_db(db_session):
    db_session.add_all(
        Question(
            statement=f"Questão sintética {index}",
            correct_option="A",
            justification="Fixture de teste",
            source_reference="Fixture sintética",
            is_ai_generated=index == 12,
        )
        for index in range(13)
    )
    await db_session.flush()

    count = await db_session.scalar(
        select(func.count(Question.id)).where(Question.is_ai_generated.is_(False))
    )
    assert count == 12


# ---------------------------------------------------------------------------
# TESTE 9 - Endpoint /bancas retorna 200 (integracao)
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_api_bancas_returns_200(client, db_session):
    board = ExamBoard(name="Banca sintética listada")
    db_session.add(board)
    await db_session.flush()

    response = await client.get("/api/v1/bancas")

    assert response.status_code == 200
    boards = response.json()
    assert len(boards) == 1
    assert boards[0]["id"] == str(board.id)
    assert boards[0]["name"] == board.name
