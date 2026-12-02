import asyncio
import os
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy import text

DATABASE_URL = os.environ.get("DATABASE_URL", "")
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)

engine = create_async_engine(DATABASE_URL, echo=False)
Session = async_sessionmaker(engine, expire_on_commit=False)

async def check():
    async with Session() as session:
        t_count = (await session.execute(text('SELECT count(*) FROM topics'))).scalar()
        spi_count = (await session.execute(text('SELECT count(*) FROM study_plan_items'))).scalar()
        stm_count = (await session.execute(text('SELECT count(*) FROM student_topic_mastery'))).scalar()
        print('Topics:', t_count, 'StudyPlanItems:', spi_count, 'Mastery:', stm_count)
        
        # sample study_plan_items
        res = (await session.execute(text('SELECT id, topic_id, discipline_id, title, is_completed FROM study_plan_items LIMIT 5'))).all()
        for r in res:
            print('SPI:', r)
        
        # top 3 disciplines
        res2 = (await session.execute(text("SELECT id, notice_id, name, weight FROM disciplines LIMIT 5"))).all()
        for r in res2:
            print('DISC:', r)

asyncio.run(check())
