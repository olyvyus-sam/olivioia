"""
Serviço Central de Controle de Acesso, Teste Gratuito de 7 Dias (168h UTC),
Planos Comerciais e Interface Abstrata de Gateway em Standby.
"""
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
import math
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.subscription import (
    AIUsageQuotaConfig,
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionEvent,
    SubscriptionPlan,
)
from app.models.user import User, UserRoleEnum
from app.services.plan_pricing import (
    DEFAULT_PLAN_PRICE_CENTS,
    PIX_DISCOUNT_PERCENTAGES,
    pix_price_cents,
)


class PaymentProvider(ABC):
    """Interface abstrata para gateway de pagamentos (AbacatePay)."""

    @abstractmethod
    async def create_checkout_session(self, db: AsyncSession, user_id: uuid.UUID, plan_code: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    async def cancel_subscription(self, external_id: str) -> bool:
        raise NotImplementedError


class StandbyPaymentProvider(PaymentProvider):
    """Provedor em Standby: garante que nenhuma cobrança ou sessão de pagamento seja criada."""

    def _ensure_disabled(self) -> None:
        if not settings.PAYMENTS_ENABLED or not settings.CHECKOUT_ENABLED or settings.PAYMENT_PROVIDER == "none":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "code": "PAYMENTS_STANDBY",
                    "message": "O processamento de pagamentos e checkout está desativado nesta etapa.",
                },
            )

    async def create_checkout_session(self, db: AsyncSession, user_id: uuid.UUID, plan_code: str) -> Dict[str, Any]:
        self._ensure_disabled()
        raise HTTPException(status_code=503, detail="Checkout indisponível.")

    async def cancel_subscription(self, external_id: str) -> bool:
        self._ensure_disabled()
        return False


