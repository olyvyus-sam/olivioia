"""
Ciclo de vida de cancelamento, arrependimento (art. 49 CDC) e reembolso manual.

Regras de segurança:
- Nenhum estorno automático: o gateway atual não possui reembolso homologado
  (`automated_refund_supported=False`). O estorno é registrado manualmente com
  referência e comprovante por operador autorizado (`finance:refund`).
- Idempotência por `idempotency_key` (unique por usuário) e devolução da
  solicitação aberta existente para evitar duplicidade.
- Concorrência: lock pessimista na linha do usuário e na solicitação.
- Marcos temporais separados (aceite, confirmação financeira, vigência).
- Cálculo do prazo de arrependimento conservador (marco mais antigo entre
  aceite e confirmação), sem negar automaticamente pelo uso. A redação final
  do marco inicial permanece pendente de revisão jurídica.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import secrets
import uuid

from sqlalchemy import select, text as sa_text, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.admin_audit import AdminAuditLog
from app.models.subscription import (
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionCancellationRequest,
    SubscriptionEvent,
)
from app.models.user import User
from app.services.commercial_rules import WITHDRAWAL_WINDOW_DAYS

STATUS_REQUESTED = "requested"
STATUS_UNDER_REVIEW = "under_review"
STATUS_CANCELLATION_APPROVED = "cancellation_approved"
STATUS_REFUND_PENDING_MANUAL = "approved_pending_manual_refund"
STATUS_REFUND_COMPLETED = "refund_completed"
STATUS_REJECTED = "rejected"

OPEN_STATUSES = (
    STATUS_REQUESTED,
    STATUS_UNDER_REVIEW,
    STATUS_CANCELLATION_APPROVED,
    STATUS_REFUND_PENDING_MANUAL,
)
TERMINAL_STATUSES = (STATUS_REFUND_COMPLETED, STATUS_REJECTED)

REQUEST_TYPE_CANCELLATION = "cancellation"
REQUEST_TYPE_WITHDRAWAL = "withdrawal_cdc_art49"


class CancellationError(ValueError):
    def __init__(self, message: str, *, status_code: int = 409, code: str = "CANCELLATION_CONFLICT"):
        super().__init__(message)
        self.status_code = status_code
        self.code = code


def _utc(value: Optional[datetime]) -> Optional[datetime]:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _iso(value: Optional[datetime]) -> Optional[str]:
    dt = _utc(value)
    return dt.isoformat() if dt else None


def generate_cancellation_protocol(now: Optional[datetime] = None) -> str:
    ref = _utc(now) or datetime.now(timezone.utc)
    return f"CNL-{ref.strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"


def compute_withdrawal_milestones(
    *,
    accepted_at: Optional[datetime] = None,
    payment_confirmed_at: Optional[datetime] = None,
    access_starts_at: Optional[datetime] = None,
    access_expires_at: Optional[datetime] = None,
    now: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Separa os marcos e calcula o prazo de 7 dias de forma conservadora."""
    now_dt = _utc(now) or datetime.now(timezone.utc)
    accepted = _utc(accepted_at)
    confirmed = _utc(payment_confirmed_at)
    starts = _utc(access_starts_at)
    expires = _utc(access_expires_at)

    # Conservador para o consumidor: usa o marco mais antigo disponível entre
    # aceite e confirmação financeira (amplia, nunca reduz, a janela de 7 dias).
    candidates = [dt for dt in (accepted, confirmed) if dt is not None]
    reference = min(candidates) if candidates else starts
    deadline = reference + timedelta(days=WITHDRAWAL_WINDOW_DAYS) if reference else None
    within = bool(deadline and now_dt <= deadline)
    return {
        "accepted_at": _iso(accepted),
        "payment_confirmed_at": _iso(confirmed),
        "access_starts_at": _iso(starts),
        "access_expires_at": _iso(expires),
        "withdrawal_reference_at": _iso(reference),
        "withdrawal_deadline_at": _iso(deadline),
        "within_withdrawal_window": within,
        "window_days": WITHDRAWAL_WINDOW_DAYS,
        "start_policy": "earliest_of_acceptance_and_payment_confirmation",
        "legal_definition_pending": True,
        "milestones_are_distinct": True,
    }


