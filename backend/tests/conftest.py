import os
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from sqlalchemy.schema import CreateSchema, DropSchema

# Refuse application defaults before importing modules that construct the engine.
database_url = os.environ.get("DATABASE_URL")
test_database_url = make_url(database_url) if database_url else None
if (
    os.environ.get("ENVIRONMENT") != "test"
    or test_database_url is None
    or test_database_url.drivername != "postgresql+asyncpg"
    or test_database_url.host != "127.0.0.1"
    or test_database_url.database != "olivio_ci"
    or test_database_url.username != "olivio_ci"
    or test_database_url.query
):
    raise pytest.UsageError(
        "Run tests with ENVIRONMENT=test and a disposable loopback PostgreSQL "
        "DATABASE_URL using the olivio_ci role and database."
    )

from app.core.database import Base, get_db
from app.main import app


@pytest_asyncio.fixture
async def db_session():
    schema = f"test_{uuid4().hex}"
    engine = create_async_engine(
        test_database_url,
        poolclass=NullPool,
        connect_args={"server_settings": {"search_path": schema}},
    )
    try:
        async with engine.begin() as conn:
            await conn.execute(CreateSchema(schema))
            await conn.run_sync(Base.metadata.create_all)
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            yield session
    finally:
        try:
            async with engine.begin() as conn:
                await conn.execute(DropSchema(schema, cascade=True, if_exists=True))
        finally:
            await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session: AsyncSession):
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac
    finally:
        app.dependency_overrides.pop(get_db)


@pytest.fixture
def health_dependencies(monkeypatch):
    from app.api.v1.endpoints import health

    redis = AsyncMock()
    monkeypatch.setattr(health.aioredis, "from_url", lambda *args, **kwargs: redis)
    monkeypatch.setattr(health, "_check_http_service", AsyncMock(return_value="healthy"))
