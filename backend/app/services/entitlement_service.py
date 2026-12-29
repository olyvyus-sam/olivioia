import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.banca_dna import GeneratedBancaQuestion
from app.models.catalog import UserExam
from app.models.essay import Essay
from app.models.question import Question
from app.models.subscription import (
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionEvent,
    SubscriptionPlan,
)
from app.models.user import User, UserRoleEnum
from app.services.access_control import access_control_service

logger = logging.getLogger("entitlement_service")

# Matriz Oficial da Escada de Valor (-1 = ilimitado para o aluno, com teto silencioso de Fair Use)
PLAN_TIERS: Dict[str, Dict[str, Any]] = {
    "TRIAL": {
        "label": "Período Gratuito (7 dias)",
        "rank": 0,
        "features": {
            "adaptive_simulated_exams": True,
            "banca_dna_full": False,
            "vade_mecum_to_flashcard": True,
            "mind_maps": True,
            "audio_summaries": False,
            "tutor_voice": False,
            "score_prediction_pdf": False,
            "subscription_pause_30d": False,
        },
        "quotas": {
            "max_active_exams": 1,
            "essays_per_month": 2,
            "banca_dna_generations_per_month": 3,
        },
        "fair_use": {
            "essays_per_month": 2,
            "banca_dna_generations_per_month": 3,
        },
    },
    "TRIMESTRAL": {
        "label": "Plano Trimestral (Reta Final)",
        "rank": 1,
        "features": {
            "adaptive_simulated_exams": False,
            "banca_dna_full": False,
            "vade_mecum_to_flashcard": False,
            "mind_maps": False,
            "audio_summaries": False,
            "tutor_voice": False,
            "score_prediction_pdf": False,
            "subscription_pause_30d": False,
        },
        "quotas": {
            "max_active_exams": 1,
            "essays_per_month": 2,
            "banca_dna_generations_per_month": 0,
        },
        "fair_use": {
            "essays_per_month": 2,
            "banca_dna_generations_per_month": 0,
        },
    },
    "SEMESTRAL": {
        "label": "Plano Semestral (Mais Escolhido)",
        "rank": 2,
        "features": {
            "adaptive_simulated_exams": True,
            "banca_dna_full": True,
            "vade_mecum_to_flashcard": True,
            "mind_maps": True,
            "audio_summaries": False,
            "tutor_voice": True,
            "score_prediction_pdf": False,
            "subscription_pause_30d": False,
        },
        "quotas": {
            "max_active_exams": 3,
            "essays_per_month": 8,
            "banca_dna_generations_per_month": 30,
        },
        "fair_use": {
            "essays_per_month": 8,
            "banca_dna_generations_per_month": 30,
        },
    },
    "ANUAL": {
        "label": "Plano Anual (Aprovação Total)",
        "rank": 3,
        "features": {
            "adaptive_simulated_exams": True,
            "banca_dna_full": True,
            "vade_mecum_to_flashcard": True,
            "mind_maps": True,
            "audio_summaries": True,
            "tutor_voice": True,
            "score_prediction_pdf": True,
            "subscription_pause_30d": True,
        },
        "quotas": {
            "max_active_exams": -1,
            "essays_per_month": -1,
            "banca_dna_generations_per_month": -1,
        },
        "fair_use": {
            "essays_per_month": 60,
            "banca_dna_generations_per_month": 150,
        },
    },
    "ADMIN": {
        "label": "Acesso Administrativo Total",
        "rank": 99,
        "features": {
            "adaptive_simulated_exams": True,
            "banca_dna_full": True,
            "vade_mecum_to_flashcard": True,
            "mind_maps": True,
            "audio_summaries": True,
            "tutor_voice": True,
            "score_prediction_pdf": True,
            "subscription_pause_30d": True,
        },
        "quotas": {
            "max_active_exams": -1,
            "essays_per_month": -1,
            "banca_dna_generations_per_month": -1,
        },
        "fair_use": {
            "essays_per_month": 9999,
            "banca_dna_generations_per_month": 9999,
        },
    },
}

