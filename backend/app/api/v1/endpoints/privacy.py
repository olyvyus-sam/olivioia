"""
Endpoints públicos, autenticados (Central de Privacidade) e administrativos
de Privacidade, Documentos Jurídicos, Cookies, Cancelamento/Arrependimento e LGPD.
"""
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select, text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import verify_password
from app.models.subscription import AccessEntitlement, AccessStateEnum, Subscription, SubscriptionEvent
from app.models.user import User, UserPreference, UserRoleEnum
from app.services.privacy_service import (
    CATEGORY_LABELS,
    check_presented_documents,
    moy_consent_documents,
    SLA_DAYS_BY_CATEGORY,
    compute_sha256,
    ensure_privacy_schema,
    generate_protocol,
    get_active_documents,
    get_latest_user_consents,
    record_consent_event,
    record_user_acceptance,
)
from app.services.cancellation_service import (
    CancellationError,
    apply_admin_action,
    create_cancellation_request,
    list_cancellations_admin,
    list_user_cancellations,
    register_manual_refund,
)
from app.services.commercial_rules import OFFICIAL_CONTACTS, public_commercial_rules
from app.services.legal_documents import LEGAL_DOC_TYPES, has_publication_approval, has_unresolved_markers

router = APIRouter()


def _require_admin(user: User) -> None:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str != "admin" and user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores.",
        )


class CookieConsentPayload(BaseModel):
    session_id: str = Field(..., min_length=6, max_length=80)
    functional: bool = False
    analytics: bool = False
    marketing: bool = False
    choice_method: str = Field(default="custom", max_length=30)


class CommunicationPrefsPayload(BaseModel):
    marketing_promotional: bool = False
    newsletter: bool = False
    exam_alerts: bool = False
    study_reminders: bool = False
    product_updates: bool = False


class PrivacyRequestCreate(BaseModel):
    category: str = Field(..., max_length=40)
    description: str = Field(..., min_length=8, max_length=2000)


class DeleteAccountPayload(BaseModel):
    password: str = Field(..., min_length=4, max_length=128)
    reason: Optional[str] = Field(default=None, max_length=500)


class CancelSubscriptionPayload(BaseModel):
    reason: str = Field(default="Solicitação do usuário", max_length=500)
    request_refund_cdc_art49: bool = False
    idempotency_key: Optional[str] = Field(default=None, max_length=120)


class AdminPublishDocumentPayload(BaseModel):
    doc_type: str = Field(..., pattern="^(terms_of_use|privacy_policy|cancellation_refund)$")
    version: str = Field(..., min_length=2, max_length=32)
    title: str = Field(..., min_length=5, max_length=255)
    content_markdown: str = Field(..., min_length=40)
    change_summary: str = Field(..., min_length=5, max_length=1000)
    requires_reacceptance: bool = False
    identifier: Optional[str] = Field(default=None, max_length=80)
    history: Optional[str] = Field(default=None, max_length=2000)


class AdminCancellationActionPayload(BaseModel):
    action: str = Field(..., pattern="^(start_review|approve_cancellation|approve_refund|reject)$")
    reason: Optional[str] = Field(default=None, max_length=1000)


class AdminManualRefundPayload(BaseModel):
    refund_reference: str = Field(..., min_length=3, max_length=160)
    refund_method: str = Field(..., min_length=2, max_length=80)
    refund_amount_cents: int = Field(..., gt=0)
    proof_note: str = Field(..., min_length=5, max_length=1000)


class AdminUpdateRequestPayload(BaseModel):
    status: str = Field(..., pattern="^(open|in_progress|completed|rejected)$")
    admin_response: Optional[str] = Field(default=None, max_length=3000)
    assigned_to: Optional[str] = Field(default=None, max_length=120)


# ==============================================================================
# ROTAS PÚBLICAS (SEM LOGIN)
# ==============================================================================

@router.get("/documents/active")
async def list_active_legal_documents(db: AsyncSession = Depends(get_db)):
    """Retorna metadados e hashes SHA-256 das versões vigentes dos Termos e Política."""
    return await get_active_documents(db)


@router.get("/documents/for-consent")
async def list_consent_documents(db: AsyncSession = Depends(get_db)):
    return await moy_consent_documents(db)