class AbacatePayPaymentProvider(PaymentProvider):
    """Gateway AbacatePay v2 para cobranças PIX transparentes."""

    def _get_headers(self) -> Dict[str, str]:
        api_key = (settings.ABACATEPAY_API_KEY or "").strip()
        if not api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Gateway AbacatePay em configuração: adicione ABACATEPAY_API_KEY no servidor.",
            )
        return {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

    async def create_checkout_session(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        plan_code: str,
        *,
        full_pix=False,
        expected=None,
        external_id: Optional[str] = None,
        contract_id: Optional[str] = None,
        confirm_before_bind: bool = False,
    ) -> Dict[str, Any]:
        """Cria cobrança PIX transparente com preço derivado do plano persistido.

        Quando ``contract_id`` é informado, o ``externalId`` enviado ao provedor é
        estável (o próprio contrato), permitindo reconciliar reenvios sem criar
        nova cobrança. Em caso de timeout/erro de transporte a resposta é 504
        (estado ambíguo) e nunca deve ser tratada como falha definitiva.
        """
        import httpx

        code = plan_code.upper()
        if not settings.PAYMENTS_ENABLED or not settings.CHECKOUT_ENABLED or settings.PAYMENT_PROVIDER == "none":
            raise HTTPException(status_code=503, detail="Pagamentos indisponíveis.")
        if code not in PIX_DISCOUNT_PERCENTAGES:
            raise HTTPException(status_code=400, detail="Plano inválido.")
        plan = (await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.code == code))).scalar_one_or_none()
        if not plan or not plan.is_active:
            raise HTTPException(status_code=404, detail="Plano indisponível.")

        headers = self._get_headers()
        base_url = settings.ABACATEPAY_API_URL.rstrip("/")
        stable_external_id = (
            (external_id or "").strip()
            or (f"moy-contract-{contract_id}" if contract_id else "")
            or f"olivio-{code.lower()}-{user_id}-{int(datetime.now(timezone.utc).timestamp())}"
        )
        amount_cents = int(plan.price_cents) if full_pix else pix_price_cents(code, int(plan.price_cents))
        if expected is not None and amount_cents != expected:
            raise HTTPException(409, "Oferta alterada")
        metadata = {
            "user_id": str(user_id),
            "plan_code": code,
        }
        if contract_id:
            metadata["contract_id"] = str(contract_id)
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    f"{base_url}/transparents/create",
                    headers=headers,
                    json={
                        "method": "PIX",
                        "data": {
                            "amount": amount_cents,
                            "expiresIn": 3600,
                            "description": f"{settings.BRAND_NAME} - Plano {code.title()} (PIX)",
                            "externalId": stable_external_id,
                            "metadata": metadata,
                        },
                    },
                )
        except httpx.TimeoutException:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "code": "PAYMENT_CONFIRMATION_PENDING",
                    "message": "Confirmação do provedor pendente. Não reenvie a cobrança antes de reconciliar.",
                    "external_id": stable_external_id,
                },
            ) from None
        except httpx.HTTPError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={
                    "code": "PAYMENT_PROVIDER_UNAVAILABLE",
                    "message": "Falha de comunicação com o provedor. Nenhuma cobrança confirmada.",
                },
            ) from None

        try:
            body = resp.json()
        except ValueError:
            raise HTTPException(status_code=502, detail={"code": "PAYMENT_PROVIDER_INVALID_RESPONSE"}) from None
        if resp.status_code >= 400 or not isinstance(body, dict) or body.get("error"):
            raise HTTPException(
                status_code=502,
                detail={
                    "code": "PAYMENT_PROVIDER_REJECTED",
                    "message": "Cobrança PIX indisponível",
                },
            )
        data = body.get("data") or {}
        payment_id = str(data.get("id") or "").strip()
        if not payment_id:
            # O provedor pode ter aceito a requisição sem devolver o id; não é seguro
            # criar uma segunda cobrança. O contrato permanece em conciliação.
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "code": "PAYMENT_CONFIRMATION_PENDING",
                    "message": "Cobrança sem confirmação de identificador. Não reenvie antes de reconciliar.",
                    "external_id": stable_external_id,
                },
            )
        if confirm_before_bind:
            await self._confirm_payment_exists(
                payment_id,
                expected_amount_cents=amount_cents,
                expected_external_id=stable_external_id,
            )
        return {
            "url": data.get("url", ""),
            "payment_id": payment_id,
            "pix_copy_paste": data.get("brCode"),
            "pix_qr_code_url": data.get("brCodeBase64"),
            "expires_at": data.get("expiresAt"),
            "amount_cents": amount_cents,
            "value": amount_cents / 100,
            "status": data.get("status", "PENDING"),
            "provider": "abacatepay",
            "mode": "transparent_pix",
            "external_id": stable_external_id,
            **({"contract_id": str(contract_id)} if contract_id else {}),
        }

    async def _confirm_payment_exists(
        self,
        payment_id: str,
        *,
        expected_amount_cents: Optional[int] = None,
        expected_external_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Confirma no provedor que a cobrança existe antes de vinculá-la ao contrato."""
        import httpx

        headers = self._get_headers()
        base_url = settings.ABACATEPAY_API_URL.rstrip("/")
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(
                    f"{base_url}/transparents/check",
                    params={"id": payment_id},
                    headers=headers,
                )
        except (httpx.TimeoutException, httpx.HTTPError):
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "code": "PAYMENT_CONFIRMATION_PENDING",
                    "message": "Não foi possível confirmar a cobrança no provedor antes do vínculo.",
                    "payment_id": payment_id,
                },
            ) from None
        try:
            body = resp.json()
        except ValueError:
            body = {}
        if resp.status_code >= 400 or not isinstance(body, dict) or body.get("error"):
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "code": "PAYMENT_CONFIRMATION_PENDING",
                    "message": "Cobrança sem confirmação no provedor antes do vínculo.",
                    "payment_id": payment_id,
                },
            )
        data = body.get("data") if isinstance(body.get("data"), dict) else body
        returned_id = str((data or {}).get("id") or "").strip()
        if returned_id and returned_id != str(payment_id):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={"code": "PAYMENT_PROVIDER_INVALID_RESPONSE", "message": "Identificador de cobrança divergente."},
            )
        status_value = str((data or {}).get("status") or "").strip().upper()
        if status_value in {"FAILED", "EXPIRED", "CANCELLED", "CANCELED"}:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={
                    "code": "PAYMENT_PROVIDER_REJECTED",
                    "message": "Cobrança encerrada sem aprovação no provedor.",
                    "payment_id": payment_id,
                },
            )
        returned_amount = (data or {}).get("amount")
        if expected_amount_cents is not None and returned_amount is not None:
            if type(returned_amount) is not int or returned_amount != expected_amount_cents:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail={
                        "code": "PAYMENT_PROVIDER_INVALID_RESPONSE",
                        "message": "Valor da cobrança divergente do contrato.",
                    },
                )
        returned_external = str((data or {}).get("externalId") or "").strip()
        if expected_external_id and returned_external and returned_external != expected_external_id:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={
                    "code": "PAYMENT_PROVIDER_INVALID_RESPONSE",
                    "message": "Cobrança pertence a outro contrato.",
                },
            )
        return data or {}

    async def cancel_subscription(self, external_id: str) -> bool:
        return True

    async def check_pix_discount_eligibility(
        self, db: AsyncSession, user_id: Optional[uuid.UUID], cpf: str, plan_code: str
    ) -> Dict[str, Any]:
        """Verifica se o CPF já usou o desconto PIX (1 uso por CPF em toda a plataforma)."""
        from sqlalchemy import text as sql_text

        clean_cpf = cpf.replace(".", "").replace("-", "").strip()
        result = await db.execute(
            sql_text("SELECT id FROM pix_discount_usages WHERE cpf = :cpf"),
            {"cpf": clean_cpf},
        )
        already_used = result.scalar_one_or_none() is not None

        code = plan_code.upper().strip()
        plan = (await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.code == code))).scalar_one_or_none()
        if not plan or not plan.is_active:
            raise HTTPException(status_code=404, detail="Plano indisponível.")
        discount_pct = PIX_DISCOUNT_PERCENTAGES.get(code)
        if discount_pct is None:
            raise HTTPException(status_code=400, detail="Plano inválido.")
        original = int(plan.price_cents)
        discounted = pix_price_cents(code, original) if not already_used else original

        return {
            "eligible": not already_used,
            "discount_percentage": discount_pct,
            "original_price_cents": original,
            "discounted_price_cents": discounted,
        }

    async def create_pix_payment(
        self, db: AsyncSession, user_id: Optional[uuid.UUID], cpf: str, plan_code: str
    ) -> Dict[str, Any]:
        """Cria cobrança PIX transparente na AbacatePay (POST /v2/transparents/create)."""
        import httpx
        from sqlalchemy import text as sql_text

        clean_cpf = cpf.replace(".", "").replace("-", "").strip()
        eligibility = await self.check_pix_discount_eligibility(db, user_id, clean_cpf, plan_code)
        value_cents = eligibility["discounted_price_cents"]
        value_brl = value_cents / 100
        headers = self._get_headers()
        base_url = settings.ABACATEPAY_API_URL.rstrip("/")
        external_id = f"pix-{plan_code.lower()}-{clean_cpf[-4:]}-{int(datetime.now(timezone.utc).timestamp())}"

        async with httpx.AsyncClient(timeout=20.0) as client:
            r_pay = await client.post(
                f"{base_url}/transparents/create",
                headers=headers,
                json={
                    "method": "PIX",
                    "data": {
                        "amount": value_cents,
                        "expiresIn": 3600,
                        "description": (
                            f"{settings.BRAND_NAME} - {plan_code} "
                            f"(PIX com {eligibility['discount_percentage']}% OFF)"
                            if eligibility["eligible"]
                            else f"{settings.BRAND_NAME} - {plan_code}"
                        ),
                        "externalId": external_id,
                        "metadata": {
                            "user_id": str(user_id) if user_id else "",
                            "plan_code": plan_code,
                            "cpf": clean_cpf,
                        },
                    },
                },
            )
            body = r_pay.json()
            if r_pay.status_code >= 400 or body.get("error"):
                raise HTTPException(
                    status_code=502,
                    detail=f"Erro ao gerar PIX na AbacatePay: {body.get('error') or r_pay.text}",
                )
            payment = body.get("data") or {}

        payment_id = payment.get("id")
        if payment_id:
            await db.execute(
                sql_text("""
                    INSERT INTO pix_discount_usages
                        (cpf, user_id, plan_code, discount_percentage,
                         original_price_cents, discounted_price_cents, provider_payment_id, status)
                    VALUES
                        (:cpf, :user_id, :plan_code, :discount_pct,
                         :orig, :disc, :payment_id, 'PENDING')
                    ON CONFLICT (cpf) DO UPDATE SET
                        provider_payment_id = EXCLUDED.provider_payment_id,
                        plan_code = EXCLUDED.plan_code,
                        status = 'PENDING'
                """),
                {
                    "cpf": clean_cpf,
                    "user_id": str(user_id) if user_id else None,
                    "plan_code": plan_code,
                    "discount_pct": eligibility["discount_percentage"] if eligibility["eligible"] else 0,
                    "orig": eligibility["original_price_cents"],
                    "disc": value_cents,
                    "payment_id": payment_id,
                },
            )
            await db.commit()

        return {
            "payment_id": payment_id,
            "pix_copy_paste": payment.get("brCode"),
            "pix_qr_code_url": payment.get("brCodeBase64"),
            "expires_at": payment.get("expiresAt"),
            "amount_cents": value_cents,
            "value": value_brl,
            "discount_applied": eligibility["eligible"],
            "discount_percentage": eligibility["discount_percentage"],
            "status": payment.get("status", "PENDING"),
            "provider": "abacatepay",
        }

    async def check_transparent_status(self, payment_id: str) -> Dict[str, Any]:
        """Consulta status de cobrança PIX na AbacatePay (GET /v2/transparents/check)."""
        import httpx

        headers = self._get_headers()
        base_url = settings.ABACATEPAY_API_URL.rstrip("/")
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{base_url}/transparents/check",
                params={"id": payment_id},
                headers=headers,
            )
            body = resp.json()
            if resp.status_code >= 400 or body.get("error"):
                raise HTTPException(
                    status_code=502,
                    detail=f"Erro ao consultar status na AbacatePay: {body.get('error') or resp.text}",
                )
            return body.get("data") or {}


payment_provider = AbacatePayPaymentProvider()


class AccessControlService:
    TRIAL_HOURS = 168  # Exatamente 7 dias (168 horas)

    @classmethod
    async def ensure_initial_plans_and_quotas(cls, db: AsyncSession) -> None:
        """Cria os 3 planos comerciais oficiais (TRIMESTRAL, SEMESTRAL, ANUAL) com checkout_enabled=False."""
        default_plans = [
            {
                "code": "TRIMESTRAL",
                "name": "Plano Trimestral",
                "duration_months": 3,
                "price_cents": DEFAULT_PLAN_PRICE_CENTS["TRIMESTRAL"],
                "currency": "BRL",
                "is_active": True,
                "checkout_enabled": False,
                "badge_text": None,
            },
            {
                "code": "SEMESTRAL",
                "name": "Plano Semestral",
                "duration_months": 6,
                "price_cents": DEFAULT_PLAN_PRICE_CENTS["SEMESTRAL"],
                "currency": "BRL",
                "is_active": True,
                "checkout_enabled": False,
                "badge_text": "MAIS TEMPO PARA SE PREPARAR",
            },
            {
                "code": "ANUAL",
                "name": "Plano Anual",
                "duration_months": 12,
                "price_cents": DEFAULT_PLAN_PRICE_CENTS["ANUAL"],
                "currency": "BRL",
                "is_active": True,
                "checkout_enabled": False,
                "badge_text": "MELHOR CUSTO-BENEFÍCIO",
            },
        ]

        for p_spec in default_plans:
            stmt = select(SubscriptionPlan).where(SubscriptionPlan.code == p_spec["code"])
            existing = (await db.execute(stmt)).scalar_one_or_none()
            if not existing:
                db.add(SubscriptionPlan(**p_spec))

        q_stmt = select(AIUsageQuotaConfig).where(AIUsageQuotaConfig.scope == "trial_default")
        if not (await db.execute(q_stmt)).scalar_one_or_none():
            db.add(AIUsageQuotaConfig(scope="trial_default"))

        await db.commit()

    @classmethod
    async def create_single_trial_for_user(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        now_utc: Optional[datetime] = None,
    ) -> AccessEntitlement:
        """
        Concede um único período gratuito de 7 dias (168 horas exatas em UTC).
        Idempotente: impede criação de segundo trial para o mesmo usuário.
        """
        now = now_utc or datetime.now(timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)

        stmt = select(AccessEntitlement).where(
            AccessEntitlement.user_id == user_id,
            AccessEntitlement.access_type == "trial_7d",
        )
        existing_trial = (await db.execute(stmt)).scalar_one_or_none()
        if existing_trial:
            return existing_trial

        expires = now + timedelta(hours=cls.TRIAL_HOURS)
        entitlement = AccessEntitlement(
            user_id=user_id,
            access_type="trial_7d",
            starts_at=now,
            expires_at=expires,
            status=AccessStateEnum.TRIAL_ACTIVE.value,
            source="registration_trial",
        )
        db.add(entitlement)

        event = SubscriptionEvent(
            user_id=user_id,
            event_type="TRIAL_STARTED",
            event_metadata={
                "starts_at": now.isoformat(),
                "expires_at": expires.isoformat(),
                "duration_hours": cls.TRIAL_HOURS,
            },
        )
        db.add(event)
        await db.flush()
        return entitlement

    @classmethod
    async def evaluate_user_access(
        cls,
        db: AsyncSession,
        user: User,
        now_utc: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """
        Avalia em tempo real o direito de acesso do usuário baseando-se nas datas reais em UTC
        (não confia apenas na flag armazenada caso o cron ainda não tenha rodado).
        """
        now = now_utc or datetime.now(timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)

        # Administradores possuem acesso administrativo permanente
        if user.role == UserRoleEnum.ADMIN:
            return {
                "has_access": True,
                "state": AccessStateEnum.ACCESS_GRANTED_ADMIN.value,
                "starts_at": user.created_at.isoformat() if user.created_at else now.isoformat(),
                "expires_at": None,
                "days_remaining": None,
                "hours_remaining": None,
                "is_ending_soon": False,
                "banner_message": None,
            }

        if not user.is_active:
            return {
                "has_access": False,
                "state": AccessStateEnum.ACCESS_BLOCKED.value,
                "starts_at": None,
                "expires_at": None,
                "days_remaining": 0,
                "hours_remaining": 0,
                "is_ending_soon": False,
                "banner_message": None,
            }

        # Busca todos os entitlements do usuário
        stmt = (
            select(AccessEntitlement)
            .where(AccessEntitlement.user_id == user.id)
            .order_by(AccessEntitlement.created_at.desc())
        )
        entitlements = list((await db.execute(stmt)).scalars().all())

        # Verifica se a assinatura mais recente está em pausa voluntária (30 dias Plano Anual)
        p_ent = next((e for e in entitlements if e.paused_at is not None and e.expires_at > now), None)
        if p_ent is not None:
            return {
                "has_access": True,
                "state": "SUBSCRIPTION_PAUSED",
                "is_paused": True,
                "paused_at": p_ent.paused_at.isoformat(),
                "starts_at": p_ent.starts_at.isoformat(),
                "expires_at": p_ent.expires_at.isoformat(),
                "days_remaining": max(0, (p_ent.expires_at - now).days),
                "hours_remaining": max(0, int((p_ent.expires_at - now).total_seconds() // 3600)),
                "is_ending_soon": False,
                "banner_message": "Sua assinatura está pausada (até 30 dias). Retome seus estudos na página Assinatura quando estiver pronto.",
            }

        # Verifica bloqueio explícito administrativo
        for ent in entitlements:
            if ent.access_type == "blocked" or ent.status == AccessStateEnum.ACCESS_BLOCKED.value:
                if ent.expires_at > now:
                    return {
                        "has_access": False,
                        "state": AccessStateEnum.ACCESS_BLOCKED.value,
                        "starts_at": ent.starts_at.isoformat(),
                        "expires_at": ent.expires_at.isoformat(),
                        "days_remaining": 0,
                        "hours_remaining": 0,
                        "is_ending_soon": False,
                        "banner_message": None,
                    }

        # 1. Verifica concessão administrativa manual ativa
        for ent in entitlements:
            if ent.access_type == "admin_grant":
                if ent.starts_at <= now < ent.expires_at and ent.status != AccessStateEnum.ACCESS_BLOCKED.value:
                    rem_sec = (ent.expires_at - now).total_seconds()
                    rem_days = max(1, math.ceil(rem_sec / 86400))
                    return {
                        "has_access": True,
                        "state": AccessStateEnum.ACCESS_GRANTED_ADMIN.value,
                        "starts_at": ent.starts_at.isoformat(),
                        "expires_at": ent.expires_at.isoformat(),
                        "days_remaining": rem_days,
                        "hours_remaining": round(rem_sec / 3600, 1),
                        "is_ending_soon": rem_sec <= 48 * 3600,
                        "banner_message": None,
                    }

        # 2. Verifica assinatura futura ativa
        sub_stmt = (
            select(Subscription)
            .where(Subscription.user_id == user.id)
            .order_by(Subscription.expires_at.desc())
        )
        subs = list((await db.execute(sub_stmt)).scalars().all())
        for sub in subs:
            if sub.status == "active" and sub.starts_at <= now < sub.expires_at:
                rem_sec = (sub.expires_at - now).total_seconds()
                return {
                    "has_access": True,
                    "state": AccessStateEnum.SUBSCRIPTION_ACTIVE.value,
                    "starts_at": sub.starts_at.isoformat(),
                    "expires_at": sub.expires_at.isoformat(),
                    "days_remaining": max(1, math.ceil(rem_sec / 86400)),
                    "hours_remaining": round(rem_sec / 3600, 1),
                    "is_ending_soon": False,
                    "banner_message": None,
                }

        # 3. Verifica Trial de 7 dias (168 horas)
        trial_ent = next((e for e in entitlements if e.access_type == "trial_7d"), None)
        if not trial_ent:
            # Se um estudante foi criado antes da migração e não possui registro de trial, cria 1 único trial
            trial_ent = await cls.create_single_trial_for_user(db, user.id, now_utc=now)
            await db.commit()

        if trial_ent.starts_at <= now < trial_ent.expires_at and trial_ent.status != AccessStateEnum.ACCESS_BLOCKED.value:
            rem_seconds = (trial_ent.expires_at - now).total_seconds()
            rem_hours = rem_seconds / 3600.0
            rem_days = max(1, math.ceil(rem_seconds / 86400.0))
            ending_soon = rem_hours <= 48.0

            if ending_soon:
                msg = "Seu período gratuito está próximo do encerramento."
            else:
                msg = f"Você possui {rem_days} dias restantes de acesso gratuito."

            return {
                "has_access": True,
                "state": AccessStateEnum.TRIAL_ACTIVE.value,
                "starts_at": trial_ent.starts_at.isoformat(),
                "expires_at": trial_ent.expires_at.isoformat(),
                "days_remaining": rem_days,
                "hours_remaining": round(rem_hours, 1),
                "is_ending_soon": ending_soon,
                "banner_message": msg,
            }

        # Trial vencido pela data real (mesmo antes do cron rodar, já bloqueia e atualiza status se necessário)
        if trial_ent.status == AccessStateEnum.TRIAL_ACTIVE.value and now >= trial_ent.expires_at:
            trial_ent.status = AccessStateEnum.TRIAL_EXPIRED.value
            db.add(
                SubscriptionEvent(
                    user_id=user.id,
                    event_type="TRIAL_EXPIRED_REALTIME",
                    event_metadata={"expired_at": trial_ent.expires_at.isoformat(), "checked_at": now.isoformat()},
                )
            )
            await db.commit()

        return {
            "has_access": False,
            "state": AccessStateEnum.TRIAL_EXPIRED.value,
            "starts_at": trial_ent.starts_at.isoformat(),
            "expires_at": trial_ent.expires_at.isoformat(),
            "days_remaining": 0,
            "hours_remaining": 0,
            "is_ending_soon": False,
            "banner_message": None,
        }

    @classmethod
    async def enforce_active_access(
        cls,
        db: AsyncSession,
        user: User,
        now_utc: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """
        Lança HTTP 403 com código ACCESS_EXPIRED (nunca PAYMENT_REQUIRED)
        quando o período gratuito ou direito de acesso estiver encerrado.
        """
        access_info = await cls.evaluate_user_access(db, user, now_utc=now_utc)
        if access_info.get("state") == "SUBSCRIPTION_PAUSED" or access_info.get("is_paused"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "SUBSCRIPTION_PAUSED",
                    "state": "SUBSCRIPTION_PAUSED",
                    "message": "Sua assinatura está pausada. Retome os estudos na página Assinatura para voltar a utilizar a plataforma.",
                },
            )
        if not access_info["has_access"]:
            state = str(access_info.get("state") or AccessStateEnum.TRIAL_EXPIRED.value)
            if state in (AccessStateEnum.ACCESS_BLOCKED.value, "SUSPENDED", "BLOCKED"):
                err_code = "ACCESS_BLOCKED"
                err_msg = "Sua conta está temporariamente suspensa ou bloqueada. Entre em contato pelos canais oficiais na área autenticada."
            elif state == AccessStateEnum.SUBSCRIPTION_EXPIRED.value:
                err_code = "ACCESS_EXPIRED"
                err_msg = "Sua assinatura expirou. Renove seu plano para retomar os estudos. Seu histórico continua preservado."
            elif state == "PAYMENT_PENDING":
                err_code = "PAYMENT_PENDING"
                err_msg = "Seu pagamento PIX está pendente de confirmação. Acesse Minha Assinatura para concluir."
            else:
                err_code = "ACCESS_EXPIRED"
                err_msg = "Seu período gratuito foi concluído. Seus materiais e seu histórico de estudos continuam preservados."
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": err_code,
                    "state": state,
                    "message": err_msg,
                },
            )
        return access_info

    @classmethod
    async def process_expiration_cron(
        cls,
        db: AsyncSession,
        now_utc: Optional[datetime] = None,
    ) -> Dict[str, int]:
        """
        Execução idempotente do Cron a cada 5 minutos:
        1. Identifica usuários com trial vencido e atualiza status para TRIAL_EXPIRED.
        2. Identifica assinaturas futuras vencidas e atualiza para SUBSCRIPTION_EXPIRED.
        3. Registra eventos de vencimento sem duplicar.
        """
        now = now_utc or datetime.now(timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)

        expired_trials_count = 0
        expired_subs_count = 0

        # 1. Trials e entitlements ativos cujo expires_at já passou
        ent_stmt = select(AccessEntitlement).where(
            AccessEntitlement.status.in_(
                [AccessStateEnum.TRIAL_ACTIVE.value, AccessStateEnum.ACCESS_GRANTED_ADMIN.value]
            ),
            AccessEntitlement.expires_at <= now,
        )
        expired_ents = list((await db.execute(ent_stmt)).scalars().all())
        for ent in expired_ents:
            old_status = ent.status
            ent.status = AccessStateEnum.TRIAL_EXPIRED.value
            expired_trials_count += 1
            db.add(
                SubscriptionEvent(
                    user_id=ent.user_id,
                    event_type="CRON_ENTITLEMENT_EXPIRED",
                    event_metadata={
                        "entitlement_id": str(ent.id),
                        "previous_status": old_status,
                        "expired_at": ent.expires_at.isoformat(),
                        "processed_at": now.isoformat(),
                    },
                )
            )

        # 2. Assinaturas ativas vencidas
        sub_stmt = select(Subscription).where(
            Subscription.status == "active",
            Subscription.expires_at <= now,
        )
        expired_subs = list((await db.execute(sub_stmt)).scalars().all())
        for sub in expired_subs:
            sub.status = AccessStateEnum.SUBSCRIPTION_EXPIRED.value
            expired_subs_count += 1
            db.add(
                SubscriptionEvent(
                    user_id=sub.user_id,
                    event_type="CRON_SUBSCRIPTION_EXPIRED",
                    event_metadata={
                        "subscription_id": str(sub.id),
                        "expired_at": sub.expires_at.isoformat(),
                        "processed_at": now.isoformat(),
                    },
                )
            )

        if expired_trials_count > 0 or expired_subs_count > 0:
            await db.commit()

        return {
            "expired_trials_updated": expired_trials_count,
            "expired_subscriptions_updated": expired_subs_count,
        }


access_control_service = AccessControlService()
