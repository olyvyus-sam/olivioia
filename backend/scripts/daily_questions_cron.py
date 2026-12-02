#!/usr/bin/env python3
"""
Cron Diário da Madrugada (OLIVIO AI):
1. Gera automaticamente pelo menos 55 novas questões inéditas comentadas todos os dias.
2. Renova automaticamente 10 novos flashcards FSRS diários para cada estudante ativo.
"""
import asyncio
from datetime import datetime
import random
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints.flashcards import _generate_batch_cards_from_chunks
from app.core.database import AsyncSessionLocal
from app.models.exam import Discipline, Exam, ExamNotice
from app.models.question import QuestionTypeEnum
from app.models.user import User
from app.services.question_generator import question_generator


async def run_daily_question_and_flashcards_cron(min_questions_per_exam: int = 55) -> int:
    total_created = 0
    async with AsyncSessionLocal() as db:
        # 1. Geração Diária de +55 Questões Inéditas
        stmt = (
            select(Exam)
            .where(Exam.is_active == True)
            .options(
                selectinload(Exam.board),
                selectinload(Exam.notices)
                .selectinload(ExamNotice.disciplines)
                .selectinload(Discipline.topics),
            )
        )
        exams = (await db.execute(stmt)).scalars().all()
        for exam in exams:
            board_name = exam.board.name if exam.board else "LEGALLE"
            res = await question_generator.generate_batch_questions(
                db=db,
                exam_id=exam.id,
                discipline_id=None,
                board_name=board_name,
                difficulty_level=random.choice([3, 4]),
                quantity=min_questions_per_exam,
                question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
            )
            created_count = res.get("total_questions", 0)
            total_created += created_count
            print(
                f"[{datetime.now().isoformat()}] [Cron IA Madrugada] Concurso '{exam.title}': "
                f"+{created_count} novas questões inéditas ({board_name}) geradas."
            )

        # 2. Renovação Diária de 10 Novos Flashcards FSRS para cada Usuário Ativo
        users = (await db.execute(select(User).where(User.is_active == True))).scalars().all()
        for u in users:
            fcs = await _generate_batch_cards_from_chunks(
                db=db,
                user_id=u.id,
                count=10,
            )
            print(
                f"[{datetime.now().isoformat()}] [Cron IA Madrugada] Usuário '{u.email}': "
                f"+{len(fcs)} novos flashcards FSRS diários gerados."
            )

    return total_created


if __name__ == "__main__":
    asyncio.run(run_daily_question_and_flashcards_cron(55))