FEATURE_REQUIREMENTS: Dict[str, Tuple[str, str]] = {
    "adaptive_simulated_exams": ("SEMESTRAL", "Simulados Adaptativos IA focados em lacunas estão disponíveis a partir do Plano Semestral."),
    "banca_dna_full": ("SEMESTRAL", "O Raio-X completo da banca (perfil estatístico e estratégia personalizada) está disponível a partir do Plano Semestral. A geração de questões inéditas segue a cota mensal do seu plano."),
    "vade_mecum_to_flashcard": ("SEMESTRAL", "A conversão de artigos do Vade Mecum em Flashcards FSRS está disponível a partir do Plano Semestral."),
    "mind_maps": ("SEMESTRAL", "Mapas Mentais Interativos estão disponíveis a partir do Plano Semestral."),
    "tutor_voice": ("SEMESTRAL", "Entrada e leitura por Voz no Tutor IA estão disponíveis a partir do Plano Semestral."),
    "audio_summaries": ("ANUAL", "Áudio-Resumos em Português (PT-BR) são exclusivos do Plano Anual (Aprovação Total)."),
    "score_prediction_pdf": ("ANUAL", "Previsão Estatística de Nota (IC 95%) e Relatório de Evolução PDF são exclusivos do Plano Anual."),
    "subscription_pause_30d": ("ANUAL", "O direito a 1 pausa de 30 dias pós-prova é exclusivo do Plano Anual."),
}


