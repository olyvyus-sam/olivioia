"""
Fonte única de verdade (backend) para regras comerciais públicas da MOY.

Consolida preços/descontos (`plan_pricing`), limites e benefícios efetivos
(`entitlement_service.PLAN_TIERS`), trial e disponibilidade de cartão.
Não altera preços, benefícios ou limites: apenas evita divergência entre
backend, contrato, landing e páginas públicas.
"""
from __future__ import annotations

from typing import Any, Dict, List
from app.core.config import settings
from app.services.entitlement_service import PLAN_TIERS, public_plan_benefits, public_plan_limits
from app.services.plan_pricing import (
    DEFAULT_PLAN_PRICE_CENTS,
    PIX_DISCOUNT_PERCENTAGES,
    card_checkout_available,
    pix_price_cents,
)

TRIAL_DURATION_HOURS = 168
TRIAL_DURATION_DAYS = 7
TRIAL_MAX_PER_CPF = 1
PIX_DISCOUNT_MAX_PER_CPF = 1
PLAN_ORDER = ("TRIMESTRAL", "SEMESTRAL", "ANUAL")

# Canais oficiais confirmados pelo responsável em 30/12/2026.
# A confirmação humana autoriza a publicação operacional em UI/API; não
# substitui a aprovação formal de conteúdo/versão dos documentos jurídicos.
OFFICIAL_CONTACTS: Dict[str, Dict[str, Any]] = {
    "support": {
        "address": "suporte@moy.ia.br",
        "status": "confirmed",
        "published": True,
        "note": "Canal confirmado pelo responsável; publicado em UI/API operacional.",
    },
    "privacy": {
        "address": "privacidade@moy.ia.br",
        "status": "confirmed",
        "published": True,
        "note": "Canal confirmado pelo responsável; publicado em UI/API operacional.",
    },
}

BRAND = {
    "name": "MOY",
    "full_name": "Mind Over Yesterday",
    "domain": "https://moy.ia.br",
    "colors": {"primary": "#EA731A", "secondary": "#082446", "neutral": "#F4F1E8"},
    "slogans": [
        "Supere o ontem. Conquiste o amanhã.",
        "A inteligência da sua aprovação.",
        "Seu sonho merece um futuro.",
    ],
}

# Regra de cálculo do prazo de arrependimento: usa o marco mais antigo entre
# aceite e confirmação financeira (conservador para não restringir direito do
# consumidor). A redação final do marco inicial depende de revisão jurídica.
WITHDRAWAL_WINDOW_DAYS = 7
WITHDRAWAL_START_POLICY = "earliest_of_acceptance_and_payment_confirmation"


def _fmt_brl(cents: int) -> str:
    val = cents / 100.0
    s = f"{val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


def public_plans_rules() -> List[Dict[str, Any]]:
    plans: List[Dict[str, Any]] = []
    duration_days = {"TRIMESTRAL": 90, "SEMESTRAL": 180, "ANUAL": 365}
    duration_months = {"TRIMESTRAL": 3, "SEMESTRAL": 6, "ANUAL": 12}
    labels = {
        "TRIMESTRAL": "Plano Trimestral",
        "SEMESTRAL": "Plano Semestral",
        "ANUAL": "Plano Anual",
    }
    for code in PLAN_ORDER:
        base = DEFAULT_PLAN_PRICE_CENTS[code]
        discount = PIX_DISCOUNT_PERCENTAGES[code]
        pix = pix_price_cents(code, base)
        tier = PLAN_TIERS[code]
        plans.append(
            {
                "code": code,
                "name": labels[code],
                "duration_months": duration_months[code],
                "duration_days": duration_days[code],
                "modality": "pagamento_unico",
                "auto_renew": False,
                "price_cents": base,
                "price_formatted": _fmt_brl(base),
                "pix_discount_percentage": discount,
                "pix_price_cents": pix,
                "pix_price_formatted": _fmt_brl(pix),
                "pix_discount_once_per_cpf": PIX_DISCOUNT_MAX_PER_CPF,
                "quotas": tier["quotas"],
                "fair_use": tier["fair_use"],
                "limits": public_plan_limits(code),
                "benefits": public_plan_benefits(code),
                "pause_30d": bool(tier["features"].get("subscription_pause_30d")),
            }
        )
    return plans


def public_commercial_rules() -> Dict[str, Any]:
    return {
        "brand": BRAND,
        "trial": {
            "duration_hours": TRIAL_DURATION_HOURS,
            "duration_days": TRIAL_DURATION_DAYS,
            "max_per_cpf": TRIAL_MAX_PER_CPF,
            "requires_card": False,
            "automatic_charge": False,
            "quotas": PLAN_TIERS["TRIAL"]["quotas"],
            "fair_use": PLAN_TIERS["TRIAL"]["fair_use"],
        },
        "plans": public_plans_rules(),
        "payment": {
            "pix_provider": "abacatepay",
            "card_enabled": bool(card_checkout_available(settings)),
            "card_pilot_policy": "desabilitado no piloto; habilitar somente com flags/chaves validadas e aprovação",
            "automated_refund_supported": False,
            "refund_mode": "manual_controlled",
        },
        "withdrawal": {
            "window_days": WITHDRAWAL_WINDOW_DAYS,
            "start_policy": WITHDRAWAL_START_POLICY,
            "legal_definition_pending": True,
        },
        "contacts": {
            key: {
                "status": value["status"],
                "published": value["published"],
                "address": value["address"] if value["published"] else None,
                "note": value["note"],
            }
            for key, value in OFFICIAL_CONTACTS.items()
        },
    }
