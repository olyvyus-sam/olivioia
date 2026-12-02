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
        res = await session.execute(text("""
            SELECT dc.page_number, substring(dc.text_content from 1 for 200)
            FROM document_chunks dc
            JOIN documents d ON dc.document_id = d.id
            WHERE d.title ILIKE '%Legisla%'
              AND dc.page_number BETWEEN 101 AND 120
            ORDER BY dc.page_number
        """))
        rows = res.fetchall()
        print(f"Páginas 101 a 120 de Legislação ({len(rows)} encontradas):")
        for r in rows:
            print(f"- Pág {r[0]}: {r[1]}...\n")

asyncio.run(main())
