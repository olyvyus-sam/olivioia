"""
Endpoints de Contratação Eletrônica, Meus Contratos, Download PDF privado,
Verificação Pública de Integridade (sem PII) e Módulo Administrativo de Contratos.
"""
import hashlib
from pathlib import Path
from urllib.parse import quote
import json
import os
import httpx
from typing import Literal
from pydantic import SecretStr
from app.services.admin_rbac import require_admin_user
from app.services.plan_pricing import verified_installments, card_checkout_available
from app.models.subscription import SubscriptionEvent
from typing import Annotated, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User, UserRoleEnum
from app.models.admin_audit import AdminAuditLog
from app.services.access_control import payment_provider
from app.services.legal_documents import has_publication_approval
from app.services.contracts_service import (
    incomplete_contract_template,
    _fmt_brl,
    _sha256,
    build_dynamic_contract_preview,
    create_and_persist_contract,
    ensure_contracts_schema,
)

router = APIRouter()


def _require_active_moy_contract() -> None:
    if settings.BRAND_NAME.strip().casefold() == "moy" and not settings.MOY_CONTRACT_ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="A contratação comercial da MOY ainda não está ativa.",
        )


def _require_admin(user: User) -> None:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str != "admin" and user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores.",
        )


class ContractPreviewRequest(BaseModel):
    method: Literal["pix", "card"] = "pix"
    count: int = Field(default=1, ge=1, le=12, strict=True)
    plan_code: str = Field(..., min_length=3, max_length=30)


class AcceptAndCheckoutRequest(ContractPreviewRequest):
    model_config = ConfigDict(extra="forbid")
    offer: str | None = Field(default=None, pattern=r"^PROP-[0-9]{8}-[A-F0-9]{6}$")
    digest: str | None = None
    version_id: uuid.UUID | None = None
    token: SecretStr | None = None
    cellphone: str | None = Field(default=None,pattern=r"^[0-9]{10,13}$")
    plan_code: str = Field(..., min_length=3, max_length=30)
    accepted_contract: bool = False
    session_id: Optional[str] = Field(default=None, max_length=80)


class AdminPublishContractVersionRequest(BaseModel):
    version: Optional[str] = Field(default=None, min_length=2, max_length=20)
    version_label: Optional[str] = Field(default=None, min_length=2, max_length=20)
    title: Optional[str] = Field(default=None, min_length=5, max_length=255)
    content_template: Optional[str] = Field(default=None, min_length=100)
    body_template: Optional[str] = Field(default=None, min_length=100)
    change_summary: Optional[str] = Field(default=None, min_length=5, max_length=1000)
    summary_of_changes: Optional[str] = Field(default=None, min_length=5, max_length=1000)

    def resolved_version(self) -> str:
        val = (self.version or self.version_label or "").strip()
        if len(val) < 2:
            raise HTTPException(status_code=422, detail="Informe o rótulo da versão contratual.")
        return val

    def resolved_content(self) -> str:
        val = (self.content_template or self.body_template or "").strip()
        if len(val) < 100:
            raise HTTPException(status_code=422, detail="O texto da minuta deve conter ao menos 100 caracteres.")
        return val

    def resolved_summary(self) -> str:
        val = (self.change_summary or self.summary_of_changes or "").strip()
        if len(val) < 5:
            raise HTTPException(status_code=422, detail="Informe o resumo das alterações da minuta.")
        return val

    def resolved_title(self, version_label: str) -> str:
        if self.title and self.title.strip():
            return self.title.strip()
        brand = (settings.BRAND_NAME or "MOY").strip()
        return f"Contrato Eletrônico de Prestação de Serviços — {brand} ({version_label})"


# ==============================================================================
# ROTA PÚBLICA — VERIFICAÇÃO DE INTEGRIDADE CONTRATUAL (SEM EXPOR PII)
# ==============================================================================

