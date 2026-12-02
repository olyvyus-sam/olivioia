import asyncio
from app.db.session import async_session_factory
from sqlalchemy import text

async def check():
    async with async_session_factory() as session:
        t_count = (await session.execute(text('SELECT count(*) FROM topics'))).scalar()
        spi_count = (await session.execute(text('SELECT count(*) FROM study_plan_items'))).scalar()
        stm_count = (await session.execute(text('SELECT count(*) FROM student_topic_mastery'))).scalar()
        print('Topics:', t_count, 'StudyPlanItems:', spi_count, 'Mastery:', stm_count)
        
        # sample study_plan_items
        res = (await session.execute(text('SELECT id, topic_id, discipline_id, title, is_completed FROM study_plan_items LIMIT 5'))).all()
        for r in res:
            print('SPI:', r)

asyncio.run(check())