class EntitlementService:
    """Fonte única da verdade para resolução de plano, permissões e cotas por ciclo de 30 dias."""

    @classmethod
    async def get_latest_entitlement(cls, db: AsyncSession, user_id) -> Optional[AccessEntitlement]:
        # Prioriza o vínculo pago/concedido ATIVO com plan_code (um trial criado depois não pode rebaixar o plano)
        now = datetime.now(timezone.utc)
        paid_stmt = (
            select(AccessEntitlement)
            .where(
                AccessEntitlement.user_id == user_id,
                AccessEntitlement.plan_code.isnot(None),
                AccessEntitlement.starts_at <= now,
                AccessEntitlement.expires_at > now,
                AccessEntitlement.access_type != "blocked",
            )
            .order_by(desc(AccessEntitlement.created_at))
            .limit(1)
        )
        paid = (await db.execute(paid_stmt)).scalar_one_or_none()
        if paid:
            return paid
        stmt = (
            select(AccessEntitlement)
            .where(AccessEntitlement.user_id == user_id)
            .order_by(desc(AccessEntitlement.created_at))
            .limit(1)
        )
        return (await db.execute(stmt)).scalar_one_or_none()

    @classmethod
    async def resolve_plan_code(cls, db: AsyncSession, user: User) -> Tuple[str, Optional[AccessEntitlement], Dict[str, Any]]:
        role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
        access_info = await access_control_service.evaluate_user_access(db, user)
        if role_str == UserRoleEnum.ADMIN.value or user.role == UserRoleEnum.ADMIN:
            return "ADMIN", None, access_info

        ent = await cls.get_latest_entitlement(db, user.id)
        now = datetime.now(timezone.utc)
        if (ent and ent.plan_code and ent.plan_code.upper() in PLAN_TIERS
                and ent.starts_at <= now < ent.expires_at
                and ent.status not in (AccessStateEnum.ACCESS_BLOCKED.value, AccessStateEnum.SUBSCRIPTION_EXPIRED.value)
                and ent.access_type != "blocked"):
            return ent.plan_code.upper(), ent, access_info

        # Fallback: busca Subscription ativa mais recente
        sub_stmt = (
            select(SubscriptionPlan.code)
            .join(Subscription, Subscription.plan_id == SubscriptionPlan.id)
            .where(Subscription.user_id == user.id, Subscription.status == "active",
                   Subscription.starts_at <= now, Subscription.expires_at > now)
            .order_by(desc(Subscription.created_at))
            .limit(1)
        )
        sub_plan_code = (await db.execute(sub_stmt)).scalar_one_or_none()
        if sub_plan_code and sub_plan_code.upper() in PLAN_TIERS:
            return sub_plan_code.upper(), ent, access_info

        state = access_info.get("state")
        if state == AccessStateEnum.ACCESS_GRANTED_ADMIN.value:
            return "ANUAL", ent, access_info
        return "TRIAL", ent, access_info

    @classmethod
    def compute_anniversary_cycle(cls, starts_at: Optional[datetime], now: Optional[datetime] = None) -> Tuple[datetime, datetime]:
        now = now or datetime.now(timezone.utc)
        if not starts_at:
            return now - timedelta(days=30), now + timedelta(days=30)
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=timezone.utc)
        elapsed_days = max(0, (now - starts_at).days)
        cycle_index = elapsed_days // 30
        cycle_start = starts_at + timedelta(days=cycle_index * 30)
        cycle_end = cycle_start + timedelta(days=30)
        return cycle_start, cycle_end

    @classmethod
    async def get_usage_in_cycle(cls, db: AsyncSession, user: User, cycle_start: datetime) -> Dict[str, int]:
        active_exams = (
            await db.execute(select(func.count(UserExam.id)).where(UserExam.user_id == user.id))
        ).scalar() or 0
        # A deletion moves a unit to the ledger atomically. Read both in one snapshot.
        essays_count = await db.scalar(select(
            select(func.count(Essay.id)).where(
                Essay.user_id == user.id, Essay.created_at >= cycle_start,
            ).scalar_subquery()
            + select(func.count(SubscriptionEvent.id)).where(
                SubscriptionEvent.user_id == user.id,
                SubscriptionEvent.event_type == "ESSAY_USAGE_RETAINED",
                SubscriptionEvent.created_at >= cycle_start,
            ).scalar_subquery()
        )) or 0
        # Questões inéditas geradas pelo usuário via BancaDNA no ciclo.
        # O fluxo por banca persiste Question com generated_by_user_id em metadata;
        # o fluxo direto BancaDNA persiste GeneratedBancaQuestion vinculada ao usuário.
        banca_gen_count = (
            await db.execute(
                select(func.count(Question.id)).where(
                    Question.is_ai_generated == True,
                    Question.created_at >= cycle_start,
                    Question.taxonomic_metadata["generated_by_user_id"].astext == str(user.id),
                )
            )
        ).scalar() or 0
        banca_gen_direct_count = (
            await db.execute(
                select(func.count(GeneratedBancaQuestion.id)).where(
                    GeneratedBancaQuestion.generated_by_user_id == user.id,
                    GeneratedBancaQuestion.created_at >= cycle_start,
                )
            )
        ).scalar() or 0
        return {
            "active_exams": int(active_exams),
            "essays_per_month": int(essays_count),
            "banca_dna_generations_per_month": int(banca_gen_count) + int(banca_gen_direct_count),
        }

    @classmethod
    async def get_entitlements_summary(cls, db: AsyncSession, user: User) -> Dict[str, Any]:
        plan_code, ent, access_info = await cls.resolve_plan_code(db, user)
        tier = PLAN_TIERS.get(plan_code, PLAN_TIERS["TRIAL"])
        now = datetime.now(timezone.utc)
        starts_at = ent.starts_at if ent else user.created_at
        cycle_start, cycle_end = cls.compute_anniversary_cycle(starts_at, now)
        usage = await cls.get_usage_in_cycle(db, user, cycle_start)

        alerts: List[str] = []
        days_rem = access_info.get("days_remaining")
        if days_rem is not None and 0 < days_rem <= 3:
            alerts.append(f"Seu acesso vence em {days_rem} dia(s). Renove para manter sua rotina sem interrupções.")

        for q_key, q_label in [
            ("essays_per_month", "Redações IA"),
            ("banca_dna_generations_per_month", "Questões BancaDNA"),
        ]:
            lim = tier["quotas"][q_key]
            used = usage.get(q_key, 0)
            if lim > 0 and used >= int(lim * 0.8):
                alerts.append(f"Você utilizou {used} de {lim} {q_label} neste ciclo.")

        return {
            "plan_code": plan_code,
            "plan_label": tier["label"],
            "plan_rank": tier["rank"],
            "access_state": access_info.get("state"),
            "has_access": bool(access_info.get("has_access")),
            "is_paused": bool(ent and ent.paused_at is not None),
            "paused_at": ent.paused_at.isoformat() if (ent and ent.paused_at) else None,
            "pause_used_count": ent.pause_used_count if ent else 0,
            "expires_at": access_info.get("expires_at"),
            "days_remaining": days_rem,
            "cycle_start": cycle_start.isoformat(),
            "cycle_resets_at": cycle_end.isoformat(),
            "features": tier["features"],
            "quotas": tier["quotas"],
            "usage": usage,
            "alerts": alerts,
        }

    QUOTA_RESERVATION_TTL_MINUTES = 15

    @classmethod
    async def enforce_feature(cls, db: AsyncSession, user: User, feature_key: str) -> None:
        plan_code, ent, access_info = await cls.resolve_plan_code(db, user)
        if not access_info.get("has_access"):
            await access_control_service.enforce_active_access(db, user)
        if ent and ent.paused_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "SUBSCRIPTION_PAUSED",
                    "message": "Sua assinatura está pausada. Retome os estudos na página Assinatura para utilizar este recurso.",
                },
            )
        tier = PLAN_TIERS.get(plan_code, PLAN_TIERS["TRIAL"])
        if not tier["features"].get(feature_key, False):
            req_plan, msg = FEATURE_REQUIREMENTS.get(
                feature_key, ("ANUAL", "Este recurso exclusivo exige upgrade de plano.")
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "PLAN_UPGRADE_REQUIRED",
                    "feature": feature_key,
                    "current_plan": plan_code,
                    "required_plan": req_plan,
                    "message": msg,
                },
            )

    @classmethod
    async def enforce_quota(cls, db: AsyncSession, user: User, quota_key: str, increment: int = 1) -> None:
        if increment < 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "INVALID_QUOTA_INCREMENT", "message": "Quantidade solicitada deve ser maior ou igual a 1."},
            )
        plan_code, ent, access_info = await cls.resolve_plan_code(db, user)
        if not access_info.get("has_access"):
            await access_control_service.enforce_active_access(db, user)
        if ent and ent.paused_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "SUBSCRIPTION_PAUSED",
                    "message": "Sua assinatura está pausada. Retome os estudos na página Assinatura.",
                },
            )
        tier = PLAN_TIERS.get(plan_code, PLAN_TIERS["TRIAL"])
        limit = tier["quotas"].get(quota_key, -1)
        fair_use_limit = tier["fair_use"].get(quota_key, 9999)
        effective_limit = fair_use_limit if limit == -1 else limit

        starts_at = ent.starts_at if ent else user.created_at
        cycle_start, _ = cls.compute_anniversary_cycle(starts_at)
        usage = await cls.get_usage_in_cycle(db, user, cycle_start)
        usage_key = "active_exams" if quota_key == "max_active_exams" else quota_key
        used = usage.get(usage_key, 0)

        if effective_limit == 0 or (used + increment) > effective_limit:
            next_plan = "SEMESTRAL" if plan_code in ("TRIAL", "TRIMESTRAL") else "ANUAL"
            if effective_limit == 0:
                msg = f"Este recurso não está incluído no {tier['label']}. Faça upgrade para o Plano {next_plan}."
            else:
                msg = f"Você atingiu o limite de {effective_limit} usos neste ciclo no {tier['label']}. Faça upgrade para o Plano {next_plan}."
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "PLAN_QUOTA_EXCEEDED" if effective_limit > 0 else "PLAN_UPGRADE_REQUIRED",
                    "quota": quota_key,
                    "used": used,
                    "limit": effective_limit,
                    "current_plan": plan_code,
                    "required_plan": next_plan,
                    "message": msg,
                },
            )

    @classmethod
    async def _lock_quota_scope(cls, db: AsyncSession, user: User, quota_key: str) -> None:
        lock_key = f"entitlement:{user.id}:{quota_key}"
        await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:lock_key))"), {"lock_key": lock_key})

    @classmethod
    async def _pending_reserved_amount(
        cls, db: AsyncSession, user_id, quota_key: str, cycle_start: datetime
    ) -> int:
        ttl_cutoff = (await db.scalar(select(func.clock_timestamp()))) - timedelta(minutes=cls.QUOTA_RESERVATION_TTL_MINUTES)
        pending_since = max(cycle_start, ttl_cutoff)
        rows = await db.execute(
            select(SubscriptionEvent.event_metadata).where(
                SubscriptionEvent.user_id == user_id,
                SubscriptionEvent.event_type == "QUOTA_RESERVATION",
                SubscriptionEvent.created_at >= pending_since,
                SubscriptionEvent.event_metadata["quota_key"].astext == quota_key,
                SubscriptionEvent.event_metadata["status"].astext == "pending",
            )
        )
        total = 0
        for metadata in rows.scalars().all():
            try:
                total += max(0, int((metadata or {}).get("amount", 0)))
            except (TypeError, ValueError):
                continue
        return total

    @classmethod
    async def reserve_quota(
        cls, db: AsyncSession, user: User, quota_key: str, increment: int = 1
    ):
        """Reserva de forma atômica uma cota antes da geração, evitando corrida entre requisições."""
        if increment < 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "INVALID_QUOTA_INCREMENT", "message": "Quantidade solicitada deve ser maior ou igual a 1."},
            )
        plan_code, ent, access_info = await cls.resolve_plan_code(db, user)
        if not access_info.get("has_access"):
            await access_control_service.enforce_active_access(db, user)
        if ent and ent.paused_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "SUBSCRIPTION_PAUSED",
                    "message": "Sua assinatura está pausada. Retome os estudos na página Assinatura.",
                },
            )
        tier = PLAN_TIERS.get(plan_code, PLAN_TIERS["TRIAL"])
        limit = tier["quotas"].get(quota_key, -1)
        fair_use_limit = tier["fair_use"].get(quota_key, 9999)
        effective_limit = fair_use_limit if limit == -1 else limit
        starts_at = ent.starts_at if ent else user.created_at
        cycle_start, _ = cls.compute_anniversary_cycle(starts_at)

        await cls._lock_quota_scope(db, user, quota_key)
        usage = await cls.get_usage_in_cycle(db, user, cycle_start)
        pending = await cls._pending_reserved_amount(db, user.id, quota_key, cycle_start)
        usage_key = "active_exams" if quota_key == "max_active_exams" else quota_key
        used = int(usage.get(usage_key, 0)) + pending

        if effective_limit == 0 or (used + increment) > effective_limit:
            await db.rollback()
            next_plan = "SEMESTRAL" if plan_code in ("TRIAL", "TRIMESTRAL") else "ANUAL"
            if effective_limit == 0:
                msg = f"Este recurso não está incluído no {tier['label']}. Faça upgrade para o Plano {next_plan}."
            else:
                msg = f"Você atingiu o limite de {effective_limit} usos neste ciclo no {tier['label']}. Faça upgrade para o Plano {next_plan}."
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "PLAN_QUOTA_EXCEEDED" if effective_limit > 0 else "PLAN_UPGRADE_REQUIRED",
                    "quota": quota_key,
                    "used": used,
                    "limit": effective_limit,
                    "current_plan": plan_code,
                    "required_plan": next_plan,
                    "message": msg,
                },
            )

        reservation = SubscriptionEvent(
            user_id=user.id,
            event_type="QUOTA_RESERVATION",
            event_metadata={
                "quota_key": quota_key,
                "amount": increment,
                "status": "pending",
                "cycle_start": cycle_start.isoformat(),
            },
        )
        db.add(reservation)
        await db.commit()
        await db.refresh(reservation)
        return reservation.id

    @classmethod
    async def _finalize_quota_reservation(cls, db: AsyncSession, reservation_id, status: str) -> None:
        event = await db.get(SubscriptionEvent, reservation_id, populate_existing=True)
        if not event or event.event_type != "QUOTA_RESERVATION":
            raise HTTPException(409, detail={"code": "QUOTA_RESERVATION_INVALID"})

        # Lock in the same order as reserve_quota, then read current row state.
        key = event.event_metadata["quota_key"]
        await db.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:lock_key))"),
            {"lock_key": f"entitlement:{event.user_id}:{key}"},
        )
        await db.refresh(event, with_for_update=True)
        if event.event_metadata.get("status") != "pending":
            if status == "released":
                return
            raise HTTPException(409, detail={"code": "QUOTA_RESERVATION_CLOSED"})
        expires = event.created_at + timedelta(minutes=cls.QUOTA_RESERVATION_TTL_MINUTES)
        if status == "completed" and await db.scalar(select(func.clock_timestamp())) >= expires:
            raise HTTPException(409, detail={"code": "QUOTA_RESERVATION_EXPIRED"})
        event.event_metadata = {**event.event_metadata, "status": status}
        await db.commit()

    @classmethod
    async def complete_quota_reservation(cls, db: AsyncSession, reservation_id) -> None:
        await cls._finalize_quota_reservation(db, reservation_id, "completed")

    @classmethod
    async def release_quota_reservation(cls, db: AsyncSession, reservation_id) -> None:
        await cls._finalize_quota_reservation(db, reservation_id, "released")

    @classmethod
    @asynccontextmanager
    async def quota_reservation(cls, db: AsyncSession, user: User, quota_key: str, increment: int = 1):
        """Reserva a cota, libera em caso de erro e conclui a reserva após persistir o consumo real."""
        reservation_id = await cls.reserve_quota(db, user, quota_key, increment=increment)
        try:
            yield reservation_id
            await cls.complete_quota_reservation(db, reservation_id)
        except BaseException:
            await db.rollback()
            try:
                await cls.release_quota_reservation(db, reservation_id)
            except Exception:
                logger.warning("Falha ao liberar reserva de cota. Expiração por TTL.")
                await db.rollback()
            raise