@router.get("/verify")
async def verify_contract_integrity(
    code: str = Query(..., min_length=12, max_length=80, description="Código aleatório de verificação do contrato"),
    db: AsyncSession = Depends(get_db),
):
    """
    Consulta pública de integridade documental via código aleatório não sequencial.
    NUNCA retorna nome, CPF, e-mail, IP, valor financeiro ou texto integral do contrato.
    """
    await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT contract_number, contract_version_label, contract_status,
                       content_sha256, rendered_text, accepted_at, formalized_at
                FROM customer_contracts
                WHERE verification_code = :vcode
                LIMIT 1
            """),
            {"vcode": code.strip()},
        )
    ).mappings().first()

    if not row:
        return {
            "valid": False,
            "exists": False,
            "message": "Código de verificação não localizado na base de contratos do Moy IA.",
        }

    recomputed = _sha256(row["rendered_text"])
    intact = recomputed == row["content_sha256"]

    return {
        "valid": intact,
        "exists": True,
        "contract_number": row["contract_number"],
        "contract_version": row["contract_version_label"],
        "contract_status": row["contract_status"],
        "formalized_at": (row["formalized_at"] or row["accepted_at"]).isoformat() if (row["formalized_at"] or row["accepted_at"]) else None,
        "integrity_status": "Íntegro — Hash SHA-256 validado com sucesso" if intact else "Divergência de integridade detectada",
        "sha256_prefix": row["content_sha256"][:16] + "...",
    }


# ==============================================================================
# ROTAS AUTENTICADAS — FLUXO DE CONTRATAÇÃO & MEUS CONTRATOS
# ==============================================================================

async def _offer(db, user, body):
    code = body.plan_code.strip().upper()
    card = None
    full = False
    if settings.BRAND_NAME.lower() == "moy":
        if not settings.PAYMENTS_ENABLED or not settings.CHECKOUT_ENABLED or settings.PAYMENT_PROVIDER != "abacatepay":
            raise HTTPException(503, "Contratação indisponível.")
        key = settings.ABACATEPAY_API_KEY
        if not ((settings.ENVIRONMENT == "staging" and key.startswith("abc_dev_")) or
                (settings.ENVIRONMENT == "production" and key.startswith("abc_prod_"))):
            raise HTTPException(503, "Ambiente de pagamento incompatível.")
        full = bool(await db.scalar(sa_text("""
            SELECT EXISTS(SELECT 1 FROM customer_contracts c JOIN commercial_offer_snapshots o ON c.offer_snapshot_id=o.id
              WHERE c.user_id=:uid AND c.payment_status='confirmed' AND o.discount_percentage>0)
            OR EXISTS(SELECT 1 FROM pix_discount_usages p WHERE
              (p.user_id=:uid OR to_jsonb(p)->>'cpf_hash'=:h) AND upper(p.status) IN ('PAID','CONFIRMED','RECEIVED'))
        """), {"uid": user.id, "h": user.cpf_hmac}))
    if body.method == "card":
        if not card_checkout_available(settings):
            raise HTTPException(403, "Cartão indisponível.")
        base = (await build_dynamic_contract_preview(db,user,code))["original_price_cents"]
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.get("https://api.abacatepay.com/v2/transparents/quote",
                    params={"amount":base,"passFeesToCustomer":"true"},headers=payment_provider._get_headers())
                options = verified_installments(response.raise_for_status().json()["data"],base,code)
            card = next(row for row in options if row["count"] == body.count)
        except (httpx.HTTPError, ValueError, KeyError, TypeError, StopIteration):
            raise HTTPException(409, "Cotação indisponível. Revise as parcelas.") from None
    preview = await build_dynamic_contract_preview(db,user,code,offer=getattr(body,"offer",None),card=card,full_pix=full)
    if card:
        preview.update(options=options, public_key=settings.ABACATEPAY_CHECKOUT_PUBLIC_KEY,
                       customer={"name":user.full_name,"email":user.email,"taxId":"".join(filter(str.isdigit,user.cpf or ""))})
    return preview


@router.post("/preview")
async def preview_electronic_contract(
    body: ContractPreviewRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Gera prévia dinâmica do contrato com dados reais validados exclusivamente no backend."""
    _require_active_moy_contract()
    try:
        return await _offer(db, current_user, body)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


