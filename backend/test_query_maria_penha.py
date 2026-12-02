import asyncio, os, re
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text, select, or_

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")

topic_title = "g. Lei Federal nº 11.340/2006: Lei Maria da Penha"
discipline_name = "Legislação (Nível Superior)"

# Clean topic title like summary_generator does:
short_topic = re.sub(r"^[a-z]\.\s*", "", topic_title)[:80]
print(f"short_topic: '{short_topic}'")

stop_words = {
    "como", "para", "sobre", "qual", "quais", "fale", "explique", "gere",
    "criar", "crie", "uma", "uns", "umas", "dos", "das", "nos", "nas",
    "pelo", "pela", "banca", "questão", "questao", "resumo", "cronograma",
    "agende", "agendar", "flashcard", "flashcards", "estudar", "estudo",
    "conhecimentos", "específicos", "professor", "nível", "superior",
}

# 1. How _retrieve_chunks_from_db extracts words:
words_agent = [
    w for w in re.findall(r"\w+", topic_title.lower())
    if len(w) > 3 and w not in stop_words
]
print(f"words in _retrieve_chunks_from_db: {words_agent}")

# 2. How summary_generator extracts keywords:
keywords_summary = [k for k in re.findall(r"\w+", short_topic.lower()) if len(k) > 3]
print(f"keywords in summary_generator: {keywords_summary}")

# Let's test the query executed by _retrieve_chunks_from_db
async def main():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        # Get user id
        res = await session.execute(text("SELECT id FROM users WHERE is_active=true LIMIT 1"))
        user_uuid = res.scalar()
        print(f"User: {user_uuid}")

        # Test _retrieve_chunks_from_db logic
        conds = [text(f"dc.text_content ILIKE '%{w}%'") for w in words_agent[:8]]
        # Check matching chunks in Legislação
        q = text("""
            SELECT d.title, dc.page_number, substring(dc.text_content from 1 for 100)
            FROM document_chunks dc
            JOIN documents d ON dc.document_id = d.id
            WHERE d.title ILIKE '%Legisla%'
              AND (dc.text_content ILIKE '%federal%' OR dc.text_content ILIKE '%11.340%' OR dc.text_content ILIKE '%2006%' OR dc.text_content ILIKE '%maria%' OR dc.text_content ILIKE '%penha%')
            ORDER BY dc.page_number
            LIMIT 15
        """)
        rows = (await session.execute(q)).fetchall()
        print(f"\nChunks matching in Legislação: {len(rows)}")
        for r in rows:
            print(f"- {r[0]} Pág {r[1]}: {r[2]}...")

asyncio.run(main())
