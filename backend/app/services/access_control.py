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


class PaymentProvider(ABC):
    """Interface abstrata preparada para integração futura (Asaas, Mercado Pago, Stripe)."""

    @abstractmethod
    async def create_checkout_session(self, user_id: uuid.UUID, plan_code: str) -> Dict[str, Any]:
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

    async def create_checkout_session(self, user_id: uuid.UUID, plan_code: str) -> Dict[str, Any]:
        self._ensure_disabled()
        raise HTTPException(status_code=503, detail="Checkout indisponível.")

    async def cancel_subscription(self, external_id: str) -> bool:
        self._ensure_disabled()
        return False




class AsaasPaymentProvider(PaymentProvider):
    """Gateway Asaas com suporte a PIX com desconto progressivo único por CPF."""

    PIX_DISCOUNTS = {
        "TRIMESTRAL": 0.05,   # 5%
        "SEMESTRAL":  0.08,   # 8%
        "ANUAL":      0.10,   # 10%
    }

    PLAN_PRICES = {
        "TRIMESTRAL": 12990,  # R$ 129,90
        "SEMESTRAL":  23990,  # R$ 239,90
        "ANUAL":      39990,  # R$ 399,90
    }

    ASAAS_LINKS = {
        "TRIMESTRAL": "https://www.asaas.com/000/c/9plk4ubkohliud2k",
        "SEMESTRAL":  "https://www.asaas.com/000/c/q5asmyncu00vluro",
        "ANUAL":      "https://www.asaas.com/000/c/ntek1e38z4g03ykw",
    }

    async def create_checkout_session(self, user_id: uuid.UUID, plan_code: str) -> Dict[str, Any]:
        return {
            "url": self.ASAAS_LINKS.get(plan_code, ""),
            "provider": "asaas",
        }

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

        discount_pct = self.PIX_DISCOUNTS.get(plan_code, 0.0)
        original = self.PLAN_PRICES.get(plan_code, 0)
        discounted = round(original * (1 - discount_pct)) if not already_used else original

        return {
            "eligible": not already_used,
            "discount_percentage": round(discount_pct * 100),
            "original_price_cents": original,
            "discounted_price_cents": discounted,
        }

    async def create_pix_payment(
        self, db: AsyncSession, user_id: Optional[uuid.UUID], cpf: str, plan_code: str
    ) -> Dict[str, Any]:
        """Cria cobrança PIX no Asaas para o plano com desconto (se elegível)."""
        import httpx
        from datetime import datetime, timezone, timedelta
        from sqlalchemy import text as sql_text

        clean_cpf = cpf.replace(".", "").replace("-", "").strip()
        eligibility = await self.check_pix_discount_eligibility(db, user_id, clean_cpf, plan_code)
        value_cents = eligibility["discounted_price_cents"]
        value_brl = round(value_cents / 100.0, 2)
        due_date = (datetime.now(timezone.utc) + timedelta(hours=24)).strftime("%Y-%m-%d")

        async with httpx.AsyncClient(timeout=20.0) as client:
            headers = {
                "access_token": settings.ASAAS_API_KEY,
                "Content-Type": "application/json",
            }

            # Buscar ou criar cliente no Asaas pelo CPF
            resp_cust = await client.get(
                f"{settings.ASAAS_API_URL}/customers",
                params={"cpfCnpj": clean_cpf},
                headers=headers,
            )
            customers = resp_cust.json().get("data", [])

            if customers:
                customer_id = customers[0]["id"]
            else:
                r_new = await client.post(
                    f"{settings.ASAAS_API_URL}/customers",
                    json={"name": "Aluno Olivio AI", "cpfCnpj": clean_cpf},
                    headers=headers,
                )
                customer_id = r_new.json()["id"]

            # Criar cobrança PIX
            r_pay = await client.post(
                f"{settings.ASAAS_API_URL}/payments",
                json={
                    "customer": customer_id,
                    "billingType": "PIX",
                    "value": value_brl,
                    "dueDate": due_date,
                    "description": (
                        f"Olivio AI — {plan_code} "
                        f"(PIX com {eligibility['discount_percentage']}% OFF)"
                        if eligibility["eligible"]
                        else f"Olivio AI — {plan_code}"
                    ),
                    "externalReference": f"{user_id}:{plan_code}:{clean_cpf}",
                },
                headers=headers,
            )
            payment = r_pay.json()

        # Registrar uso do desconto se elegível
        if eligibility["eligible"] and payment.get("id"):
            await db.execute(
                sql_text("""
                    INSERT INTO pix_discount_usages
                        (cpf, user_id, plan_code, discount_percentage,
                         original_price_cents, discounted_price_cents, asaas_payment_id, status)
                    VALUES
                        (:cpf, :user_id, :plan_code, :discount_pct,
                         :orig, :disc, :payment_id, 'PENDING')
                    ON CONFLICT (cpf) DO NOTHING
                """),
                {
                    "cpf": clean_cpf,
                    "user_id": str(user_id) if user_id else None,
                    "plan_code": plan_code,
                    "discount_pct": eligibility["discount_percentage"],
                    "orig": eligibility["original_price_cents"],
                    "disc": value_cents,
                    "payment_id": payment.get("id"),
                },
            )
            await db.commit()

        pix_info = payment.get("pixQrCode") or {}
        return {
            "payment_id": payment.get("id"),
            "pix_copy_paste": pix_info.get("payload"),
            "pix_qr_code_url": pix_info.get("encodedImage"),
            "value": value_brl,
            "discount_applied": eligibility["eligible"],
            "discount_percentage": eligibility["discount_percentage"],
            "status": payment.get("status"),
        }

payment_provider = AsaasPaymentProvider()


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
                "price_cents": 12990,
                "currency": "BRL",
                "is_active": True,
                "checkout_enabled": False,
                "badge_text": None,
            },
            {
                "code": "SEMESTRAL",
                "name": "Plano Semestral",
                "duration_months": 6,
                "price_cents": 23990,
                "currency": "BRL",
                "is_active": True,
                "checkout_enabled": False,
                "badge_text": "MAIS TEMPO PARA SE PREPARAR",
            },
            {
                "code": "ANUAL",
                "name": "Plano Anual",
                "duration_months": 12,
                "price_cents": 39990,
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
        if not access_info["has_access"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "ACCESS_EXPIRED",
                    "state": access_info["state"],
                    "message": "Seu período gratuito foi concluído. Seus materiais e seu histórico de estudos continuam preservados.",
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