async def _latest_pending_contract(db: AsyncSession, user_id: uuid.UUID):
    return (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.verification_code, c.content_sha256,
                       c.contract_status, c.payment_status, c.external_payment_id,
                       o.plan_code, o.plan_name, o.final_price_cents, o.payment_method,
                       (SELECT d.filename FROM contract_documents d
                        WHERE d.contract_id = c.id ORDER BY d.generated_at DESC LIMIT 1) AS pdf_filename
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                WHERE c.user_id = :uid AND c.payment_status = 'pending'
                  AND c.contract_status = 'awaiting_payment'
                  AND c.accepted_at > now() - interval '1 hour'
                ORDER BY c.created_at DESC
                LIMIT 1
            """),
            {"uid": str(user_id)},
        )
    ).mappings().first()


def _contract_info_from_row(row) -> dict:
    return {
        "contract_id": str(row["id"]),
        "contract_number": row["contract_number"],
        "verification_code": row["verification_code"],
        "content_sha256": row["content_sha256"],
        "pdf_filename": row.get("pdf_filename"),
        "contract_status": row["contract_status"],
        "payment_status": row["payment_status"],
        "plan_name": row["plan_name"],
        "final_price_formatted": _fmt_brl(int(row["final_price_cents"])),
    }


async def _record_payment_attempt(db: AsyncSession, contract_id: str, user_id, event_type: str, details: dict) -> None:
    await db.execute(
        sa_text("""
            INSERT INTO contract_events (id, contract_id, user_id, event_type, actor, details_json)
            VALUES (:id, :cid, :uid, :etype, 'payment_checkout', CAST(:det AS jsonb))
        """),
        {"id": str(uuid.uuid4()), "cid": str(contract_id), "uid": str(user_id),
         "etype": event_type, "det": json.dumps(details, ensure_ascii=False)},
    )


async def _latest_payment_attempt(db: AsyncSession, contract_id: str, event_type: Optional[str] = None):
    if event_type:
        row = (await db.execute(sa_text("""
            SELECT details_json FROM contract_events
            WHERE contract_id = :cid AND event_type = :etype
            ORDER BY created_at DESC LIMIT 1
        """), {"cid": str(contract_id), "etype": event_type})).scalar_one_or_none()
    else:
        row = (await db.execute(sa_text("""
            SELECT details_json FROM contract_events
            WHERE contract_id = :cid AND event_type LIKE 'PAYMENT_ATTEMPT_%'
            ORDER BY created_at DESC LIMIT 1
        """), {"cid": str(contract_id)})).scalar_one_or_none()
    if row is None:
        return None
    if isinstance(row, dict):
        return row
    try:
        return json.loads(row)
    except (TypeError, ValueError):
        return {}


async def _record_payment_failure(db: AsyncSession, contract_id: str, user_id, method: str,
                                  external_id: str, amount: int, error_code: str) -> None:
    await db.execute(
        sa_text("""UPDATE customer_contracts SET payment_status='failed', contract_status='cancelled',
                   updated_at=now() WHERE id=:cid AND user_id=:uid AND external_payment_id IS NULL"""),
        {"cid": str(contract_id), "uid": str(user_id)},
    )
    await _record_payment_attempt(
        db, contract_id, user_id, "PAYMENT_ATTEMPT_FAILED",
        {"method": method, "status": "failed", "external_id": external_id,
         "amount_cents": amount, "error_code": error_code},
    )
    await db.commit()


@router.post("/accept-and-checkout", status_code=status.HTTP_201_CREATED)
async def accept_contract_and_start_checkout(
    body: AcceptAndCheckoutRequest,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Valida aceite eletrônico expresso no backend, formaliza o registro contratual + PDF A4
    e inicia o pagamento na AbacatePay vinculando o external_payment_id.
    """
    _require_active_moy_contract()
    if not body.accepted_contract:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="É obrigatório ler e aceitar o Contrato de Prestação de Serviços antes de prosseguir para o pagamento.",
        )

    # Não permite contornar bloqueio administrativo via nova contratação
    from app.services.access_control import AccessControlService
    access_state = await AccessControlService.evaluate_user_access(db, current_user)
    if not current_user.is_active or access_state.get("state") == "ACCESS_BLOCKED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Conta bloqueada administrativamente. Entre em contato pelos canais oficiais na área autenticada.",
        )

    code = body.plan_code.upper().strip()
    if code not in ("TRIMESTRAL", "SEMESTRAL", "ANUAL"):
        raise HTTPException(status_code=400, detail="Plano inválido.")

    try:
        preview = await _offer(db, current_user, body)
    except ValueError:
        raise HTTPException(409, "Contrato indisponível ou alterado.") from None
    is_moy = settings.BRAND_NAME.strip().casefold() == "moy"
    pending = None
    if is_moy:
        if not body.offer or body.digest != preview["content_sha256"] or str(body.version_id) != preview["contract_version_id"]:
            raise HTTPException(409, "Condições alteradas. Leia e aceite a nova proposta.")
        if body.method == "card" and (not body.cellphone or not body.token or not body.token.get_secret_value().startswith("ctok_")):
            raise HTTPException(422, "Tokenização necessária.")
    await db.execute(sa_text("SELECT id FROM users WHERE id=:id FOR UPDATE"), {"id":current_user.id})
    pending = await _latest_pending_contract(db, current_user.id) if is_moy else None
    if pending is None:
        if await db.scalar(sa_text("""SELECT EXISTS(SELECT 1 FROM customer_contracts
             WHERE user_id=:id AND payment_status='pending' AND contract_status='awaiting_payment'
               AND accepted_at>now()-interval '1 hour')"""),{"id":current_user.id}):
            raise HTTPException(409,"Já existe uma contratação em processamento. Consulte Minha Assinatura.")
    if is_moy:
        if not await db.scalar(sa_text("""SELECT id FROM contract_versions WHERE id=:v AND status='active'
                 AND effective_at<=now() AND published_at<=now() FOR SHARE"""),{"v":body.version_id}):
            raise HTTPException(409,"Versão alterada.")
    client_ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else None)
    contract_info = None
    if pending is not None:
        if str(pending["plan_code"]).upper() != code or body.digest != pending["content_sha256"]:
            raise HTTPException(409,"Já existe uma contratação em processamento. Consulte Minha Assinatura.")
        contract_info = _contract_info_from_row(pending)
        if pending["external_payment_id"]:
            # Reenvio idempotente: devolve o checkout já confirmado, sem nova cobrança.
            bound = await _latest_payment_attempt(db, contract_info["contract_id"], "PAYMENT_ATTEMPT_BOUND")
            checkout = (bound or {}).get("checkout") if isinstance(bound, dict) else None
            if not isinstance(checkout, dict) or not checkout.get("payment_id"):
                checkout = {
                    "mode": "transparent_pix" if str(pending["payment_method"]).startswith("PIX") else "card",
                    "payment_id": pending["external_payment_id"],
                    "status": "PENDING",
                    "amount_cents": int(pending["final_price_cents"]),
                }
            return {"contract": contract_info, "checkout": checkout, "idempotent_replay": True}
        last_attempt = await _latest_payment_attempt(db, contract_info["contract_id"])
        if last_attempt and str(last_attempt.get("status") or "").lower() in {"initiated", "ambiguous"}:
            # Houve uma tentativa cujo desfecho no provedor é incerto. Nunca criar
            # uma segunda cobrança automaticamente: exige conciliação.
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "code": "PAYMENT_CONFIRMATION_PENDING",
                    "message": "Tentativa de pagamento anterior aguarda confirmação. Consulte Minha Assinatura antes de reenviar.",
                    "contract_id": contract_info["contract_id"],
                    "external_id": contract_info["contract_id"],
                },
            )
    else:
        contract_info = await create_and_persist_contract(
            db=db,
            user=current_user,
            plan_code=code,
            ip_address=client_ip,
            user_agent=request.headers.get("user-agent"),
            session_id=body.session_id,
            external_payment_id=None, preview=preview,
        )
    amount = preview["final_price_cents"]
    contract_id = contract_info["contract_id"]
    if body.method == "pix":
        await _record_payment_attempt(
            db, contract_id, current_user.id, "PAYMENT_ATTEMPT_STARTED",
            {"method": "pix", "status": "initiated", "external_id": contract_id,
             "amount_cents": amount, "offer": preview["offer_code"]},
        )
        await db.commit()
        try:
            checkout = await payment_provider.create_checkout_session(
                db, current_user.id, code,
                full_pix=not preview["discount_percentage"], expected=amount,
                external_id=contract_id, contract_id=contract_id,
                confirm_before_bind=True,
            )
        except HTTPException as exc:
            detail_code = exc.detail.get("code") if isinstance(exc.detail, dict) else None
            if exc.status_code == status.HTTP_504_GATEWAY_TIMEOUT or detail_code == "PAYMENT_CONFIRMATION_PENDING":
                await _record_payment_attempt(
                    db, contract_id, current_user.id, "PAYMENT_ATTEMPT_AMBIGUOUS",
                    {"method": "pix", "status": "ambiguous", "external_id": contract_id,
                     "amount_cents": amount, "error_code": detail_code or "TIMEOUT"},
                )
                await db.commit()
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail={
                        "code": "PAYMENT_CONFIRMATION_PENDING",
                        "message": "Confirmação do pagamento pendente. Não reenvie a cobrança antes de reconciliar.",
                        "contract_id": contract_id,
                        "external_id": contract_id,
                    },
                ) from None
            await _record_payment_failure(db, contract_id, current_user.id, body.method, contract_id, amount, detail_code or "PROVIDER_ERROR")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={"code": "PAYMENT_PROVIDER_REJECTED", "message": "Cobrança PIX indisponível."},
            ) from None
    else:
        await _record_payment_attempt(
            db, contract_id, current_user.id, "PAYMENT_ATTEMPT_STARTED",
            {"method": "card", "status": "initiated", "external_id": contract_id,
             "amount_cents": amount, "offer": preview["offer_code"]},
        )
        await db.commit()
        data = {"amount":preview["original_price_cents"], "passFeesToCustomer":True,
                "installmentCount":body.count, "token":body.token.get_secret_value(),
                "customer":{**preview["customer"],"cellphone":body.cellphone},
                "externalId":contract_id,
                "metadata":{"user_id":str(current_user.id),"plan_code":code,"contract_id":contract_id}}
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.post("https://api.abacatepay.com/v2/transparents/create",
                    headers=payment_provider._get_headers(),json={"method":"CARD","data":data})
                body_json = response.json()
                if response.status_code >= 400 or not isinstance(body_json, dict) or body_json.get("error"):
                    raise ValueError("provider_rejected")
                charge = body_json.get("data") or {}
                payment_id = str(charge.get("id") or "").strip()
                if not payment_id:
                    raise TimeoutError("provider_missing_id")
                checkout = {"mode":"card","payment_id":payment_id,"status":charge.get("status"),
                            "amount_cents":amount,"external_id":contract_id,"contract_id":contract_id}
        except httpx.TimeoutException:
            await _record_payment_attempt(
                db, contract_id, current_user.id, "PAYMENT_ATTEMPT_AMBIGUOUS",
                {"method": "card", "status": "ambiguous", "external_id": contract_id,
                 "amount_cents": amount, "error_code": "TIMEOUT"},
            )
            await db.commit()
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={"code":"PAYMENT_CONFIRMATION_PENDING",
                        "message":"Confirmação do pagamento pendente. Não reenvie antes de reconciliar.",
                        "contract_id":contract_id,"external_id":contract_id},
            ) from None
        except TimeoutError:
            await _record_payment_attempt(
                db, contract_id, current_user.id, "PAYMENT_ATTEMPT_AMBIGUOUS",
                {"method": "card", "status": "ambiguous", "external_id": contract_id,
                 "amount_cents": amount, "error_code": "NO_PAYMENT_ID"},
            )
            await db.commit()
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={"code":"PAYMENT_CONFIRMATION_PENDING",
                        "message":"Cobrança sem confirmação de identificador. Não reenvie antes de reconciliar.",
                        "contract_id":contract_id,"external_id":contract_id},
            ) from None
        except (httpx.HTTPError, KeyError, TypeError, ValueError):
            await _record_payment_failure(db, contract_id, current_user.id, body.method, contract_id, amount, "PROVIDER_REJECTED")
            raise HTTPException(502,"Confirmação indisponível. Consulte o estado antes de tentar novamente.") from None
    if not checkout.get("payment_id"):
        await _record_payment_attempt(
            db, contract_id, current_user.id, "PAYMENT_ATTEMPT_AMBIGUOUS",
            {"method": body.method, "status": "ambiguous", "external_id": contract_id,
             "amount_cents": amount, "error_code": "NO_PAYMENT_ID"},
        )
        await db.commit()
        raise HTTPException(504, {"code":"PAYMENT_CONFIRMATION_PENDING","message":"Cobrança sem identificador. Não reenvie antes de reconciliar."})
    await db.execute(sa_text("UPDATE customer_contracts SET external_payment_id=:pid WHERE id=:id AND user_id=:uid"),
        {"pid":checkout["payment_id"],"id":contract_id,"uid":current_user.id})
    await _record_payment_attempt(
        db, contract_id, current_user.id, "PAYMENT_ATTEMPT_BOUND",
        {"method": body.method, "status": "bound", "external_id": contract_id,
         "payment_id": checkout["payment_id"], "checkout": checkout, "amount_cents": amount},
    )
    db.add(SubscriptionEvent(user_id=current_user.id,event_type="PLG_CHECKOUT",event_metadata={
        "payment_id":checkout["payment_id"],"method":body.method,"plan":code,"count":body.count,"total":amount}))
    await db.commit()


    return {
        "contract": contract_info,
        "checkout": checkout,
    }