entitlement_service = EntitlementService()


def public_plan_limits(plan_code: str) -> list[str]:
    """Descrições públicas derivadas exclusivamente das permissões efetivas do plano."""
    tier = PLAN_TIERS.get(plan_code.upper())
    if not tier:
        return []
    quotas = tier.get("quotas", {})
    fair_use = tier.get("fair_use", {})
    benefits: list[str] = []

    active_exams = quotas.get("max_active_exams")
    if active_exams == -1:
        benefits.append("Editais simultâneos ilimitados")
    elif isinstance(active_exams, int) and active_exams > 0:
        benefits.append("1 edital ativo" if active_exams == 1 else f"Até {active_exams} editais simultâneos")

    essays = quotas.get("essays_per_month")
    fair_essays = fair_use.get("essays_per_month")
    if essays == -1 and isinstance(fair_essays, int) and fair_essays > 0:
        benefits.append(f"Até {fair_essays} correções de redação/discursivas por mês no uso justo")
    elif isinstance(essays, int) and essays > 0:
        benefits.append(f"Até {essays} correções de redação/discursivas por mês")

    banca_quota = quotas.get("banca_dna_generations_per_month")
    fair_banca = fair_use.get("banca_dna_generations_per_month")
    if banca_quota == -1 and isinstance(fair_banca, int) and fair_banca > 0:
        benefits.append(f"Até {fair_banca} gerações de questões inéditas BancaDNA por mês no uso justo")
    elif isinstance(banca_quota, int) and banca_quota > 0:
        benefits.append(f"Até {banca_quota} gerações de questões inéditas BancaDNA por mês")

    return benefits


def public_plan_benefits(plan_code: str) -> list[str]:
    tier = PLAN_TIERS.get(plan_code.upper())
    if not tier:
        return []
    features = tier["features"]
    benefits = public_plan_limits(plan_code)
    benefits.extend([
        "Cronograma e edital verticalizado",
        "Questões comentadas, caderno de erros e flashcards",
        "Simulados, resumos em texto e PDF",
        "Vade Mecum e Tutor Virtual por texto",
    ])
    labels = {
        "adaptive_simulated_exams": "Simulados inteligentes adaptativos",
        "banca_dna_full": "Raio-X completo da banca",
        "vade_mecum_to_flashcard": "Vade Mecum integrado a flashcards",
        "mind_maps": "Mapas mentais interativos",
        "audio_summaries": "Resumos em áudio",
        "tutor_voice": "Tutor Virtual com voz",
        "score_prediction_pdf": "Previsão de desempenho e relatório PDF",
        "subscription_pause_30d": "Pausa da assinatura por até 30 dias",
    }
    benefits.extend(labels[key] for key, enabled in features.items() if enabled and key in labels)
    return benefits