@router.get("/commercial-rules")
async def get_public_commercial_rules():
    """Fonte única pública de regras comerciais (preços, PIX, trial, limites e cartão)."""
    return public_commercial_rules()


@router.get("/documents/{doc_type}/versions")
async def list_document_versions(doc_type: str, db: AsyncSession = Depends(get_db)):
    if doc_type not in LEGAL_DOC_TYPES:
        raise HTTPException(status_code=400, detail="Tipo de documento inválido.")
    await ensure_privacy_schema(db)
    rows = (
        await db.execute(
            sa_text("""
                SELECT id, identifier, doc_type, version, title, content_sha256, change_summary,
                       history, published_at, effective_at, status, requires_reacceptance,
                       approved_by, approved_at
                FROM legal_documents
                WHERE doc_type = :dt
                ORDER BY published_at DESC NULLS LAST, created_at DESC
            """),
            {"dt": doc_type},
        )
    ).mappings().all()
    return [
        {
            "id": str(r["id"]),
            "identifier": r["identifier"],
            "doc_type": r["doc_type"],
            "version": r["version"],
            "title": r["title"],
            "content_sha256": r["content_sha256"],
            "change_summary": r["change_summary"],
            "history": r["history"],
            "published_at": r["published_at"].isoformat() if r["published_at"] else None,
            "effective_at": r["effective_at"].isoformat() if r["effective_at"] else None,
            "status": r["status"],
            "requires_reacceptance": bool(r["requires_reacceptance"]),
            "approved_by": r["approved_by"],
            "approved_at": r["approved_at"].isoformat() if r["approved_at"] else None,
        }
        for r in rows
    ]


@router.post("/cookies", status_code=status.HTTP_201_CREATED)
async def log_cookie_consent(
    body: CookieConsentPayload,
    db: AsyncSession = Depends(get_db),
):
    """Registra escolha de preferências de cookies de forma auditável."""
    await ensure_privacy_schema(db)
    await db.execute(
        sa_text("""
            INSERT INTO cookie_consent_logs
                (id, session_id, essential, functional, analytics, marketing, choice_method)
            VALUES
                (:id, :sid, TRUE, :func, :ana, :mkt, :method)
        """),
        {
            "id": str(uuid.uuid4()),
            "sid": body.session_id,
            "func": bool(body.functional),
            "ana": bool(body.analytics),
            "mkt": bool(body.marketing),
            "method": body.choice_method,
        },
    )
    await db.commit()
    return {"saved": True}


# ==============================================================================
# ROTAS AUTENTICADAS — CENTRAL DE PRIVACIDADE DO USUÁRIO
# ==============================================================================

