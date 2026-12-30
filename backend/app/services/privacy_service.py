"""
Serviço de Governança Jurídica, Privacidade e Conformidade LGPD do Moy IA.
Gerencia versionamento de documentos (SHA-256), histórico imutável de aceites,
consentimentos opcionais, logs de cookies e solicitações de titulares (DSAR).
"""
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException
from app.core.config import settings
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.legal_documents import DRAFT_LEGAL_DOCUMENTS, has_publication_approval, has_unresolved_markers

SLA_DAYS_BY_CATEGORY: Dict[str, int] = {
    "access": 15,
    "portability": 15,
    "correction": 5,
    "revocation": 5,
    "deletion": 15,
    "automated_review": 15,
    "cancellation_refund": 7,  # CDC Art. 49
    "other": 15,
}

CATEGORY_LABELS: Dict[str, str] = {
    "access": "Acesso aos dados pessoais",
    "portability": "Portabilidade de dados",
    "correction": "Correção de dados cadastrais",
    "revocation": "Revogação de consentimento",
    "deletion": "Exclusão de conta e dados",
    "automated_review": "Revisão de decisão automatizada (Art. 20 LGPD)",
    "cancellation_refund": "Cancelamento e direito de arrependimento (Art. 49 CDC)",
    "other": "Outra solicitação de privacidade",
}

DEFAULT_TERMS_V1_SUMMARY = (
    "Versão inicial oficial (1.0) dos Termos de Uso do Moy IA — "
    "publicada em 05/12/2026 por Olivio Pereira Ferreira (CNPJ 39.936.344/0001-42)."
)

DEFAULT_PRIVACY_V1_SUMMARY = (
    "Versão inicial oficial (1.0) da Política de Privacidade do Moy IA — "
    "conformidade LGPD (Lei nº 13.709/2018) e Marco Civil da Internet, publicada em 05/12/2026."
)

# Textos integrais oficiais v1.0 (hash SHA-256 calculado dinamicamente na inicialização)
DEFAULT_TERMS_V1_CONTENT = """TERMOS DE USO — Moy IA
Última atualização: 5 de dezembro de 2026

1. Sobre o Moy IA — Plataforma digital de tecnologia educacional com IA para preparação para concursos públicos (https://olivio.com.br).
2. Cadastro e conta de usuário — Conta pessoal e intransferível; contratação de planos pagos destinada a maiores de 18 anos ou legalmente capazes.
3. Utilização da inteligência artificial — Conteúdos gerados por IA podem conter imprecisões; consultar sempre editais, leis e gabaritos oficiais.
4. Finalidade educacional e ausência de garantia de aprovação — Ferramenta de apoio; não garante aprovação, classificação ou posse.
5. Planos, assinaturas e pagamentos — Condições comerciais apresentadas antes da contratação; alterações não afetam períodos já pagos.
6. Cancelamento e direito de arrependimento — Direito de arrependimento em 7 dias (Art. 49 do CDC) com restituição integral sem multas.
7. Utilização adequada da plataforma — Proibição de fraude, compartilhamento de credenciais, extração automatizada ou uso ilícito.
8. Propriedade intelectual — Licença pessoal, limitada, não exclusiva e intransferível.
9. Disponibilidade e manutenção — Manutenções preventivas/corretivas comunicadas sempre que possível.
10. Serviços e conteúdos de terceiros — IA, pagamentos, infraestrutura e comunicação.
11. Privacidade e proteção de dados — Conforme Política de Privacidade e LGPD (Lei nº 13.709/2018).
12. Suspensão e encerramento da conta — Possibilidade de encerramento pelo usuário e medidas proporcionais em caso de violação.
13. Alterações nos Termos de Uso — Comunicação prévia de mudanças relevantes sem restrição retroativa de direitos.
14. Legislação aplicável — CDC, Marco Civil da Internet e LGPD.
15. Atendimento e contato — Olivio Pereira Ferreira | CNPJ: 39.936.344/0001-42 | Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa - PB | suporte@olivio.com.br."""