@router.get("/me")
async def list_my_contracts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Lista exclusivamente os contratos pertencentes ao usuário autenticado (proteção contra IDOR)."""
    await ensure_contracts_schema(db)
    rows = (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label, c.content_sha256,
                       c.contract_status, c.payment_status, c.subscription_status,
                       c.starts_at, c.expires_at, c.accepted_at, c.formalized_at,
                       o.plan_code, o.plan_name, o.duration_months, o.final_price_cents,
                       o.payment_method, o.auto_renew, o.modality,
                       d.filename
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                LEFT JOIN contract_documents d ON d.contract_id = c.id
                WHERE c.user_id = :uid
                ORDER BY c.created_at DESC
                LIMIT 50
            """),
            {"uid": str(current_user.id)},
        )
    ).mappings().all()

    return [
        {
            "id": str(r["id"]),
            "contract_number": r["contract_number"],
            "verification_code": r["verification_code"],
            "contract_version": r["contract_version_label"],
            "contract_status": r["contract_status"],
            "payment_status": r["payment_status"],
            "subscription_status": r["subscription_status"],
            "plan_code": r["plan_code"],
            "plan_name": r["plan_name"],
            "duration_months": r["duration_months"],
            "amount_formatted": _fmt_brl(int(r["final_price_cents"])),
            "payment_method": r["payment_method"],
            "auto_renew": bool(r["auto_renew"]),
            "modality": r["modality"],
            "starts_at": r["starts_at"].isoformat() if r["starts_at"] else None,
            "expires_at": r["expires_at"].isoformat() if r["expires_at"] else None,
            "accepted_at": r["accepted_at"].isoformat() if r["accepted_at"] else None,
            "formalized_at": r["formalized_at"].isoformat() if r["formalized_at"] else None,
            "has_pdf": bool(r["filename"]),
            "pdf_filename": r["filename"],
        }
        for r in rows
    ]


