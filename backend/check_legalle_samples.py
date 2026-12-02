import asyncio
from app.core.database import AsyncSessionLocal
from app.models.question import Question
from app.models.exam import ExamBoard
from sqlalchemy import select

async def check():
    async with AsyncSessionLocal() as session:
        # Busca Legalle
        board = (await session.execute(select(ExamBoard).where(ExamBoard.name.ilike('%LEGALLE%')))).scalars().first()
        if not board:
            print("Banca Legalle não encontrada")
            return
        print(f"Banca: {board.name} (ID: {board.id})")
        
        # Amostras de questões oficiais
        q_stmt = select(Question).where(Question.board_id == board.id).limit(3)
        questions = (await session.execute(q_stmt)).scalars().all()
        print(f"Total amostras encontradas: {len(questions)}")
        for i, q in enumerate(questions):
            print(f"\n--- AMOSTRA REAL LEGALLE #{i+1} ---")
            print(f"Enunciado: {q.statement[:180]}...")
            print(f"Opções: {q.options_json}")
            print(f"Gabarito: {q.correct_option}")

asyncio.run(check())