DEFAULT_PRIVACY_V1_CONTENT = """POLÍTICA DE PRIVACIDADE — Moy IA
Última atualização: 5 de dezembro de 2026

1. Controlador dos dados pessoais — Olivio Pereira Ferreira | CNPJ: 39.936.344/0001-42 | Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa PB | Canal de privacidade: suporte@olivio.com.br.
2. Dados pessoais coletados — Cadastrais, educacionais, interações com IA, técnicos/navegação e financeiros/pagamento.
3. Finalidades do tratamento dos dados — Execução educacional, personalização, assinaturas, segurança e obrigações legais.
4. Bases legais para o tratamento — Execução de contrato, obrigação legal, legítimo interesse, consentimento e exercício regular de direitos (LGPD).
5. Utilização de inteligência artificial — Uso de API Gemini (Google) com minimização de dados pessoais desnecessários.
6. Personalização e decisões automatizadas — Finalidade educacional; direito à revisão nos termos do Art. 20 da LGPD.
7. Compartilhamento de dados pessoais — Não comercializamos dados; compartilhamento estritamente necessário com prestadores tecnológicos.
8. Transferência internacional de dados — Observância à LGPD e regulamentação da ANPD.
9. Cookies e tecnologias semelhantes — Essenciais, desempenho/análise, personalização e marketing mediante base legal/consentimento.
10. Comunicações e marketing — Comunicações promocionais opcionais e revogáveis; mensagens essenciais mantidas enquanto necessárias.
11. Armazenamento e retenção dos dados — Prazo necessário às finalidades, Marco Civil e obrigações legais/fiscais.
12. Segurança das informações — Protocolos seguros, controle de acesso, backups e resposta a incidentes.
13. Direitos dos titulares — Acesso, correção, eliminação, portabilidade, revogação, revisão e petição à ANPD (suporte@olivio.com.br).
14. Exclusão da conta — Respeitadas hipóteses legais de conservação fiscal/financeira e eliminação progressiva de backups.
15. Privacidade de crianças e adolescentes — Observância ao melhor interesse e LGPD.
16. Links e serviços externos — Políticas próprias de terceiros.
17. Atualizações desta Política — Versão vigente no site com data de atualização.
18. Canal de atendimento e privacidade — suporte@olivio.com.br."""