def _parse_dt(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return _utc(value)
    try:
        return _utc(datetime.fromisoformat(str(value).replace("Z", "+00:00")))
    except (TypeError, ValueError):
        return None


async def _safe_nested_execute(db: AsyncSession, statement, params: Dict[str, Any]):  # pragma: no cover - fallback path
    try:
        async with db.begin_nested():
            return await db.execute(statement, params)
    except SQLAlchemyError:
        return None


async def _load_contract_snapshot(db: AsyncSession, user_id: uuid.UUID) -> Optional[Dict[str, Any]]:
    """Lê o último contrato do usuário; degrada para None se a tabela não existir (testes isolados)."""
    try:
        async with db.begin_nested():
            row = (
                await db.execute(
                    sa_text("""
                        SELECT c.id, c.contract_number, c.accepted_at, c.formalized_at,
                               c.starts_at, c.expires_at, c.payment_status, c.contract_status,
                               c.subscription_status, o.final_price_cents, o.payment_method,
                               o.plan_code, o.duration_days, o.plan_name, o.auto_renew
                        FROM customer_contracts c
                        JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                        WHERE c.user_id = :uid
                        ORDER BY c.accepted_at DESC, c.created_at DESC
                        LIMIT 1
                    """),
                    {"uid": str(user_id)},
                )
            ).mappings().first()
        return dict(row) if row else None
    except SQLAlchemyError:
        return None


async def _load_latest_subscription(db: AsyncSession, user_id: uuid.UUID) -> Optional[Subscription]:
    active = (
        await db.execute(
            select(Subscription)
            .where(Subscription.user_id == user_id, Subscription.status == "active")
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalars().first()
    if active:
        return active
    return (
        await db.execute(
            select(Subscription)
            .where(Subscription.user_id == user_id)
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalars().first()


def serialize_cancellation(
    req: SubscriptionCancellationRequest,
    *,
    extra: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    data: Dict[str, Any] = {
        "id": str(req.id),
        "protocol": req.protocol,
        "status": req.status,
        "request_type": req.request_type,
        "reason": req.reason,
        "within_withdrawal_window": bool(req.within_withdrawal_window),
        "withdrawal_reference_at": _iso(req.withdrawal_reference_at),
        "withdrawal_deadline_at": _iso(req.withdrawal_deadline_at),
        "milestones": {
            "accepted_at": _iso(req.accepted_at),
            "payment_confirmed_at": _iso(req.payment_confirmed_at),
            "access_starts_at": _iso(req.access_starts_at),
            "access_expires_at": _iso(req.access_expires_at),
            "withdrawal_reference_at": _iso(req.withdrawal_reference_at),
            "withdrawal_deadline_at": _iso(req.withdrawal_deadline_at),
            "start_policy": "earliest_of_acceptance_and_payment_confirmation",
            "legal_definition_pending": True,
        },
        "amount_paid_cents": req.amount_paid_cents,
        "payment_method": req.payment_method,
        "decision": req.decision,
        "decision_reason": req.decision_reason,
        "approved_by": req.approved_by,
        "approved_at": _iso(req.approved_at),
        "rejection_reason": req.rejection_reason,
        "refund": {
            "method": req.refund_method,
            "reference": req.refund_reference,
            "amount_cents": req.refund_amount_cents,
            "proof_note": req.refund_proof_note,
            "operator": req.refund_operator,
            "completed_at": _iso(req.refund_completed_at),
            "automated_gateway": False,
        },
        "contract_id": str(req.contract_id) if req.contract_id else None,
        "contract_number": req.contract_number,
        "created_at": _iso(req.created_at),
        "updated_at": _iso(req.updated_at),
    }
    if extra:
        data.update(extra)
    return data


async def create_cancellation_request(
    db: AsyncSession,
    user: User,
    *,
    reason: str,
    request_refund_cdc_art49: bool = False,
    idempotency_key: Optional[str] = None,
    now: Optional[datetime] = None,
) -> Dict[str, Any]:
    now_dt = _utc(now) or datetime.now(timezone.utc)
    key = (idempotency_key or "").strip()[:120] or None
    clean_reason = (reason or "").strip() or "Solicitação do usuário"

    # Serializa requisições concorrentes do mesmo usuário.
    await db.execute(select(User.id).where(User.id == user.id).with_for_update())

    if key:
        existing_key = (
            await db.execute(
                select(SubscriptionCancellationRequest)
                .where(
                    SubscriptionCancellationRequest.user_id == user.id,
                    SubscriptionCancellationRequest.idempotency_key == key,
                )
                .limit(1)
            )
        ).scalars().first()
        if existing_key:
            return serialize_cancellation(existing_key, extra={"idempotent_replay": True})

    existing_open = (
        await db.execute(
            select(SubscriptionCancellationRequest)
            .where(
                SubscriptionCancellationRequest.user_id == user.id,
                SubscriptionCancellationRequest.status.in_(OPEN_STATUSES),
            )
            .order_by(SubscriptionCancellationRequest.created_at.desc())
            .limit(1)
            .with_for_update()
        )
    ).scalars().first()
    if existing_open:
        return serialize_cancellation(existing_open, extra={"duplicate_pending": True})

    contract = await _load_contract_snapshot(db, user.id)
    subscription = await _load_latest_subscription(db, user.id)

    accepted_at = _parse_dt(contract.get("accepted_at")) if contract else None
    payment_status = str((contract or {}).get("payment_status") or "").lower()
    payment_confirmed_at = (
        _parse_dt(contract.get("formalized_at"))
        if contract and payment_status in ("confirmed", "paid")
        else None
    )
    access_starts_at = _parse_dt(contract.get("starts_at")) if contract else None
    access_expires_at = _parse_dt(contract.get("expires_at")) if contract else None
    if subscription:
        access_starts_at = access_starts_at or _utc(subscription.starts_at)
        access_expires_at = access_expires_at or _utc(subscription.expires_at)
        if payment_confirmed_at is None and subscription.status == "active":
            payment_confirmed_at = _utc(subscription.created_at)

    milestones = compute_withdrawal_milestones(
        accepted_at=accepted_at,
        payment_confirmed_at=payment_confirmed_at,
        access_starts_at=access_starts_at,
        access_expires_at=access_expires_at,
        now=now_dt,
    )

    amount_paid = None
    payment_method = None
    if contract:
        if payment_status in ("confirmed", "paid"):
            amount_paid = int(contract.get("final_price_cents") or 0)
        else:
            amount_paid = 0
        payment_method = contract.get("payment_method")
    elif subscription:
        amount_paid = 0
        payment_method = subscription.payment_provider

    request_type = (
        REQUEST_TYPE_WITHDRAWAL if request_refund_cdc_art49 else REQUEST_TYPE_CANCELLATION
    )
    protocol = generate_cancellation_protocol(now_dt)
    req = SubscriptionCancellationRequest(
        id=uuid.uuid4(),
        protocol=protocol,
        user_id=user.id,
        subscription_id=subscription.id if subscription else None,
        contract_id=uuid.UUID(str(contract["id"])) if contract and contract.get("id") else None,
        contract_number=(contract or {}).get("contract_number"),
        request_type=request_type,
        status=STATUS_REQUESTED,
        reason=clean_reason[:500],
        within_withdrawal_window=milestones["within_withdrawal_window"],
        withdrawal_reference_at=_parse_dt(milestones["withdrawal_reference_at"]),
        withdrawal_deadline_at=_parse_dt(milestones["withdrawal_deadline_at"]),
        accepted_at=_parse_dt(milestones["accepted_at"]),
        payment_confirmed_at=_parse_dt(milestones["payment_confirmed_at"]),
        access_starts_at=_parse_dt(milestones["access_starts_at"]),
        access_expires_at=_parse_dt(milestones["access_expires_at"]),
        amount_paid_cents=amount_paid,
        payment_method=payment_method,
        idempotency_key=key,
        details_json={
            "source": "student_cancellation_endpoint",
            "cdc_art49_requested": bool(request_refund_cdc_art49),
            "milestones_legal_definition_pending": True,
        },
        created_at=now_dt,
        updated_at=now_dt,
    )
    db.add(req)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        if key:
            replay = (
                await db.execute(
                    select(SubscriptionCancellationRequest).where(
                        SubscriptionCancellationRequest.user_id == user.id,
                        SubscriptionCancellationRequest.idempotency_key == key,
                    )
                )
            ).scalars().first()
            if replay:
                return serialize_cancellation(replay, extra={"idempotent_replay": True})
        raise CancellationError("Solicitação concorrente detectada. Tente novamente.", status_code=409)

    # Compatibilidade com a Central de Privacidade (DSAR). Falha isolada não
    # impede o registro do ciclo de cancelamento.
    try:
        async with db.begin_nested():
            await db.execute(
                sa_text("""
                    INSERT INTO privacy_requests
                        (id, protocol, user_id, category, status, sla_days, due_at, description)
                    VALUES
                        (:id, :protocol, :uid, 'cancellation_refund', 'open', :sla, :due, :desc)
                """),
                {
                    "id": str(uuid.uuid4()),
                    "protocol": protocol,
                    "uid": str(user.id),
                    "sla": WITHDRAWAL_WINDOW_DAYS,
                    "due": now_dt + timedelta(days=WITHDRAWAL_WINDOW_DAYS),
                    "desc": (
                        f"Solicitação de cancelamento/arrependimento registrada via ciclo CNL. "
                        f"Tipo: {request_type}. Dentro de 7 dias (cálculo conservador): "
                        f"{'Sim' if milestones['within_withdrawal_window'] else 'Não'}. "
                        f"Motivo: {clean_reason[:300]}"
                    ),
                },
            )
    except SQLAlchemyError:
        pass

    db.add(
        SubscriptionEvent(
            user_id=user.id,
            event_type="CANCELLATION_REQUESTED",
            event_metadata={
                "protocol": protocol,
                "request_type": request_type,
                "cdc_art49_requested": bool(request_refund_cdc_art49),
                "within_withdrawal_window": milestones["within_withdrawal_window"],
                "milestones": milestones,
                "automated_refund_supported": False,
            },
        )
    )
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if key:
            replay = (
                await db.execute(
                    select(SubscriptionCancellationRequest).where(
                        SubscriptionCancellationRequest.user_id == user.id,
                        SubscriptionCancellationRequest.idempotency_key == key,
                    )
                )
            ).scalars().first()
            if replay:
                return serialize_cancellation(replay, extra={"idempotent_replay": True})
        raise CancellationError("Solicitação concorrente detectada. Tente novamente.", status_code=409)
    await db.refresh(req)
    return serialize_cancellation(req)


async def _update_contract_after_decision(
    db: AsyncSession,
    req: SubscriptionCancellationRequest,
    *,
    subscription_status: Optional[str] = None,
    contract_status: Optional[str] = None,
    payment_status: Optional[str] = None,
    now: datetime,
) -> None:
    if not req.contract_id:
        return
    sets = ["updated_at = :now"]
    params: Dict[str, Any] = {"now": now, "cid": str(req.contract_id)}
    if subscription_status:
        sets.append("subscription_status = :sub_status")
        params["sub_status"] = subscription_status
    if contract_status:
        sets.append("contract_status = :contract_status")
        params["contract_status"] = contract_status
    if payment_status:
        sets.append("payment_status = :payment_status")
        params["payment_status"] = payment_status
    await _safe_nested_execute(
        db,
        sa_text(f"UPDATE customer_contracts SET {', '.join(sets)} WHERE id = :cid"),
        params,
    )


async def apply_admin_action(
    db: AsyncSession,
    protocol: str,
    action: str,
    *,
    actor_email: str,
    actor_id: Optional[uuid.UUID] = None,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    req = (
        await db.execute(
            select(SubscriptionCancellationRequest)
            .where(SubscriptionCancellationRequest.protocol == protocol)
            .with_for_update()
        )
    ).scalars().first()
    if not req:
        raise CancellationError("Protocolo de cancelamento não encontrado.", status_code=404, code="NOT_FOUND")

    now = datetime.now(timezone.utc)
    clean_reason = (reason or "").strip()[:1000] or None

    if action == "start_review":
        if req.status == STATUS_UNDER_REVIEW:
            return serialize_cancellation(req, extra={"idempotent_replay": True})
        if req.status != STATUS_REQUESTED:
            raise CancellationError("Transição inválida: apenas solicitações abertas podem entrar em análise.")
        req.status = STATUS_UNDER_REVIEW
        req.decision = "under_review"
        req.decision_reason = clean_reason
    elif action == "approve_cancellation":
        if req.status in (STATUS_CANCELLATION_APPROVED, STATUS_REFUND_PENDING_MANUAL, STATUS_REFUND_COMPLETED):
            return serialize_cancellation(req, extra={"idempotent_replay": True})
        if req.status not in (STATUS_REQUESTED, STATUS_UNDER_REVIEW):
            raise CancellationError("Transição inválida para aprovar cancelamento.")
        req.status = STATUS_CANCELLATION_APPROVED
        req.decision = "cancellation_only"
        req.decision_reason = clean_reason
        req.approved_by = actor_email
        req.approved_at = now
        if req.subscription_id:
            sub = (
                await db.execute(select(Subscription).where(Subscription.id == req.subscription_id))
            ).scalars().first()
            if sub and sub.status == "active":
                sub.status = "cancelled"
        await _update_contract_after_decision(
            db, req, subscription_status="cancelled", now=now
        )
    elif action == "approve_refund":
        if req.status == STATUS_REFUND_PENDING_MANUAL:
            return serialize_cancellation(req, extra={"idempotent_replay": True})
        if req.status not in (STATUS_REQUESTED, STATUS_UNDER_REVIEW):
            raise CancellationError("Transição inválida para aprovar reembolso.")
        if not req.within_withdrawal_window and not clean_reason:
            raise CancellationError(
                "Pedido fora da janela de 7 dias exige justificativa da análise humana.",
                status_code=422,
            )
        req.status = STATUS_REFUND_PENDING_MANUAL
        req.decision = "full_refund_manual"
        req.decision_reason = clean_reason
        req.approved_by = actor_email
        req.approved_at = now
    elif action == "reject":
        if req.status == STATUS_REJECTED:
            return serialize_cancellation(req, extra={"idempotent_replay": True})
        if req.status not in (STATUS_REQUESTED, STATUS_UNDER_REVIEW):
            raise CancellationError("Transição inválida para rejeitar solicitação.")
        if not clean_reason:
            raise CancellationError("Rejeição exige justificativa.", status_code=422)
        req.status = STATUS_REJECTED
        req.decision = "rejected"
        req.rejection_reason = clean_reason
        req.approved_by = actor_email
        req.approved_at = now
    else:
        raise CancellationError("Ação administrativa inválida.", status_code=400)

    req.updated_at = now
    db.add(
        AdminAuditLog(
            id=uuid.uuid4(),
            admin_user_id=actor_id,
            admin_email=actor_email,
            action=f"CANCELLATION_{action.upper()}",
            target_type="subscription_cancellation_request",
            target_id=req.protocol,
            details_json={
                "status": req.status,
                "decision": req.decision,
                "reason": clean_reason,
                "within_withdrawal_window": bool(req.within_withdrawal_window),
            },
        )
    )
    db.add(
        SubscriptionEvent(
            user_id=req.user_id,
            event_type=f"CANCELLATION_{req.status.upper()}",
            event_metadata={
                "protocol": req.protocol,
                "action": action,
                "actor": actor_email,
                "reason": clean_reason,
            },
        )
    )
    await db.commit()
    await db.refresh(req)
    return serialize_cancellation(req)


async def register_manual_refund(
    db: AsyncSession,
    protocol: str,
    *,
    refund_reference: str,
    refund_method: str,
    refund_amount_cents: int,
    proof_note: str,
    actor_email: str,
    actor_id: Optional[uuid.UUID] = None,
) -> Dict[str, Any]:
    req = (
        await db.execute(
            select(SubscriptionCancellationRequest)
            .where(SubscriptionCancellationRequest.protocol == protocol)
            .with_for_update()
        )
    ).scalars().first()
    if not req:
        raise CancellationError("Protocolo de cancelamento não encontrado.", status_code=404, code="NOT_FOUND")

    ref = (refund_reference or "").strip()[:160]
    method = (refund_method or "").strip()[:80]
    proof = (proof_note or "").strip()[:1000]
    if not ref or not method or not proof:
        raise CancellationError(
            "Referência, meio e comprovante do estorno manual são obrigatórios.", status_code=422
        )
    if not isinstance(refund_amount_cents, int) or refund_amount_cents <= 0:
        raise CancellationError("Valor de reembolso inválido.", status_code=422)

    if req.status == STATUS_REFUND_COMPLETED:
        if req.refund_reference == ref:
            return serialize_cancellation(req, extra={"idempotent_replay": True})
        raise CancellationError("Protocolo já possui reembolso manual registrado com outra referência.")
    if req.status != STATUS_REFUND_PENDING_MANUAL:
        raise CancellationError(
            "O reembolso manual só pode ser registrado após aprovação da solicitação."
        )

    # Arrependimento dentro do prazo legal exige restituição integral.
    if (
        req.request_type == REQUEST_TYPE_WITHDRAWAL
        and req.within_withdrawal_window
        and req.amount_paid_cents
        and refund_amount_cents != req.amount_paid_cents
    ):
        raise CancellationError(
            "Arrependimento dentro do prazo exige reembolso integral do valor pago.",
            status_code=422,
        )

    now = datetime.now(timezone.utc)
    req.status = STATUS_REFUND_COMPLETED
    req.decision = "full_refund_manual"
    req.refund_reference = ref
    req.refund_method = method
    req.refund_amount_cents = refund_amount_cents
    req.refund_proof_note = proof
    req.refund_operator = actor_email
    req.refund_completed_at = now
    req.updated_at = now

    if req.subscription_id:
        sub = (
            await db.execute(select(Subscription).where(Subscription.id == req.subscription_id))
        ).scalars().first()
        if sub and sub.status == "active":
            sub.status = "cancelled"
    await _update_contract_after_decision(
        db,
        req,
        subscription_status="cancelled",
        contract_status="cancelled",
        payment_status="refunded_manual",
        now=now,
    )
    await db.execute(
        update(AccessEntitlement)
        .where(
            AccessEntitlement.user_id == req.user_id,
            AccessEntitlement.access_type == "subscription",
            AccessEntitlement.status == AccessStateEnum.SUBSCRIPTION_ACTIVE.value,
        )
        .values(status=AccessStateEnum.ACCESS_BLOCKED.value, updated_at=now)
    )

    db.add(
        AdminAuditLog(
            id=uuid.uuid4(),
            admin_user_id=actor_id,
            admin_email=actor_email,
            action="CANCELLATION_MANUAL_REFUND_REGISTERED",
            target_type="subscription_cancellation_request",
            target_id=req.protocol,
            details_json={
                "refund_reference": ref,
                "refund_method": method,
                "refund_amount_cents": refund_amount_cents,
                "proof_note": proof,
                "automated_gateway": False,
            },
        )
    )
    db.add(
        SubscriptionEvent(
            user_id=req.user_id,
            event_type="CANCELLATION_REFUND_COMPLETED_MANUAL",
            event_metadata={
                "protocol": req.protocol,
                "refund_reference": ref,
                "refund_amount_cents": refund_amount_cents,
                "actor": actor_email,
                "automated_gateway": False,
            },
        )
    )
    await db.commit()
    await db.refresh(req)
    return serialize_cancellation(req)


async def list_user_cancellations(db: AsyncSession, user_id: uuid.UUID, *, limit: int = 50) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            select(SubscriptionCancellationRequest)
            .where(SubscriptionCancellationRequest.user_id == user_id)
            .order_by(SubscriptionCancellationRequest.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    return [serialize_cancellation(r) for r in rows]


async def list_cancellations_admin(
    db: AsyncSession,
    *,
    status: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> List[Dict[str, Any]]:
    stmt = (
        select(SubscriptionCancellationRequest, User.email, User.full_name)
        .join(User, User.id == SubscriptionCancellationRequest.user_id)
        .order_by(SubscriptionCancellationRequest.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    if status:
        stmt = stmt.where(SubscriptionCancellationRequest.status == status)
    rows = (await db.execute(stmt)).all()
    out: List[Dict[str, Any]] = []
    for req, email, full_name in rows:
        item = serialize_cancellation(req)
        item["user_email"] = email
        item["user_name"] = full_name
        out.append(item)
    return out
