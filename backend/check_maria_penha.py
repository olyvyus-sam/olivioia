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
        # 1. Documentos
        res_docs = await session.execute(text("SELECT id, title FROM documents ORDER BY title"))
        print("=== DOCUMENTOS CADASTRADOS ===")
        docs = res_docs.fetchall()
        for doc in docs:
            print(f"- [{doc[0]}] {doc[1]}")

        # 2. Tópicos de Legislação
        res_topics = await session.execute(text("""
            SELECT t.id, t.title, d.name as discipline_name
            FROM topics t
            JOIN disciplines d ON t.discipline_id = d.id
            WHERE t.title ILIKE '%Maria da Penha%' OR t.title ILIKE '%11.340%'
        """))
        print("\n=== TOPICOS COM 'Maria da Penha' ===")
        topics = res_topics.fetchall()
        for t in topics:
            print(f"ID: {t[0]} | Disc: {t[2]} | Title: {t[1]}")

        # 3. Document chunks com 'Maria da Penha' ou '11.340'
        res_chunks = await session.execute(text("""
            SELECT d.title, dc.page_number, substring(dc.text_content from 1 for 150)
            FROM document_chunks dc
            JOIN documents d ON dc.document_id = d.id
            WHERE dc.text_content ILIKE '%Maria da Penha%' OR dc.text_content ILIKE '%11.340%'
            LIMIT 10
        """))
        print("\n=== CHUNKS ENCONTRADOS SOBRE MARIA DA PENHA ===")
        chunks = res_chunks.fetchall()
        if not chunks:
            print("NENHUM CHUNK ENCONTRADO!")
        for c in chunks:
            print(f"Doc: {c[0]} (Pág {c[1]}): {c[2]}...")

asyncio.run(main())