@router.get("/me/{contract_id}")
async def get_my_contract_detail(
    contract_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label, c.content_sha256,
                       c.contract_status, c.payment_status, c.rendered_text, c.content_sha256,
                       c.accepted_at, c.formalized_at, o.plan_name, o.final_price_cents
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                WHERE c.id = :cid AND c.user_id = :uid
                LIMIT 1
            """),
            {"cid": str(contract_id), "uid": str(current_user.id)},
        )
    ).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Contrato não encontrado.")

    return {
        "id": str(row["id"]),
        "contract_number": row["contract_number"],
        "verification_code": row["verification_code"],
        "contract_version": row["contract_version_label"],
        "contract_status": row["contract_status"],
        "payment_status": row["payment_status"],
        "plan_name": row["plan_name"],
        "amount_formatted": _fmt_brl(int(row["final_price_cents"])),
        "content_sha256": row["content_sha256"],
        "rendered_text": row["rendered_text"],
        "accepted_at": row["accepted_at"].isoformat() if row["accepted_at"] else None,
        "formalized_at": row["formalized_at"].isoformat() if row["formalized_at"] else None,
    }


@router.get("/me/{contract_id}/pdf")
async def download_my_contract_pdf(
    contract_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Download autenticado e isolado do PDF do contrato (protegido contra IDOR)."""
    await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT d.file_path, d.filename, d.file_sha256
                FROM contract_documents d
                JOIN customer_contracts c ON c.id = d.contract_id
                WHERE c.id = :cid AND c.user_id = :uid
                ORDER BY d.generated_at DESC
                LIMIT 1
            """),
            {"cid": str(contract_id), "uid": str(current_user.id)},
        )
    ).mappings().first()

    return _verified_pdf(row)


def _verified_pdf(row):
    if not row:
        raise HTTPException(404, "Arquivo PDF do contrato não encontrado.")
    try:
        pdf = Path(row["file_path"]).read_bytes()
    except FileNotFoundError:
        raise HTTPException(404, "Arquivo PDF do contrato não encontrado.") from None
    if hashlib.sha256(pdf).hexdigest() != row["file_sha256"]:
        raise HTTPException(409, "Integridade do PDF contratual não confirmada.")
    return Response(pdf, media_type="application/pdf", headers={
        "Content-Disposition": "attachment; filename*=UTF-8''" + quote(row["filename"], safe=""),
        "Cache-Control": "private, no-store",
    })


# ==============================================================================
# ROTAS ADMINISTRATIVAS — CONTRATOS E ASSINATURAS
# ==============================================================================

@router.get("/admin/dashboard")
async def get_admin_contracts_dashboard(
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:read"))],
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
):
    _require_admin(current_user)
    await ensure_contracts_schema(db)

    versions = (
        await db.execute(
            sa_text("""
                SELECT cv.id, cv.version, cv.title, cv.content_template, cv.content_sha256,
                       cv.change_summary, cv.status, cv.published_by, cv.published_at,
                       cv.effective_at, cv.created_at, ct.is_active AS template_active
                FROM contract_versions cv
                JOIN contract_templates ct ON ct.id = cv.template_id
                WHERE ct.slug = :brand_slug
                ORDER BY cv.created_at DESC
            """),
            {"brand_slug": "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"},
        )
    ).mappings().all()

    contracts = (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label, c.content_sha256,
                       c.contract_status, c.payment_status, c.subscription_status,
                       c.external_payment_id, c.accepted_at, c.formalized_at,
                       o.plan_code, o.plan_name, o.final_price_cents, o.payment_method,
                       u.full_name, u.email,
                       d.filename
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                JOIN users u ON u.id = c.user_id
                LEFT JOIN contract_documents d ON d.contract_id = c.id
                WHERE (:is_moy = TRUE AND c.contract_version_label ILIKE '%MOY%')
                   OR (:is_moy = FALSE AND c.contract_version_label NOT ILIKE '%MOY%')
                ORDER BY c.created_at DESC
                LIMIT 150
            """),
            {"is_moy": settings.BRAND_NAME.strip().casefold() == "moy"},
        )
    ).mappings().all()

    filtered = []
    q = (search or "").strip().lower()
    st = (status_filter or "").strip().lower()
    for r in contracts:
        if q and q not in (r["contract_number"] or "").lower() and q not in (r["email"] or "").lower() and q not in (r["full_name"] or "").lower():
            continue
        if st and (r["contract_status"] or "").lower() != st:
            continue
        price_cents = int(r["final_price_cents"] or 0)
        price_fmt = _fmt_brl(price_cents)
        filtered.append(
            {
                "id": str(r["id"]),
                "contract_number": r["contract_number"],
                "verification_code": r["verification_code"],
                "contract_version": r["contract_version_label"],
                "content_sha256": r["content_sha256"],
                "contract_version_label": r["contract_version_label"],
                "contract_status": r["contract_status"],
                "payment_status": r["payment_status"],
                "subscription_status": r["subscription_status"],
                "external_payment_id": r["external_payment_id"],
                "plan_code": r["plan_code"],
                "plan_name": r["plan_name"],
                "final_price_cents": price_cents,
                "final_price_formatted": price_fmt,
                "amount_formatted": price_fmt,
                "payment_method": r["payment_method"],
                "user_name": r["full_name"],
                "user_email": r["email"],
                "accepted_at": r["accepted_at"].isoformat() if r["accepted_at"] else None,
                "formalized_at": r["formalized_at"].isoformat() if r["formalized_at"] else None,
                "has_pdf": bool(r["filename"]),
            }
        )

    kpis = {
        "total_contracts": len(filtered),
        "active": sum(1 for c in filtered if c["contract_status"] == "active"),
        "awaiting_payment": sum(1 for c in filtered if c["contract_status"] == "awaiting_payment"),
        "cancelled_or_closed": sum(1 for c in filtered if c["contract_status"] in ("closed", "cancellation_requested")),
        "refunded": sum(1 for c in filtered if c["payment_status"] == "refunded"),
    }

    brand_slug = "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"
    audit_events = (await db.execute(sa_text("""
        SELECT id, admin_email, action, target_id, details_json, created_at
        FROM admin_audit_logs
        WHERE action LIKE 'CONTRACT_VERSION_%' AND details_json->>'brand_slug' = :brand_slug
        ORDER BY created_at DESC LIMIT 100
    """), {"brand_slug": brand_slug})).mappings().all()
    active_version = next((v["version"] for v in versions if v.get("template_active", True) and v["status"] == "active"), None)
    runtime_enabled = settings.CHECKOUT_ENABLED and settings.PAYMENTS_ENABLED and (
        settings.BRAND_NAME.strip().casefold() != "moy" or settings.MOY_CONTRACT_ACTIVE
    )
    metrics = {
        "total_contracts": kpis["total_contracts"],
        "active_contracts": kpis["active"],
        "awaiting_payment": kpis["awaiting_payment"],
        "cancelled_or_refunded": kpis["cancelled_or_closed"] + kpis["refunded"],
    }

    return {
        "kpis": kpis,
        "metrics": metrics,
        "active_version": active_version if runtime_enabled else None,
        "commercial_runtime_enabled": bool(runtime_enabled and active_version),
        "audit_events": [
            {"id": str(event["id"]), "admin_email": event["admin_email"], "action": event["action"],
             "target_id": event["target_id"], "details": event["details_json"],
             "created_at": event["created_at"].isoformat() if event["created_at"] else None}
            for event in audit_events
        ],
        "versions": [
            {
                "id": str(v["id"]),
                "version": v["version"],
                "version_label": v["version"],
                "title": v["title"],
                "content_template": v.get("content_template") or "",
                "content_sha256": v["content_sha256"],
                "change_summary": v["change_summary"],
                "summary_of_changes": v["change_summary"],
                "status": v["status"],
                "is_active": bool(v.get("template_active", True) and str(v.get("status") or "").lower() == "active"),
                "published_by": v["published_by"],
                "published_at": v["published_at"].isoformat() if v["published_at"] else None,
                "effective_at": (v.get("effective_at").isoformat() if v.get("effective_at") else None),
                "created_at": (v.get("created_at").isoformat() if v.get("created_at") else None),
            }
            for v in versions
        ],
        "contracts": filtered,
    }