@router.get("/me/overview")
async def get_my_privacy_overview(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Retorna preferências de comunicação, histórico de aceites, pendência de ciência e protocolos LGPD."""
    active_docs = await get_active_documents(db)
    consents = await get_latest_user_consents(db, current_user.id)

    acc_rows = (
        await db.execute(
            sa_text("""
                SELECT doc_type, document_version, document_sha256, acceptance_type, origin, accepted_at
                FROM user_legal_acceptances
                WHERE user_id = :uid
                ORDER BY accepted_at DESC
                LIMIT 30
            """),
            {"uid": str(current_user.id)},
        )
    ).mappings().all()

    accepted_versions = {r["doc_type"]: r["document_version"] for r in reversed(acc_rows)}
    needs_notice = False
    for dt in ("terms_of_use", "privacy_policy"):
        active_ver = active_docs.get(dt, {}).get("version")
        if active_ver and accepted_versions.get(dt) != active_ver:
            needs_notice = True

    req_rows = (
        await db.execute(
            sa_text("""
                SELECT protocol, category, status, sla_days, due_at, description, admin_response, created_at, closed_at
                FROM privacy_requests
                WHERE user_id = :uid
                ORDER BY created_at DESC
                LIMIT 20
            """),
            {"uid": str(current_user.id)},
        )
    ).mappings().all()

    return {
        "active_documents": active_docs,
        "needs_document_acknowledgement": needs_notice,
        "communication_preferences": consents,
        "acceptances": [
            {
                "doc_type": r["doc_type"],
                "document_version": r["document_version"],
                "document_sha256": r["document_sha256"][:16] + "...",
                "acceptance_type": r["acceptance_type"],
                "origin": r["origin"],
                "accepted_at": r["accepted_at"].isoformat() if r["accepted_at"] else None,
            }
            for r in acc_rows
        ],
        "requests": [
            {
                "protocol": r["protocol"],
                "category": r["category"],
                "category_label": CATEGORY_LABELS.get(r["category"], r["category"]),
                "status": r["status"],
                "sla_days": r["sla_days"],
                "due_at": r["due_at"].isoformat() if r["due_at"] else None,
                "description": r["description"],
                "admin_response": r["admin_response"],
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
                "closed_at": r["closed_at"].isoformat() if r["closed_at"] else None,
            }
            for r in req_rows
        ],
    }


@router.post("/me/accept-documents")
async def accept_updated_documents(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    presented_documents: Optional[dict[str, dict[str, str]]] = None,
):
    """Registra ciência/aceite explícito das versões vigentes por usuários já cadastrados."""
    client_ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else None)
    await record_user_acceptance(
        db,
        current_user.id,
        origin="existing_user_banner",
        verified_documents=await check_presented_documents(db, presented_documents),
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
    )
    await db.commit()
    return {"accepted": True}


@router.put("/me/communication-preferences")
async def update_communication_preferences(
    body: CommunicationPrefsPayload,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Atualiza preferências de comunicação opcionais preservando histórico imutável de consentimentos/revogações."""
    current = await get_latest_user_consents(db, current_user.id)
    purposes = {
        "marketing_promotional": "Ofertas promocionais e campanhas comerciais do Moy IA",
        "newsletter": "Newsletter educacional do Moy IA",
        "exam_alerts": "Alertas de concursos e editais",
        "study_reminders": "Lembretes de rotina de estudos",
        "product_updates": "Novidades e atualizações da plataforma",
    }
    incoming = body.model_dump()
    changes = 0
    for ctype, new_val in incoming.items():
        if current.get(ctype) != bool(new_val):
            await record_consent_event(
                db,
                current_user.id,
                consent_type=ctype,
                granted=bool(new_val),
                origin="privacy_center",
                purpose=purposes[ctype],
            )
            changes += 1

    await db.commit()
    return {"updated": True, "changes_recorded": changes, "preferences": incoming}


@router.get("/me/export")
async def export_my_personal_data(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Exporta cópia estruturada (JSON) dos dados pessoais do titular autenticado (LGPD Art. 18)."""
    await ensure_privacy_schema(db)

    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == current_user.id))
    ).scalar_one_or_none()

    consents = await get_latest_user_consents(db, current_user.id)

    acc_rows = (
        await db.execute(
            sa_text("""
                SELECT doc_type, document_version, acceptance_type, origin, accepted_at
                FROM user_legal_acceptances WHERE user_id = :uid ORDER BY accepted_at DESC
            """),
            {"uid": str(current_user.id)},
        )
    ).mappings().all()

    sub_rows = (
        await db.execute(select(Subscription).where(Subscription.user_id == current_user.id))
    ).scalars().all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "controller": {
            "name": "MOY — Mind Over Yesterday (Olivio Pereira Ferreira)",
            "cnpj": "39.936.344/0001-42",
            "contact": OFFICIAL_CONTACTS["privacy"]["address"],
            "contact_status": OFFICIAL_CONTACTS["privacy"]["status"],
            "support_contact": OFFICIAL_CONTACTS["support"]["address"],
        },
        "profile": {
            "full_name": current_user.full_name,
            "email": current_user.email,
            "cpf": current_user.cpf,
            "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
        },
        "study_preferences": {
            "theme": pref.theme if pref else None,
            "hours_per_day": pref.hours_per_day if pref else None,
            "preferred_study_mode": pref.preferred_study_mode if pref else None,
        },
        "communication_preferences": consents,
        "legal_acceptances": [
            {
                "document": r["doc_type"],
                "version": r["document_version"],
                "type": r["acceptance_type"],
                "origin": r["origin"],
                "accepted_at": r["accepted_at"].isoformat() if r["accepted_at"] else None,
            }
            for r in acc_rows
        ],
        "subscriptions": [
            {
                "status": s.status,
                "starts_at": s.starts_at.isoformat() if s.starts_at else None,
                "expires_at": s.expires_at.isoformat() if s.expires_at else None,
                "payment_provider": s.payment_provider,
            }
            for s in sub_rows
        ],
    }


@router.post("/me/requests", status_code=status.HTTP_201_CREATED)
async def create_my_privacy_request(
    body: PrivacyRequestCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Abre uma solicitação protocolada de titular LGPD com prazo diferenciado por categoria."""
    await ensure_privacy_schema(db)
    cat = body.category if body.category in SLA_DAYS_BY_CATEGORY else "other"
    sla_days = SLA_DAYS_BY_CATEGORY[cat]
    protocol = generate_protocol()
    due_at = datetime.now(timezone.utc) + timedelta(days=sla_days)

    await db.execute(
        sa_text("""
            INSERT INTO privacy_requests
                (id, protocol, user_id, category, status, sla_days, due_at, description)
            VALUES
                (:id, :protocol, :uid, :cat, 'open', :sla, :due, :desc)
        """),
        {
            "id": str(uuid.uuid4()),
            "protocol": protocol,
            "uid": str(current_user.id),
            "cat": cat,
            "sla": sla_days,
            "due": due_at,
            "desc": body.description.strip(),
        },
    )
    await db.commit()
    return {
        "protocol": protocol,
        "category": cat,
        "category_label": CATEGORY_LABELS.get(cat, cat),
        "sla_days": sla_days,
        "due_at": due_at.isoformat(),
        "status": "open",
    }


@router.post("/me/cancel-subscription")
async def request_subscription_cancellation(
    body: CancelSubscriptionPayload,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Registra solicitação de cancelamento de assinatura e/ou direito de arrependimento (Art. 49 CDC - 7 dias)
    no ciclo idempotente de cancelamento/reembolso manual. Nunca nega automaticamente o direito de
    arrependimento pelo uso prévio e não executa estorno automático no gateway.
    """
    await ensure_privacy_schema(db)
    try:
        result = await create_cancellation_request(
            db,
            current_user,
            reason=body.reason,
            request_refund_cdc_art49=body.request_refund_cdc_art49,
            idempotency_key=body.idempotency_key,
        )
    except CancellationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        )
    result["within_7_days_cdc"] = result["within_withdrawal_window"]
    result["automated_refund_supported"] = False
    result["message"] = (
        f"Solicitação registrada sob protocolo {result['protocol']} (status: {result['status']}). "
        "A análise e o eventual reembolso seguem o fluxo administrativo controlado; "
        "nenhum estorno automático é executado pelo gateway. Acompanhe o protocolo na área autenticada."
    )
    return result


@router.get("/me/cancellation-requests")
async def list_my_cancellation_requests(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    await ensure_privacy_schema(db)
    return await list_user_cancellations(db, current_user.id)


@router.post("/me/delete-account")
async def delete_my_account(
    body: DeleteAccountPayload,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Encerramento seguro da conta mediante confirmação de senha:
    - Desativa acesso imediatamente;
    - Revoga todos os consentimentos opcionais;
    - Cancela assinaturas ativas para impedir cobranças futuras;
    - Anonimiza dados cadastrais não sujeitos a guarda legal obrigatória e registra protocolo LGPD.
    """
    if not verify_password(body.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Senha atual incorreta. Confirme sua identidade para prosseguir.",
        )

    await ensure_privacy_schema(db)
    now = datetime.now(timezone.utc)
    protocol = generate_protocol()

    # 1. Revogar todos os consentimentos opcionais (append-only)
    for ctype in ("marketing_promotional", "newsletter", "exam_alerts", "study_reminders", "product_updates"):
        await record_consent_event(
            db,
            current_user.id,
            consent_type=ctype,
            granted=False,
            origin="account_deletion",
            purpose="Revogação automática por encerramento da conta pelo titular",
        )

    # 2. Encerrar assinaturas ativas para impedir cobranças futuras
    active_subs = (
        await db.execute(
            select(Subscription).where(Subscription.user_id == current_user.id, Subscription.status == "active")
        )
    ).scalars().all()
    for sub in active_subs:
        sub.status = AccessStateEnum.SUBSCRIPTION_EXPIRED.value

    # 3. Registrar protocolo de exclusão (conservação mínima auditável)
    await db.execute(
        sa_text("""
            INSERT INTO privacy_requests
                (id, protocol, user_id, category, status, sla_days, due_at, description, admin_response, closed_at)
            VALUES
                (:id, :protocol, :uid, 'deletion', 'completed', 15, :due, :desc, :resp, NOW())
        """),
        {
            "id": str(uuid.uuid4()),
            "protocol": protocol,
            "uid": str(current_user.id),
            "due": now + timedelta(days=15),
            "desc": f"Solicitação de encerramento de conta pelo titular. Motivo: {body.reason or 'Não informado'}",
            "resp": "Conta desativada, consentimentos revogados e dados pessoais anonimizados, ressalvados registros fiscais obrigatórios.",
        },
    )

    # 4. Desativar e anonimizar dados pessoais diretos do perfil
    anon_suffix = str(current_user.id).split("-")[0]
    current_user.is_active = False
    current_user.full_name = f"Usuário Excluído ({anon_suffix})"
    current_user.email = f"deleted_{anon_suffix}@anon.moy.ia.br"
    current_user.cpf = None

    await db.commit()
    return {
        "deleted": True,
        "protocol": protocol,
        "message": f"Sua conta foi encerrada e anonimizada sob protocolo {protocol}.",
    }


# ==============================================================================
# ROTAS ADMINISTRATIVAS — PRIVACIDADE E CONFORMIDADE
# ==============================================================================

@router.get("/admin/dashboard")
async def get_admin_privacy_dashboard(
    current_user: Annotated[User, Depends(require_admin_user("privacy:read"))],
    db: AsyncSession = Depends(get_db),
):
    """Painel gerencial de Privacidade & Conformidade LGPD (restrito a ADMIN)."""
    _require_admin(current_user)
    await ensure_privacy_schema(db)

    total_users = (await db.execute(sa_text("SELECT COUNT(*) FROM users WHERE is_active = TRUE"))).scalar() or 0

    docs = (
        await db.execute(
            sa_text("""
                SELECT id, identifier, doc_type, version, title, content_sha256, change_summary,
                       history, published_at, status, requires_reacceptance,
                       approved_by, approved_at
                FROM legal_documents
                ORDER BY doc_type, published_at DESC NULLS LAST, created_at DESC
            """)
        )
    ).mappings().all()

    doc_accept_counts = (
        await db.execute(
            sa_text("""
                SELECT doc_type, document_version, COUNT(DISTINCT user_id) AS cnt
                FROM user_legal_acceptances
                GROUP BY doc_type, document_version
            """)
        )
    ).all()
    acc_map = {(r[0], r[1]): int(r[2]) for r in doc_accept_counts}

    marketing_active = (
        await db.execute(
            sa_text("""
                SELECT COUNT(*) FROM (
                    SELECT DISTINCT ON (user_id) user_id, granted
                    FROM user_consents
                    WHERE consent_type = 'marketing_promotional'
                    ORDER BY user_id, recorded_at DESC
                ) t WHERE granted = TRUE
            """)
        )
    ).scalar() or 0

    reqs = (
        await db.execute(
            sa_text("""
                SELECT r.protocol, r.category, r.status, r.sla_days, r.due_at,
                       r.description, r.admin_response, r.assigned_to, r.created_at, r.closed_at,
                       u.email, u.full_name
                FROM privacy_requests r
                LEFT JOIN users u ON u.id = r.user_id
                ORDER BY r.created_at DESC
                LIMIT 100
            """)
        )
    ).mappings().all()

    now = datetime.now(timezone.utc)
    open_cnt = sum(1 for r in reqs if r["status"] == "open")
    in_prog_cnt = sum(1 for r in reqs if r["status"] == "in_progress")
    done_cnt = sum(1 for r in reqs if r["status"] == "completed")
    near_due_cnt = sum(
        1 for r in reqs
        if r["status"] in ("open", "in_progress") and r["due_at"] and (r["due_at"] - now) <= timedelta(days=3)
    )

    cookie_total = (await db.execute(sa_text("SELECT COUNT(*) FROM cookie_consent_logs"))).scalar() or 0

    return {
        "kpis": {
            "total_active_users": int(total_users),
            "requests_open": open_cnt,
            "requests_in_progress": in_prog_cnt,
            "requests_completed": done_cnt,
            "requests_near_due": near_due_cnt,
            "marketing_opt_in_active": int(marketing_active),
            "cookie_choices_logged": int(cookie_total),
        },
        "documents": [
            {
                "id": str(d["id"]),
                "identifier": d["identifier"],
                "doc_type": d["doc_type"],
                "version": d["version"],
                "title": d["title"],
                "content_sha256": d["content_sha256"],
                "change_summary": d["change_summary"],
                "history": d["history"],
                "published_at": d["published_at"].isoformat() if d["published_at"] else None,
                "status": d["status"],
                "requires_reacceptance": bool(d["requires_reacceptance"]),
                "approved_by": d["approved_by"],
                "approved_at": d["approved_at"].isoformat() if d["approved_at"] else None,
                "accepted_users": acc_map.get((d["doc_type"], d["version"]), 0),
                "pending_users": max(0, int(total_users) - acc_map.get((d["doc_type"], d["version"]), 0)),
            }
            for d in docs
        ],
        "requests": [
            {
                "protocol": r["protocol"],
                "category": r["category"],
                "category_label": CATEGORY_LABELS.get(r["category"], r["category"]),
                "status": r["status"],
                "sla_days": r["sla_days"],
                "due_at": r["due_at"].isoformat() if r["due_at"] else None,
                "description": r["description"],
                "admin_response": r["admin_response"],
                "assigned_to": r["assigned_to"],
                "user_email": r["email"],
                "user_name": r["full_name"],
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
                "closed_at": r["closed_at"].isoformat() if r["closed_at"] else None,
            }
            for r in reqs
        ],
    }


@router.post("/admin/documents", status_code=status.HTTP_201_CREATED)
async def admin_publish_legal_document(
    body: AdminPublishDocumentPayload,
    current_user: Annotated[User, Depends(require_admin_user("privacy:write"))],
    db: AsyncSession = Depends(get_db),
):
    """
    Publica uma nova versão imutável de documento jurídico (arquivando a anterior sem
    sobrescrever), registrando identificador, aprovador e histórico. Bloqueia textos
    com marcadores abertos de rascunho (`{{...}}`, `[DEFINIR`) e versões duplicadas.
    """
    _require_admin(current_user)
    await ensure_privacy_schema(db)

    if has_unresolved_markers(body.content_markdown):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "UNRESOLVED_DRAFT_MARKERS",
                "message": "Documento contém marcadores pendentes ({{...}} ou [DEFINIR]) e não pode ser publicado.",
            },
        )
    version = body.version.strip()
    if settings.BRAND_NAME.strip().casefold() == "moy" and not has_publication_approval(
        body.doc_type, version, body.content_markdown
    ):
        raise HTTPException(status_code=409, detail={"code": "LEGAL_APPROVAL_REQUIRED",
            "message": "Esta versão precisa de aprovação antes da publicação."})
    identifier = (body.identifier or f"MOY-{body.doc_type.upper()}-{version}").strip()[:80]
    if settings.BRAND_NAME.strip().casefold() == "moy" and not identifier.startswith("MOY-"):
        raise HTTPException(422, "Identificador documental MOY inválido.")
    await db.execute(sa_text("LOCK TABLE legal_documents IN SHARE ROW EXCLUSIVE MODE"))
    duplicate = (
        await db.execute(
            sa_text("SELECT id FROM legal_documents WHERE doc_type = :dt AND version = :ver LIMIT 1"),
            {"dt": body.doc_type, "ver": version},
        )
    ).scalar_one_or_none()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DOCUMENT_VERSION_EXISTS", "message": "Versão já existente; versões são imutáveis."},
        )

    await db.execute(
        sa_text("UPDATE legal_documents SET status = 'archived' WHERE doc_type = :dt AND status = 'active'"),
        {"dt": body.doc_type},
    )

    doc_id = str(uuid.uuid4())
    sha = compute_sha256(body.content_markdown)
    history = (body.history or body.change_summary).strip()[:2000]
    await db.execute(
        sa_text("""
            INSERT INTO legal_documents
                (id, identifier, doc_type, version, title, content_markdown, content_sha256,
                 change_summary, history, published_at, effective_at, status,
                 requires_reacceptance, approved_by, approved_at)
            VALUES
                (:id, :identifier, :dt, :ver, :title, :content, :sha, :summary, :history,
                 NOW(), NOW(), 'active', :reacc, :approved_by, NOW())
        """),
        {
            "id": doc_id,
            "identifier": identifier,
            "dt": body.doc_type,
            "ver": version,
            "title": body.title.strip(),
            "content": body.content_markdown,
            "sha": sha,
            "summary": body.change_summary.strip(),
            "history": history,
            "reacc": bool(body.requires_reacceptance),
            "approved_by": current_user.email,
        },
    )
    await db.commit()
    return {
        "id": doc_id,
        "identifier": identifier,
        "version": version,
        "content_sha256": sha,
        "status": "active",
        "approved_by": current_user.email,
    }