def compute_sha256(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def hash_ip(raw_ip: Optional[str]) -> Optional[str]:
    if not raw_ip:
        return None
    return hashlib.sha256(raw_ip.strip().encode("utf-8")).hexdigest()[:24]


def generate_protocol() -> str:
    day = datetime.now(timezone.utc).strftime("%Y%m%d")
    code = secrets.token_hex(2).upper()
    return f"LGPD-{day}-{code}"


_SCHEMA_READY = False


async def ensure_privacy_schema(db: AsyncSession) -> None:
    """Cria as 5 tabelas auditáveis de LGPD/conformidade de forma idempotente e sem alterar tabelas existentes."""
    global _SCHEMA_READY
    if _SCHEMA_READY:
        return

    ddl_statements = [
        """
        CREATE TABLE IF NOT EXISTS legal_documents (
            id UUID PRIMARY KEY,
            identifier VARCHAR(80),
            doc_type VARCHAR(40) NOT NULL,
            version VARCHAR(32) NOT NULL,
            title VARCHAR(255) NOT NULL,
            content_markdown TEXT NOT NULL,
            content_sha256 VARCHAR(64) NOT NULL,
            change_summary TEXT,
            history TEXT,
            published_at TIMESTAMPTZ,
            effective_at TIMESTAMPTZ,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            requires_reacceptance BOOLEAN NOT NULL DEFAULT FALSE,
            approved_by VARCHAR(160),
            approved_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (doc_type, version)
        )
        """,
        """
        ALTER TABLE legal_documents ADD COLUMN IF NOT EXISTS identifier VARCHAR(80)
        """,
        """
        ALTER TABLE legal_documents ADD COLUMN IF NOT EXISTS history TEXT
        """,
        """
        ALTER TABLE legal_documents ADD COLUMN IF NOT EXISTS approved_by VARCHAR(160)
        """,
        """
        ALTER TABLE legal_documents ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ
        """,
        """
        ALTER TABLE legal_documents ALTER COLUMN version TYPE VARCHAR(32)
        """,
        """
        ALTER TABLE legal_documents ALTER COLUMN published_at DROP NOT NULL
        """,
        """
        ALTER TABLE legal_documents ALTER COLUMN effective_at DROP NOT NULL
        """,
        """
        CREATE TABLE IF NOT EXISTS user_legal_acceptances (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            document_id UUID REFERENCES legal_documents(id),
            doc_type VARCHAR(40) NOT NULL,
            document_version VARCHAR(32) NOT NULL,
            document_sha256 VARCHAR(64) NOT NULL,
            acceptance_type VARCHAR(40) NOT NULL,
            origin VARCHAR(40) NOT NULL DEFAULT 'register',
            method VARCHAR(40) NOT NULL DEFAULT 'explicit_checkbox',
            ip_hash VARCHAR(64),
            user_agent VARCHAR(255),
            accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        ALTER TABLE user_legal_acceptances ALTER COLUMN document_version TYPE VARCHAR(32)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_user_legal_acceptances_user
        ON user_legal_acceptances (user_id, doc_type, accepted_at DESC)
        """,
        """
        CREATE TABLE IF NOT EXISTS user_consents (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            consent_type VARCHAR(50) NOT NULL,
            granted BOOLEAN NOT NULL,
            origin VARCHAR(40) NOT NULL DEFAULT 'register',
            purpose VARCHAR(255) NOT NULL,
            recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_user_consents_user_type
        ON user_consents (user_id, consent_type, recorded_at DESC)
        """,
        """
        CREATE TABLE IF NOT EXISTS cookie_consent_logs (
            id UUID PRIMARY KEY,
            session_id VARCHAR(80) NOT NULL,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            essential BOOLEAN NOT NULL DEFAULT TRUE,
            functional BOOLEAN NOT NULL DEFAULT FALSE,
            analytics BOOLEAN NOT NULL DEFAULT FALSE,
            marketing BOOLEAN NOT NULL DEFAULT FALSE,
            choice_method VARCHAR(30) NOT NULL,
            recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS privacy_requests (
            id UUID PRIMARY KEY,
            protocol VARCHAR(40) UNIQUE NOT NULL,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category VARCHAR(40) NOT NULL,
            status VARCHAR(30) NOT NULL DEFAULT 'open',
            sla_days INTEGER NOT NULL DEFAULT 15,
            due_at TIMESTAMPTZ NOT NULL,
            description TEXT NOT NULL,
            admin_response TEXT,
            assigned_to VARCHAR(120),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            closed_at TIMESTAMPTZ
        )
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_privacy_requests_user
        ON privacy_requests (user_id, created_at DESC)
        """,
    ]

    for stmt in ddl_statements:
        await db.execute(sa_text(stmt))

    # Seed v1.0 dos documentos oficiais (idempotente — nunca sobrescreve versões existentes)
    for doc_type, title, content, summary in (
        ("terms_of_use", "Termos de Uso — Moy IA", DEFAULT_TERMS_V1_CONTENT, DEFAULT_TERMS_V1_SUMMARY),
        ("privacy_policy", "Política de Privacidade — Moy IA", DEFAULT_PRIVACY_V1_CONTENT, DEFAULT_PRIVACY_V1_SUMMARY),
    ):
        exists = (
            await db.execute(
                sa_text("SELECT id FROM legal_documents WHERE doc_type = :dt LIMIT 1"),
                {"dt": doc_type},
            )
        ).scalar_one_or_none()
        if not exists:
            await db.execute(
                sa_text("""
                    INSERT INTO legal_documents
                        (id, doc_type, version, title, content_markdown, content_sha256,
                         change_summary, published_at, effective_at, status, requires_reacceptance)
                    VALUES
                        (:id, :doc_type, '1.0', :title, :content, :sha,
                         :summary, '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z', :initial_status, FALSE)
                """),
                {
                    "id": str(uuid.uuid4()),
                    "doc_type": doc_type,
                    "title": title,
                    "content": content,
                    "sha": compute_sha256(content),
                    "summary": summary,
                    "initial_status": "archived" if settings.BRAND_NAME.strip().casefold() == "moy" else "active",
                },
            )

    # Rascunhos comerciais D2.1: nunca sobrescrevem versões existentes e não
    # são retornados como ativos. Publicação exige fluxo administrativo com
    # aprovação explícita e sem marcadores abertos.
    for draft in DRAFT_LEGAL_DOCUMENTS:
        exists = (
            await db.execute(
                sa_text(
                    "SELECT id FROM legal_documents WHERE doc_type = :dt AND version = :ver LIMIT 1"
                ),
                {"dt": draft["doc_type"], "ver": draft["version"]},
            )
        ).scalar_one_or_none()
        if exists:
            continue
        await db.execute(
            sa_text("""
                INSERT INTO legal_documents
                    (id, identifier, doc_type, version, title, content_markdown, content_sha256,
                     change_summary, history, published_at, effective_at, status,
                     requires_reacceptance, approved_by, approved_at)
                VALUES
                    (:id, :identifier, :doc_type, :version, :title, :content, :sha,
                     :summary, :history, NULL, NULL, 'draft', :reacc, NULL, NULL)
            """),
            {
                "id": str(uuid.uuid4()),
                "identifier": draft["identifier"],
                "doc_type": draft["doc_type"],
                "version": draft["version"],
                "title": draft["title"],
                "content": draft["content_markdown"],
                "sha": draft["content_sha256"],
                "summary": draft["change_summary"],
                "history": draft["history"],
                "reacc": bool(draft["requires_reacceptance"]),
            },
        )

    await db.commit()
    _SCHEMA_READY = True


async def get_active_documents(db: AsyncSession) -> Dict[str, Dict[str, Any]]:
    await ensure_privacy_schema(db)
    rows = (
        await db.execute(
            sa_text("""
                SELECT id, identifier, doc_type, version, title, content_sha256, change_summary,
                       published_at, effective_at, status, requires_reacceptance
                FROM legal_documents
                WHERE status = 'active'
                ORDER BY published_at DESC NULLS LAST
            """)
        )
    ).mappings().all()
    out: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        if r["doc_type"] not in out:
            out[r["doc_type"]] = {
                "id": str(r["id"]),
                "identifier": r["identifier"],
                "doc_type": r["doc_type"],
                "version": r["version"],
                "title": r["title"],
                "content_sha256": r["content_sha256"],
                "change_summary": r["change_summary"],
                "published_at": r["published_at"].isoformat() if r["published_at"] else None,
                "effective_at": r["effective_at"].isoformat() if r["effective_at"] else None,
                "requires_reacceptance": bool(r["requires_reacceptance"]),
            }
    return out


async def moy_consent_documents(db: AsyncSession, *, checkout: bool = False) -> dict:
    """Return the exact published pair that may be shown for explicit consent."""
    await ensure_privacy_schema(db)
    rows = (await db.execute(sa_text("""
        SELECT id, doc_type, identifier, title, version, content_markdown, content_sha256,
               approved_at, approved_by, effective_at <= NOW() AS effective
        FROM legal_documents WHERE status = 'active'
          AND (doc_type IN ('terms_of_use', 'privacy_policy') OR (:checkout AND doc_type = 'cancellation_refund'))
        ORDER BY doc_type FOR SHARE
    """), {"checkout": checkout})).mappings().all()
    documents = {}
    for row in rows:
        kind = row["doc_type"]
        if (kind in documents or not row["effective"] or not row["approved_at"]
                or not row["approved_by"] or not (row["identifier"] or "").startswith("MOY-")
                or has_unresolved_markers(row["content_markdown"])
                or not has_publication_approval(kind, row["version"], row["content_markdown"])
                or compute_sha256(row["content_markdown"]) != row["content_sha256"]):
            return {}
        documents[kind] = {key: row[key] for key in (
            "id", "identifier", "doc_type", "version", "title", "content_markdown", "content_sha256"
        )}
    return documents if len(documents) == (3 if checkout else 2) else {}


async def check_presented_documents(db: AsyncSession, presented: Optional[dict]) -> Optional[dict]:
    if settings.BRAND_NAME.strip().casefold() != "moy":
        return None
    documents = await moy_consent_documents(db)
    expected = {kind: {"id": str(d["id"]), "version": d["version"], "content_sha256": d["content_sha256"]}
                for kind, d in documents.items()}
    if not expected or presented != expected:
        raise HTTPException(status_code=409, detail={
            "code": "LEGAL_DOCUMENTS_UNAVAILABLE_OR_CHANGED",
            "message": "Os documentos para aceite precisam estar aprovados e corresponder à versão exibida."
        })
    return documents


async def record_user_acceptance(
    db: AsyncSession,
    user_id: uuid.UUID,
    origin: str = "register",
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    acceptance_override: Optional[str] = None,
    verified_documents: Optional[dict] = None,
) -> None:
    """Registra aceite dos Termos de Uso e ciência da Política de Privacidade de forma imutável."""
    if settings.BRAND_NAME.strip().casefold() == "moy" and not verified_documents:
        raise HTTPException(409, detail={"code": "LEGAL_DOCUMENTS_UNAVAILABLE_OR_CHANGED"})
    active_docs = verified_documents if verified_documents is not None else await get_active_documents(db)
    ip_h = hash_ip(ip_address)
    ua = (user_agent or "")[:250] or None

    for doc_type, default_acc_type in (
        ("terms_of_use", "terms_acceptance"),
        ("privacy_policy", "privacy_acknowledgement"),
    ):
        doc = active_docs.get(doc_type)
        if not doc:
            continue
        await db.execute(
            sa_text("""
                INSERT INTO user_legal_acceptances
                    (id, user_id, document_id, doc_type, document_version, document_sha256,
                     acceptance_type, origin, method, ip_hash, user_agent)
                VALUES
                    (:id, :uid, :doc_id, :doc_type, :ver, :sha,
                     :acc_type, :origin, 'explicit_checkbox', :ip_hash, :ua)
            """),
            {
                "id": str(uuid.uuid4()),
                "uid": str(user_id),
                "doc_id": doc["id"],
                "doc_type": doc_type,
                "ver": doc["version"],
                "sha": doc["content_sha256"],
                "acc_type": acceptance_override or default_acc_type,
                "origin": origin,
                "ip_hash": ip_h,
                "ua": ua,
            },
        )


async def record_consent_event(
    db: AsyncSession,
    user_id: uuid.UUID,
    consent_type: str,
    granted: bool,
    origin: str,
    purpose: str,
) -> None:
    await ensure_privacy_schema(db)
    await db.execute(
        sa_text("""
            INSERT INTO user_consents (id, user_id, consent_type, granted, origin, purpose)
            VALUES (:id, :uid, :ctype, :granted, :origin, :purpose)
        """),
        {
            "id": str(uuid.uuid4()),
            "uid": str(user_id),
            "ctype": consent_type,
            "granted": bool(granted),
            "origin": origin,
            "purpose": purpose[:250],
        },
    )


async def get_latest_user_consents(db: AsyncSession, user_id: uuid.UUID) -> Dict[str, bool]:
    await ensure_privacy_schema(db)
    rows = (
        await db.execute(
            sa_text("""
                SELECT DISTINCT ON (consent_type) consent_type, granted
                FROM user_consents
                WHERE user_id = :uid
                ORDER BY consent_type, recorded_at DESC
            """),
            {"uid": str(user_id)},
        )
    ).all()
    defaults = {
        "marketing_promotional": False,
        "newsletter": False,
        "exam_alerts": False,
        "study_reminders": False,
        "product_updates": False,
    }
    for ctype, granted in rows:
        defaults[ctype] = bool(granted)
    return defaults