@router.get("/admin/{contract_id}/pdf")
async def admin_download_contract_pdf(
    contract_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:read"))],
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT file_path, filename, file_sha256 FROM contract_documents
                WHERE contract_id = :cid ORDER BY generated_at DESC LIMIT 1
            """),
            {"cid": str(contract_id)},
        )
    ).mappings().first()
    return _verified_pdf(row)


@router.post("/admin/versions/seed-moy-v1-1-draft")
async def admin_seed_moy_v1_1_draft(
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Semeia o rascunho 1.1-MOY-DRAFT (não publica e não altera 1.0-MOY)."""
    _require_admin(current_user)
    from app.services.contracts_service import seed_moy_contract_v1_1_draft
    try:
        result = await seed_moy_contract_v1_1_draft(db)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return result


@router.post("/admin/versions", status_code=status.HTTP_201_CREATED)
async def admin_create_contract_draft(
    body: AdminPublishContractVersionRequest,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Cria rascunho imutável até publicação explícita; nunca troca a versão ativa."""
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    brand_slug = "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"
    template_id = (await db.execute(sa_text("SELECT id FROM contract_templates WHERE slug = :slug LIMIT 1"), {"slug": brand_slug})).scalar_one_or_none()
    if not template_id and settings.BRAND_NAME.strip().casefold() == "moy":
        from app.services.contracts_service import seed_moy_contract_version
        await seed_moy_contract_version(db, activate=False)
        template_id = (await db.execute(sa_text("SELECT id FROM contract_templates WHERE slug = :slug LIMIT 1"), {"slug": brand_slug})).scalar_one_or_none()
    if not template_id:
        raise HTTPException(status_code=409, detail="Template contratual da marca não encontrado.")
    ver_label = body.resolved_version()
    content_tpl = body.resolved_content()
    summary_txt = body.resolved_summary()
    title_txt = body.resolved_title(ver_label)
    ver_id = uuid.uuid4()
    sha = _sha256(content_tpl)
    try:
        await db.execute(sa_text("""
            INSERT INTO contract_versions
                (id, template_id, version, title, content_template, content_sha256,
                 change_summary, status, published_by, published_at, effective_at)
            VALUES (:id, :tid, :version, :title, :content, :sha, :summary, 'draft', NULL, NULL, NOW())
        """), {"id": str(ver_id), "tid": str(template_id), "version": ver_label, "title": title_txt, "content": content_tpl, "sha": sha, "summary": summary_txt})
    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Versão duplicada ou não foi possível criar o rascunho.") from exc
    db.add(AdminAuditLog(admin_user_id=current_user.id, admin_email=current_user.email, action="CONTRACT_VERSION_DRAFT_CREATED", target_type="contract_version", target_id=str(ver_id), details_json={"version": ver_label, "content_sha256": sha, "brand_slug": brand_slug}))
    await db.commit()
    return {"id": str(ver_id), "version": ver_label, "version_label": ver_label, "content_sha256": sha, "status": "draft", "is_active": False}


@router.put("/admin/versions/{version_id}")
async def admin_update_contract_draft(
    version_id: uuid.UUID,
    body: AdminPublishContractVersionRequest,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    brand_slug = "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"
    row = (await db.execute(sa_text("""SELECT cv.id, cv.status FROM contract_versions cv JOIN contract_templates ct ON ct.id=cv.template_id WHERE cv.id=:id AND ct.slug=:slug FOR UPDATE"""), {"id": str(version_id), "slug": brand_slug})).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Versão não encontrada.")
    if row["status"] != "draft":
        raise HTTPException(status_code=409, detail="Versões publicadas ou arquivadas são imutáveis; crie outro rascunho.")
    upd_label = body.resolved_version()
    upd_content = body.resolved_content()
    upd_summary = body.resolved_summary()
    upd_title = body.resolved_title(upd_label)
    sha = _sha256(upd_content)
    try:
        await db.execute(sa_text("UPDATE contract_versions SET version=:version,title=:title,content_template=:content,content_sha256=:sha,change_summary=:summary WHERE id=:id"), {"id": str(version_id), "version": upd_label, "title": upd_title, "content": upd_content, "sha": sha, "summary": upd_summary})
    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Número de versão duplicado.") from exc
    db.add(AdminAuditLog(admin_user_id=current_user.id, admin_email=current_user.email, action="CONTRACT_VERSION_DRAFT_UPDATED", target_type="contract_version", target_id=str(version_id), details_json={"version": ver_label, "content_sha256": sha, "brand_slug": brand_slug}))
    await db.commit()
    return {"id": str(version_id), "version": upd_label, "version_label": upd_label, "content_sha256": sha, "status": "draft", "is_active": False}


async def _activate_contract_version(version_id: uuid.UUID, current_user: User, db: AsyncSession) -> dict:
    await ensure_contracts_schema(db)
    brand_slug = "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"
    row = (await db.execute(sa_text("""SELECT cv.id,cv.template_id,cv.version,cv.status,cv.content_template,cv.content_sha256 FROM contract_versions cv JOIN contract_templates ct ON ct.id=cv.template_id WHERE cv.id=:id AND ct.slug=:slug FOR UPDATE"""), {"id": str(version_id), "slug": brand_slug})).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Versão não encontrada.")
    if incomplete_contract_template(row["content_template"]):
        raise HTTPException(
            status_code=409,
            detail={
                "code": "UNRESOLVED_DRAFT_MARKERS",
                "message": "Versão contém marcadores [DEFINIR] pendentes e não pode ser ativada/publicada.",
            },
        )
    if row["status"] == "archived" or _sha256(row["content_template"]) != row["content_sha256"]:
        raise HTTPException(409, "Versão histórica ou íntegra não confirmada.")
    if brand_slug == "assinatura-padrao-moy" and not has_publication_approval(
        "contract", row["version"], row["content_template"]
    ):
        raise HTTPException(409, {"code": "LEGAL_APPROVAL_REQUIRED"})
    await db.execute(sa_text("UPDATE contract_versions SET status='archived' WHERE template_id=:tid AND status='active' AND id<>:id"), {"tid": str(row["template_id"]), "id": str(version_id)})
    await db.execute(sa_text("UPDATE contract_versions SET status='active',published_by=:actor,published_at=NOW(),effective_at=NOW() WHERE id=:id"), {"id": str(version_id), "actor": current_user.email})
    await db.execute(sa_text("UPDATE contract_templates SET is_active=TRUE WHERE id=:tid"), {"tid": str(row["template_id"])})
    db.add(AdminAuditLog(admin_user_id=current_user.id, admin_email=current_user.email, action="CONTRACT_VERSION_ACTIVATED", target_type="contract_version", target_id=str(version_id), details_json={"version": row["version"], "brand_slug": brand_slug}))
    await db.commit()
    return {"id": str(version_id), "version": row["version"], "status": "active"}


@router.post("/admin/versions/{version_id}/publish")
async def admin_publish_contract_version(version_id: uuid.UUID, current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))], db: AsyncSession = Depends(get_db)):
    _require_admin(current_user)
    return await _activate_contract_version(version_id, current_user, db)


@router.post("/admin/versions/{version_id}/activate")
async def admin_activate_contract_version(version_id: uuid.UUID, current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))], db: AsyncSession = Depends(get_db)):
    _require_admin(current_user)
    return await _activate_contract_version(version_id, current_user, db)


@router.post("/admin/versions/{version_id}/deactivate")
async def admin_deactivate_contract_version(version_id: uuid.UUID, current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))], db: AsyncSession = Depends(get_db)):
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    brand_slug = "assinatura-padrao-moy" if settings.BRAND_NAME.strip().casefold() == "moy" else "assinatura-padrao"
    row = (await db.execute(sa_text("""SELECT cv.id,cv.template_id,cv.version,cv.status FROM contract_versions cv JOIN contract_templates ct ON ct.id=cv.template_id WHERE cv.id=:id AND ct.slug=:slug FOR UPDATE"""), {"id": str(version_id), "slug": brand_slug})).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Versão não encontrada.")
    if row["status"] != "active":
        raise HTTPException(status_code=409, detail="Somente a versão ativa pode ser desativada.")
    await db.execute(sa_text("UPDATE contract_versions SET status='archived' WHERE id=:id"), {"id": str(version_id)})
    await db.execute(sa_text("UPDATE contract_templates SET is_active=FALSE WHERE id=:tid"), {"tid": str(row["template_id"])})
    db.add(AdminAuditLog(admin_user_id=current_user.id, admin_email=current_user.email, action="CONTRACT_VERSION_DEACTIVATED", target_type="contract_version", target_id=str(version_id), details_json={"version": row["version"], "brand_slug": brand_slug}))
    await db.commit()
    return {"id": str(version_id), "version": row["version"], "status": "archived", "template_active": False}
