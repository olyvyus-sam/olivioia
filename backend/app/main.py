import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import app.models  # Garante registro de todos os modelos no metadata
from app.api.v1.api import api_router
from app.core.config import settings
from app.core.database import Base, engine
from app.core.log_redact import install_webhook_log_redaction
from app.services.catalog_pipeline import catalog_pipeline_service
from app.services.contest_dna_service import daily_maintenance_loop
from app.services.document_research_agent import continuous_ssot_monitoring_loop
from app.services.security_middleware import SecurityAndRateLimitMiddleware
from app.services.maintenance_middleware import MaintenanceEnforcementMiddleware


install_webhook_log_redaction()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Inicialização segura de serviços, tabelas do catálogo e recuperação de fila
    print(f"[{settings.PROJECT_NAME}] Inicializando serviços no ambiente '{settings.ENVIRONMENT}'...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    asyncio.create_task(catalog_pipeline_service.resume_pending_jobs_on_startup())
    maintenance_task = asyncio.create_task(daily_maintenance_loop())
    ssot_monitor_task = asyncio.create_task(continuous_ssot_monitoring_loop())
    yield
    maintenance_task.cancel()
    ssot_monitor_task.cancel()
    print(f"[{settings.PROJECT_NAME}] Encerrando conexões de forma segura.")


is_prod = str(getattr(settings, "ENVIRONMENT", "")).lower() == "production"

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=None if is_prod else f"{settings.API_V1_STR}/openapi.json",
    docs_url=None if is_prod else f"{settings.API_V1_STR}/docs",
    redoc_url=None if is_prod else f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# Segurança OWASP + Rate-Limiting em Redis
app.add_middleware(SecurityAndRateLimitMiddleware)
app.add_middleware(MaintenanceEnforcementMiddleware)

# Configuração Segura de CORS
if settings.ALLOWED_ORIGINS:
    effective_origins = (
        [
            o for o in settings.ALLOWED_ORIGINS
            if not o.startswith("http://localhost") and not o.startswith("http://127.0.0.1")
        ]
        if is_prod
        else settings.ALLOWED_ORIGINS
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=effective_origins or ["https://olivio.com.br"],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allow_headers=["*"],
    )

# Inclusão do roteador principal da v1
app.include_router(api_router, prefix=settings.API_V1_STR)


def _read_build_git_sha() -> str:
    import os
    from pathlib import Path as _P
    sha_file = _P("/app/BUILD_GIT_SHA")
    if sha_file.exists():
        val = sha_file.read_text(encoding="utf-8").strip()
        if val:
            return val
    return os.environ.get("GIT_COMMIT_SHA", "unknown")


@app.get("/", tags=["Root"])
async def root():
    return {
        "project": settings.PROJECT_NAME,
        "status": "online",
        "git_sha": _read_build_git_sha(),
        "docs": f"{settings.API_V1_STR}/docs",
    }


@app.get(f"{settings.API_V1_STR}/health", tags=["Health"])
async def api_health():
    return {
        "status": "ok",
        "project": settings.PROJECT_NAME,
        "git_sha": _read_build_git_sha(),
    }
