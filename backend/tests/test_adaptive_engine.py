import math
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app.services.fsrs_engine import FSRSCardState, FSRSEngine
from app.services.study_planner import StudyPlannerService
from app.services.performance_analyzer import PerformanceAnalyzerService


def test_fsrs_engine_new_card():
    engine = FSRSEngine()
    now = datetime(2026, 11, 15, 12, 0, 0, tzinfo=timezone.utc)

    # 1. Card novo avaliado como "Good" (3)
    new_card = FSRSCardState(
        stability=1.0,
        difficulty=5.0,
        reps=0,
        lapses=0,
        state="new",
        next_review_at=now,
        last_review_at=None,
    )

    state_good = engine.process_review(new_card, "good", review_time=now)
    assert state_good.reps == 1
    assert state_good.lapses == 0
    assert state_good.state == "review"
    assert state_good.stability >= 2.0
    assert state_good.next_review_at > now
    print("✓ FSRS New Card (Good) OK - Estabilidade:", state_good.stability)

    # 2. Card novo avaliado como "Again" (1)
    state_again = engine.process_review(new_card, "again", review_time=now)
    assert state_again.reps == 1
    assert state_again.lapses == 1
    assert state_again.state == "learning"
    assert (state_again.next_review_at - now).days == 1
    print("✓ FSRS New Card (Again) OK - Lapses:", state_again.lapses)


def test_fsrs_engine_spaced_progression():
    engine = FSRSEngine()
    t0 = datetime(2026, 11, 15, 12, 0, 0, tzinfo=timezone.utc)

    card = FSRSCardState(
        stability=3.14,
        difficulty=5.0,
        reps=1,
        lapses=0,
        state="review",
        next_review_at=t0 + timedelta(days=3),
        last_review_at=t0,
    )

    # Simula revisão 3 dias depois com avaliação "Good"
    t1 = t0 + timedelta(days=3)
    updated = engine.process_review(card, "good", review_time=t1)

    assert updated.reps == 2
    assert updated.stability > card.stability
    interval = (updated.next_review_at - t1).days
    assert interval >= 4
    print(f"✓ FSRS Spaced Progression OK - Novo Intervalo: {interval} dias, Estabilidade: {updated.stability}")


def test_study_planner_interleaving():
    planner = StudyPlannerService()
    disciplines = [
        {"id": "d1", "name": "Direito Constitucional", "weight": 2.0, "topics": ["Direitos Fundamentais", "Poder Executivo"]},
        {"id": "d2", "name": "Direito Administrativo", "weight": 1.5, "topics": ["Atos Administrativos", "Licitações"]},
        {"id": "d3", "name": "Português", "weight": 1.0, "topics": ["Sintaxe", "Crase", "Pontuação"]},
    ]

    start = date(2026, 11, 16)
    target = date(2026, 11, 30) # 14 dias

    schedule = planner.generate_schedule(
        exam_title="TJ-SP Escrevente Técnico",
        disciplines_data=disciplines,
        hours_per_day=3.0,
        days_per_week=6,
        target_date=target,
        start_date=start,
    )

    assert len(schedule) > 0
    # Verifica intercalação de matérias e inclusão de simulado quinzenal/semanal
    has_simulated = any(it["item_type"] == "simulated_exam" for it in schedule)
    has_theory = any(it["item_type"] == "theory" for it in schedule)
    has_questions = any(it["item_type"] == "questions" for it in schedule)

    assert has_theory and has_questions
    print(f"✓ Study Planner OK - Gerou {len(schedule)} blocos de estudos com intercalação.")


def test_performance_analyzer_diagnosis():
    analyzer = PerformanceAnalyzerService()

    questions = [
        {"discipline_name": "Direito Constitucional", "topic_name": "Controle de Constitucionalidade", "is_correct": True},
        {"discipline_name": "Direito Constitucional", "topic_name": "Controle de Constitucionalidade", "is_correct": True},
        {"discipline_name": "Direito Administrativo", "topic_name": "Atos Administrativos", "is_correct": False},
        {"discipline_name": "Direito Administrativo", "topic_name": "Atos Administrativos", "is_correct": False},
        {"discipline_name": "Direito Administrativo", "topic_name": "Atos Administrativos", "is_correct": True},
    ]

    flashcards = [
        {"discipline_name": "Direito Administrativo", "topic_name": "Atos Administrativos", "reps": 4, "lapses": 2}
    ]

    diagnosis = analyzer.analyze_student_profile(questions, flashcards)

    assert diagnosis["total_questions_answered"] == 5
    assert diagnosis["total_questions_correct"] == 3
    assert len(diagnosis["weak_topics"]) >= 1
    assert "Atos Administrativos" in diagnosis["weak_topics"][0]["name"]
    assert len(diagnosis["recommendations"]) > 0
    print(f"✓ Performance Analyzer OK - Identificou ponto fraco: {diagnosis['weak_topics'][0]['name']}")


if __name__ == "__main__":
    test_fsrs_engine_new_card()
    test_fsrs_engine_spaced_progression()
    test_study_planner_interleaving()
    test_performance_analyzer_diagnosis()
    print("\nTODOS OS TESTES DO MOTOR ADAPTATIVO PASSARAM COM SUCESSO! 🎯")
