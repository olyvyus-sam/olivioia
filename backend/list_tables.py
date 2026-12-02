import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
import os

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")

async def main():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        result = await session.execute(text(
            "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"
        ))
        tables = [r[0] for r in result.fetchall()]
        print("TABLES:", tables)
        
        # Find attempts-like tables
        att_tables = [t for t in tables if 'attempt' in t or 'answer' in t or 'response' in t or 'submission' in t]
        print("ATTEMPT-LIKE:", att_tables)

asyncio.run(main())
