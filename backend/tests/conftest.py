import hashlib
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text as sa_text

from app.core.config import settings
from app.core.database import AsyncSessionLocal, engine
from app.main import app

# Synthetic, test-only legal fixtures. They are never used by production code
# and do not represent published legal documents. They exist solely to exercise
# the real acceptance/verification flow against an isolated test database.
TEST_LEGAL_DOCUMENTS = {
    "terms_of_use": (
        "MOY-TEST-TERMS-1.0",
        "test-1.0",
        "Termos de Uso - Fixture Sintetica de Teste",
        "# Termos de Uso - Fixture Sintetica de Teste\n\nDocumento exclusivo para testes automatizados isolados em banco descartavel. Nao constitui documento juridico publicado.",
    ),
    "privacy_policy": (
        "MOY-TEST-PRIVACY-1.0",
        "test-1.0",
        "Politica de Privacidade - Fixture Sintetica de Teste",
        "# Politica de Privacidade - Fixture Sintetica de Teste\n\nDocumento exclusivo para testes automatizados isolados em banco descartavel. Nao constitui documento juridico publicado.",
    ),
}


@pytest_asyncio.fixture(autouse=True)
async def _fresh_async_engine_pool():
    # Each pytest-asyncio test may run on a fresh event loop; discard pooled
    # asyncpg connections from the previous loop before and after each test.
    await engine.dispose()
    yield
    await engine.dispose()


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest_asyncio.fixture
async def moy_test_legal_documents(monkeypatch):
    from app.services.privacy_service import ensure_privacy_schema

    docs = {}
    approvals = {}
    async with AsyncSessionLocal() as db:
        await ensure_privacy_schema(db)
        for kind, (identifier, version, title, content) in TEST_LEGAL_DOCUMENTS.items():
            sha = hashlib.sha256(content.encode("utf-8")).hexdigest()
            existing = (
                await db.execute(
                    sa_text(
                        "SELECT id FROM legal_documents WHERE doc_type = :dt AND version = :ver"
                    ),
                    {"dt": kind, "ver": version},
                )
            ).scalar_one_or_none()
            if existing:
                doc_id = existing
                await db.execute(
                    sa_text(
                        """
                        UPDATE legal_documents
                        SET identifier = :identifier, title = :title,
                            content_markdown = :content, content_sha256 = :sha,
                            status = 'active', approved_by = 'test-fixture-only',
                            approved_at = NOW(), effective_at = NOW(), published_at = NOW(),
                            history = NULL
                        WHERE id = :id
                        """
                    ),
                    {
                        "identifier": identifier,
                        "title": title,
                        "content": content,
                        "sha": sha,
                        "id": doc_id,
                    },
                )
            else:
                doc_id = uuid.uuid4()
                await db.execute(
                    sa_text(
                        """
                        INSERT INTO legal_documents
                            (id, identifier, doc_type, version, title, content_markdown,
                             content_sha256, change_summary, published_at, effective_at,
                             status, requires_reacceptance, approved_by, approved_at)
                        VALUES
                            (:id, :identifier, :dt, :ver, :title, :content,
                             :sha, 'fixture sintetica de teste', NOW(), NOW(),
                             'active', FALSE, 'test-fixture-only', NOW())
                        """
                    ),
                    {
                        "id": doc_id,
                        "identifier": identifier,
                        "dt": kind,
                        "ver": version,
                        "title": title,
                        "content": content,
                        "sha": sha,
                    },
                )
            approvals[kind] = {version: sha}
            docs[kind] = {
                "id": str(doc_id),
                "version": version,
                "content_sha256": sha,
            }
        await db.commit()

    monkeypatch.setattr(settings, "MOY_LEGAL_APPROVALS", approvals, raising=False)
    try:
        yield docs
    finally:
        async with AsyncSessionLocal() as db:
            await db.execute(
                sa_text("UPDATE legal_documents SET status = 'archived' WHERE identifier LIKE 'MOY-TEST-%'")
            )
            await db.commit()

@pytest_asyncio.fixture
async def seeded_free_study_questions():
    """Seed deterministic synthetic questions in the disposable test database only."""
    from app.models.question import Question, QuestionTypeEnum
    from sqlalchemy import func, select

    async with AsyncSessionLocal() as db:
        # The other tests may have left five private questions. Count only
        # free, shared rows actually eligible for the new student's pool.
        from app.api.v1.endpoints.simulated_exams import _base_simulator_question_query
        pool = _base_simulator_question_query(None).subquery()
        existing = await db.scalar(select(func.count()).select_from(pool))
        if existing < 5:
            for idx in range(existing, 5):
                db.add(Question(
                    statement=f"Questão sintética de teste {idx + 1}: princípio constitucional da administração pública.",
                    options_json=[
                        {"letter": "A", "text": "Alternativa A"},
                        {"letter": "B", "text": "Alternativa B"},
                        {"letter": "C", "text": "Alternativa C"},
                        {"letter": "D", "text": "Alternativa D"},
                        {"letter": "E", "text": "Alternativa E"},
                    ],
                    correct_option="A",
                    justification="Alternativa A correta na fixture isolada de teste.",
                    distractor_explanations={"B": "Incorreta", "C": "Incorreta", "D": "Incorreta", "E": "Incorreta"},
                    source_reference="Fixture sintética de teste",
                    cognitive_skill="Aplicação de Norma",
                    question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
                    difficulty_level=2,
                    is_ai_generated=False,
                    official_exam_name="Fixture de Teste",
                    review_status="approved",
                    taxonomic_metadata={},
                    content_hash=None,
                    exam_id=None,
                    discipline_id=None,
                    topic_id=None,
                    board_id=None,
                    paper_id=None,
                ))
            await db.commit()
