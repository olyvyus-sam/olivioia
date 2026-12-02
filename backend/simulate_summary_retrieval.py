import asyncio, os, re
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text, select, or_
from app.models.document import Document, DocumentChunk
from app.services.summary_generator import SummaryGeneratorService

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")

topic_title = "g. Lei Federal nº 11.340/2006: Lei Maria da Penha"
discipline_name = "Legislação (Nível Superior)"
short_topic = re.sub(r"^[a-z]\.\s*", "", topic_title)[:80]
keywords = [k for k in re.findall(r"\w+", short_topic.lower()) if len(k) > 3]

async def test_summary_retrieval():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        res = await session.execute(text("SELECT id FROM users WHERE is_active=true LIMIT 1"))
        user_id = res.scalar()

        # Exact logic of summary_generator.py:
        conditions = [DocumentChunk.text_content.ilike(f"%{kw}%") for kw in keywords[:8]]
        stmt = (
            select(DocumentChunk, Document.title)
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(Document.user_id == user_id)
            .where(or_(*conditions))
            .where(~Document.title.ilike("%Edital Completo%"))
            .order_by(DocumentChunk.page_number.asc())
            .limit(8)
        )
        res = await session.execute(stmt)
        lexical_chunks = []
        for chunk_obj, doc_title in res.all():
            if "Sumário" in chunk_obj.text_content and chunk_obj.page_number <= 3:
                continue
            lexical_chunks.append({
                "title": doc_title,
                "page": chunk_obj.page_number,
                "text": chunk_obj.text_content,
            })

        print(f"Total lexical chunks retornados: {len(lexical_chunks)}")
        for ch in lexical_chunks:
            # How many keywords match?
            matched = [k for k in keywords if k in ch['text'].lower()]
            print(f"- {ch['title']} Pág {ch['page']} | matched keywords: {matched}")

        # Now sort by relevance like summary_generator does:
        def chunk_relevance(ch):
            txt_lower = ch["text"].lower()
            return sum(1 for term in keywords if term in txt_lower)

        lexical_chunks.sort(key=chunk_relevance, reverse=True)
        print("\nApós ordenação por relevância:")
        for ch in lexical_chunks[:4]:
            matched = [k for k in keywords if k in ch['text'].lower()]
            print(f"- {ch['title']} Pág {ch['page']} | count={len(matched)} | text[:80]={ch['text'][:80]!r}")

asyncio.run(test_summary_retrieval())