@router.patch("/admin/requests/{protocol}")
async def admin_update_privacy_request(
    protocol: str,
    body: AdminUpdateRequestPayload,
    current_user: Annotated[User, Depends(require_admin_user("privacy:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Atualiza status, responsável e resposta de uma solicitação de titular LGPD."""
    _require_admin(current_user)
    await ensure_privacy_schema(db)

    closed_sql = ", closed_at = NOW()" if body.status in ("completed", "rejected") else ""
    res = await db.execute(
        sa_text(f"""
            UPDATE privacy_requests
            SET status = :st,
                admin_response = COALESCE(:resp, admin_response),
                assigned_to = COALESCE(:assigned, assigned_to),
                updated_at = NOW()
                {closed_sql}
            WHERE protocol = :proto
        """),
        {
            "st": body.status,
            "resp": body.admin_response,
            "assigned": body.assigned_to or current_user.email,
            "proto": protocol,
        },
    )
    if res.rowcount == 0:
        raise HTTPException(status_code=404, detail="Protocolo não encontrado.")
    await db.commit()
    return {"updated": True, "protocol": protocol, "status": body.status}


# ==============================================================================
# GESTÃO ADMINISTRATIVA DE CANCELAMENTO / ARREPENDIMENTO / REEMBOLSO MANUAL
# ==============================================================================

@router.get("/admin/cancellations")
async def admin_list_cancellation_requests(
    current_user: Annotated[User, Depends(require_admin_user("privacy:read"))],
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)
    await ensure_privacy_schema(db)
    return await list_cancellations_admin(db, status=status_filter, limit=limit, offset=offset)


@router.patch("/admin/cancellations/{protocol}")
async def admin_apply_cancellation_action(
    protocol: str,
    body: AdminCancellationActionPayload,
    current_user: Annotated[User, Depends(require_admin_user("finance:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Transições administrativas explícitas; nenhuma executa estorno no gateway."""
    _require_admin(current_user)
    await ensure_privacy_schema(db)
    try:
        return await apply_admin_action(
            db,
            protocol,
            body.action,
            actor_email=current_user.email,
            actor_id=current_user.id,
            reason=body.reason,
        )
    except CancellationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        )


@router.post("/admin/cancellations/{protocol}/manual-refund")
async def admin_register_manual_refund(
    protocol: str,
    body: AdminManualRefundPayload,
    current_user: Annotated[User, Depends(require_admin_user("finance:refund"))],
    db: AsyncSession = Depends(get_db),
):
    """Registra comprovante/referência de estorno manual; não chama gateway de pagamento."""
    _require_admin(current_user)
    await ensure_privacy_schema(db)
    try:
        return await register_manual_refund(
            db,
            protocol,
            refund_reference=body.refund_reference,
            refund_method=body.refund_method,
            refund_amount_cents=body.refund_amount_cents,
            proof_note=body.proof_note,
            actor_email=current_user.email,
            actor_id=current_user.id,
        )
    except CancellationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        )
