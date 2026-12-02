import asyncio, os
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
from app.services.question_generator import QuestionGeneratorService

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")

topic_title = "g. Lei Federal nº 11.340/2006: Lei Maria da Penha"
discipline_name = "Legislação (Nível Superior)"

print("=== TESTANDO QUESTION GENERATOR SERVICE ===")
for idx in range(3):
    q = QuestionGeneratorService._build_calibrated_question_item(
        topic_title=topic_title,
        discipline_name=discipline_name,
        board_name="LEGALLE",
        difficulty_level=3,
        index=idx,
    )
    print(f"\n[Questão #{idx+1}]")
    print(f"Enunciado: {q['statement'][:200]}...")
    print(f"Gabarito: {q['correct_option']}")
    print(f"Justificativa: {q['justification'][:150]}...")
