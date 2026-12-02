import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import app.models  # Garante registro de todos os modelos no metadata
from app.api.v1.api import api_router
from app.core.config import settings
from app.core.database import Base, engine
from app.services.catalog_pipeline import catalog_pipeline_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Inicialização segura de serviços, tabelas do catálogo e recuperação de fila
    print(f"[{settings.PROJECT_NAME}] Inicializando serviços no ambiente '{settings.ENVIRONMENT}'...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    asyncio.create_task(catalog_pipeline_service.resume_pending_jobs_on_startup())
    yield
    print(f"[{settings.PROJECT_NAME}] Encerrando conexões de forma segura.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# Configuração Segura de CORS
if settings.ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allow_headers=["*"],
    )

# Inclusão do roteador principal da v1
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/", tags=["Root"])
async def root():
    return {
        "project": settings.PROJECT_NAME,
        "status": "online",
        "docs": f"{settings.API_V1_STR}/docs",
    }
