from typing import List, Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    SQL_ECHO: bool = False
    PROJECT_NAME: str = "Plataforma Concursos IA"

    # Parametrização Multi-Marca (padrão preserva Moy IA integralmente)
    BRAND_NAME: str = "Moy IA"
    BRAND_LEGAL_NAME: str = "Olivio Pereira Ferreira"
    BRAND_CNPJ: str = "39.936.344/0001-42"
    SUPPORT_EMAIL: str = "suporte@olivio.com.br"
    CONTACT_EMAIL: str = "contato@olivio.com.br"
    ADMIN_LOGIN_DOMAIN: str = "olivio.com.br"
    MOY_CONTRACT_ACTIVE: bool = False
    MOY_LEGAL_APPROVALS: dict[str, dict[str, str]] = {}
    API_V1_STR: str = "/api/v1"

    # Segurança & JWT
    SECRET_KEY: str = "concurso_dev_insecure_secret_key_change_in_production_min_32_bytes"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 30  # 30 dias
    ADMIN_SESSION_TTL_HOURS: int = 8
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Banco Relacional PostgreSQL (Assíncrono)
    CONCURSO_DB_USER: str = "concurso_user"
    CONCURSO_DB_PASSWORD: str = "concurso_dev_password_secret"
    CONCURSO_DB_HOST: str = "concurso-postgres"
    CONCURSO_DB_PORT: int = 5432
    CONCURSO_DB_NAME: str = "concurso_db"
    DATABASE_URL: str = "postgresql+asyncpg://concurso_user:concurso_dev_password_secret@concurso-postgres:5432/concurso_db"

    # Cache & Filas Redis
    CONCURSO_REDIS_HOST: str = "concurso-redis"
    CONCURSO_REDIS_PORT: int = 6379
    CONCURSO_REDIS_PASSWORD: str = "concurso_redis_dev_secret"
    REDIS_URL: str = "redis://:concurso_redis_dev_secret@concurso-redis:6379/0"

    # Banco Vetorial Qdrant Dedicado
    CONCURSO_QDRANT_HOST: str = "concurso-qdrant"
    CONCURSO_QDRANT_PORT: int = 6333
    CONCURSO_QDRANT_URL: str = "http://concurso-qdrant:6333"
    CONCURSO_QDRANT_COLLECTION: str = "concurso_knowledge_v1"
    CONCURSO_EMBEDDING_DIM: int = 1024

    # Servidor Ollama Dedicado (Isolado da Loja Comercial)
    CONCURSO_OLLAMA_BASE_URL: str = "http://concurso-ollama:11434"
    CONCURSO_OLLAMA_CHAT_MODEL: str = "qwen2.5:7b-instruct-q4_K_M"
    CONCURSO_OLLAMA_EMBED_MODEL: str = "bge-m3"

    # Piloto Experimental NVIDIA Nemotron 3.5 Lightning (exclusivo homologação, desativado por padrão)
    NVIDIA_LIGHTNING_STAGING_ENABLED: bool = False
    NVIDIA_LIGHTNING_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_LIGHTNING_MODEL: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    NVIDIA_LIGHTNING_TIMEOUT_SECONDS: float = 30.0
    NVIDIA_LIGHTNING_TEMPERATURE: float = 0.35
    NVIDIA_LIGHTNING_TOP_P: float = 0.95
    NVIDIA_LIGHTNING_MAX_TOKENS: int = 2048
    NVIDIA_LIGHTNING_ENABLE_THINKING: bool = False
    NVIDIA_LIGHTNING_REASONING_BUDGET: int = 0

    # MOY Question Gateway — API das Questões (Plano Pro — R$ 39,90/mês)
    # Chave exclusivamente no backend. Proibido NEXT_PUBLIC_, logs, respostas HTTP ou commits.
    API_DAS_QUESTOES_API_KEY: str = ""
    API_DAS_QUESTOES_BASE_URL: str = "https://api.apidasquestoes.com.br/api/v1"
    API_DAS_QUESTOES_V2_BASE_URL: str = "https://api.apidasquestoes.com.br/api/v2"
    API_DAS_QUESTOES_ENABLED: bool = True
    API_DAS_QUESTOES_TIMEOUT_SECONDS: float = 15.0
    API_DAS_QUESTOES_PLAN: str = "PRO"
    API_DAS_QUESTOES_MONTHLY_COST_BRL: float = 39.90
    API_DAS_QUESTOES_MONTHLY_REQUEST_LIMIT: int = 50000
    API_DAS_QUESTOES_MONTHLY_QUESTION_LIMIT: int = 20000
    API_DAS_QUESTOES_RATE_LIMIT_PER_MIN: int = 120
    API_DAS_QUESTOES_CACHE_TTL_DAYS: int = 30
    API_DAS_QUESTOES_HOMOLOG_REQUEST_BUDGET: int = 250
    API_DAS_QUESTOES_HOMOLOG_QUESTION_BUDGET: int = 200
    API_DAS_QUESTOES_ENFORCE_HOMOLOG_BUDGET: bool = True
    API_DAS_QUESTOES_ALERT_THRESHOLDS: List[int] = [50, 75, 90, 95]

    # MCP Server Legado (Olivio AI — desacoplado por padrão na MOY)
    CONCURSO_MCP_URL: str = "http://concurso-mcp:8080"

    # MOY MCP Intelligence Gateway (Infraestrutura independente — PCI Concursos primária)
    MOY_MCP_ENABLED: bool = True
    MOY_MCP_PRIMARY_PROVIDER: str = "pci_concursos"
    MOY_PCI_MCP_URL: str = "https://mcp.pciconcursos.com.br/mcp"
    MOY_MCP_OFFICIAL_SOURCE_VALIDATION: bool = True
    MOY_MCP_TIMEOUT_SECONDS: float = 12.0
    MOY_MCP_CACHE_TTL_SECONDS: int = 900
    MOY_MCP_RATE_LIMIT_PER_MIN: int = 60
    MOY_MCP_LEGACY_FALLBACK_ENABLED: bool = False

    # Gateway de Pagamento — AbacatePay (API v2 — PIX e Checkout)
    PAYMENTS_ENABLED: bool = True
    PAYMENT_PROVIDER: str = "abacatepay"
    CHECKOUT_ENABLED: bool = True
    RECURRING_BILLING_ENABLED: bool = False
    PUBLIC_PRICING_ENABLED: bool = True
    TRIAL_DURATION_HOURS: int = 168  # Exatamente 7 dias (168 horas)
    MOY_CARD_SANDBOX: bool = False
    MOY_CARD_PRODUCTION_ENABLED: bool = False
    ABACATEPAY_CHECKOUT_PUBLIC_KEY: str = ""
    ABACATEPAY_API_KEY: str = ""
    ABACATEPAY_API_URL: str = "https://api.abacatepay.com/v2"
    ABACATEPAY_WEBHOOK_SECRET: str = ""
    ABACATEPAY_PUBLIC_KEY: str = (
        "t9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4"
        "L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4"
        "IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiD"
        "kMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9"
    )
    ABACATEPAY_PRODUCT_TRIMESTRAL: str = ""
    ABACATEPAY_PRODUCT_SEMESTRAL: str = ""
    ABACATEPAY_PRODUCT_ANUAL: str = ""
    FRONTEND_BASE_URL: str = "https://olivio.com.br"

    # Storage Local e Ingestão
    STORAGE_DIR: str = "/app/storage"
    MAX_UPLOAD_SIZE_BYTES: int = 50 * 1024 * 1024
    ALLOWED_EXTENSIONS: List[str] = [".pdf", ".txt", ".md", ".docx"]

    # CORS
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://olivio.com.br",
    ]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, (list, str)):
            return v
        raise ValueError(v)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )


settings = Settings()
