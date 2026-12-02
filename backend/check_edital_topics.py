import asyncio
from app.core.database import AsyncSessionLocal
from app.models.exam import Exam, Discipline, Topic, ExamPosition
from sqlalchemy import select
from sqlalchemy.orm import selectinload

async def check():
    async with AsyncSessionLocal() as session:
        # Posições
        pos_stmt = select(ExamPosition).order_by(ExamPosition.created_at.desc())
        positions = (await session.execute(pos_stmt)).scalars().all()
        print(f"Total posições: {len(positions)}")
        for p in positions:
            print(f"- Cargo: {p.title} (ID: {p.id}, NoticeID: {p.notice_id})")

        # Disciplinas e tópicos
        d_stmt = select(Discipline).options(selectinload(Discipline.topics)).order_by(Discipline.name)
        disciplines = (await session.execute(d_stmt)).scalars().all()
        print(f"\nTotal disciplinas: {len(disciplines)}")
        for d in disciplines:
            print(f"\n==========================================")
            print(f"Disciplina: {d.name} (Peso: {d.weight})")
            print(f"Total tópicos cadastrados no edital: {len(d.topics)}")
            for t in d.topics:
                print(f"  • [{t.order_index}] {t.title}")

asyncio.run(check())
