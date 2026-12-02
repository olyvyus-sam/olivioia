import pytest
from app.services.question_generator import QuestionGeneratorService


def test_banca_style_prompts():
    for banca in ["CEBRASPE", "FGV", "VUNESP", "FCC"]:
        style = QuestionGeneratorService.get_banca_style_prompt(banca)
        assert len(style) > 15
        assert banca.upper() in style.upper() or "FUNDAÇÃO" in style.upper()


@pytest.mark.asyncio
async def test_question_generation_fallback_structure():
    q = await QuestionGeneratorService.generate_calibrated_question(
        topic_title="Ato Administrativo",
        board_name="VUNESP",
        difficulty_level=3,
    )
    assert "statement" in q
    assert len(q["options"]) == 5
    assert q["correct_option"] in ["A", "B", "C", "D", "E"]
    assert "justification" in q
    assert len(q["distractor_explanations"]) >= 4
    assert q["is_ai_generated"] is True
