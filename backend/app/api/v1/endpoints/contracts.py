"""
Endpoints de Contratação Eletrônica, Meus Contratos, Download PDF privado,
Verificação Pública de Integridade (sem PII) e Módulo Administrativo de Contratos.
"""
import os
from typing import Annotated, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User, UserRoleEnum
from app.services.access_control import payment_provider
from app.services.contracts_service import (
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
    plan_code: str = Field(..., min_length=3, max_length=30)


class AcceptAndCheckoutRequest(BaseModel):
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

@router.post("/preview")
async def preview_electronic_contract(
    body: ContractPreviewRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Gera prévia dinâmica do contrato com dados reais validados exclusivamente no backend."""
    _require_active_moy_contract()
    try:
        return await build_dynamic_contract_preview(db, current_user, body.plan_code)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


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
            detail="Conta bloqueada administrativamente. Entre em contato com suporte@moy.ia.br.",
        )

    code = body.plan_code.upper().strip()
    if code not in ("TRIMESTRAL", "SEMESTRAL", "ANUAL"):
        raise HTTPException(status_code=400, detail="Plano inválido.")

    # 1. Inicia cobrança AbacatePay primeiro para obter external_payment_id real
    checkout = await payment_provider.create_checkout_session(db, current_user.id, code)
    payment_id = checkout.get("payment_id") or None

    # 2. Persiste contrato, snapshot comercial, aceite eletrônico e gera PDF A4 privado
    client_ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else None)
    contract_info = await create_and_persist_contract(
        db=db,
        user=current_user,
        plan_code=code,
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
        session_id=body.session_id,
        external_payment_id=payment_id,
    )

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
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label,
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
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label,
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
                SELECT d.file_path, d.filename
                FROM contract_documents d
                JOIN customer_contracts c ON c.id = d.contract_id
                WHERE c.id = :cid AND c.user_id = :uid
                ORDER BY d.generated_at DESC
                LIMIT 1
            """),
            {"cid": str(contract_id), "uid": str(current_user.id)},
        )
    ).mappings().first()

    if not row or not os.path.isfile(row["file_path"]):
        raise HTTPException(status_code=404, detail="Arquivo PDF do contrato não encontrado.")

    return FileResponse(
        path=row["file_path"],
        filename=row["filename"],
        media_type="application/pdf",
    )


# ==============================================================================
# ROTAS ADMINISTRATIVAS — CONTRATOS E ASSINATURAS
# ==============================================================================

@router.get("/admin/dashboard")
async def get_admin_contracts_dashboard(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
):
    _require_admin(current_user)
    await ensure_contracts_schema(db)

    versions = (
        await db.execute(
            sa_text("""
                SELECT id, version, title, content_template, content_sha256, change_summary, status, published_by, published_at
                FROM contract_versions
                ORDER BY published_at DESC
            """)
        )
    ).mappings().all()

    contracts = (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.verification_code, c.contract_version_label,
                       c.contract_status, c.payment_status, c.subscription_status,
                       c.external_payment_id, c.accepted_at, c.formalized_at,
                       o.plan_code, o.plan_name, o.final_price_cents, o.payment_method,
                       u.full_name, u.email,
                       d.filename
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                JOIN users u ON u.id = c.user_id
                LEFT JOIN contract_documents d ON d.contract_id = c.id
                ORDER BY c.created_at DESC
                LIMIT 150
            """)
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
        "total_contracts": len(contracts),
        "active": sum(1 for c in contracts if c["contract_status"] == "active"),
        "awaiting_payment": sum(1 for c in contracts if c["contract_status"] == "awaiting_payment"),
        "cancelled_or_closed": sum(1 for c in contracts if c["contract_status"] in ("closed", "cancellation_requested")),
        "refunded": sum(1 for c in contracts if c["payment_status"] == "refunded"),
    }

    metrics = {
        "total_contracts": kpis["total_contracts"],
        "active_contracts": kpis["active"],
        "awaiting_payment": kpis["awaiting_payment"],
        "cancelled_or_refunded": kpis["cancelled_or_closed"] + kpis["refunded"],
    }

    return {
        "kpis": kpis,
        "metrics": metrics,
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
                "is_active": str(v["status"] or "").lower() == "active",
                "published_by": v["published_by"],
                "published_at": v["published_at"].isoformat() if v["published_at"] else None,
            }
            for v in versions
        ],
        "contracts": filtered,
    }


@router.get("/admin/{contract_id}/pdf")
async def admin_download_contract_pdf(
    contract_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT file_path, filename FROM contract_documents
                WHERE contract_id = :cid ORDER BY generated_at DESC LIMIT 1
            """),
            {"cid": str(contract_id)},
        )
    ).mappings().first()
    if not row or not os.path.isfile(row["file_path"]):
        raise HTTPException(status_code=404, detail="PDF não encontrado.")
    return FileResponse(path=row["file_path"], filename=row["filename"], media_type="application/pdf")


@router.post("/admin/versions", status_code=status.HTTP_201_CREATED)
async def admin_publish_contract_version(
    body: AdminPublishContractVersionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Publica nova versão imutável do contrato padrão sem alterar contratos já formalizados."""
    _require_admin(current_user)
    await ensure_contracts_schema(db)
    ver_label = body.resolved_version()
    content_tpl = body.resolved_content()
    summary_txt = body.resolved_summary()
    title_txt = body.resolved_title(ver_label)

    brand_slug = (
        "assinatura-padrao-moy"
        if settings.BRAND_NAME.strip().casefold() == "moy"
        else "assinatura-padrao"
    )
    tpl_id = (
        await db.execute(
            sa_text(
                "SELECT id FROM contract_templates WHERE slug = :slug "
                "UNION ALL SELECT id FROM contract_templates WHERE slug = 'assinatura-padrao' LIMIT 1"
            ),
            {"slug": brand_slug},
        )
    ).scalar_one()
    await db.execute(
        sa_text("UPDATE contract_versions SET status = 'archived' WHERE template_id = :tid AND status = 'active'"),
        {"tid": str(tpl_id)},
    )
    ver_id = uuid.uuid4()
    sha = _sha256(content_tpl)
    await db.execute(
        sa_text("""
            INSERT INTO contract_versions
                (id, template_id, version, title, content_template, content_sha256,
                 change_summary, status, published_by, published_at, effective_at)
            VALUES
                (:id, :tid, :ver, :title, :content, :sha, :summary, 'active', :actor, NOW(), NOW())
        """),
        {
            "id": str(ver_id),
            "tid": str(tpl_id),
            "ver": ver_label,
            "title": title_txt,
            "content": content_tpl,
            "sha": sha,
            "summary": summary_txt,
            "actor": current_user.email,
        },
    )
    await db.commit()
    return {
        "id": str(ver_id),
        "version": ver_label,
        "version_label": ver_label,
        "content_sha256": sha,
        "status": "active",
        "is_active": True,
    }
