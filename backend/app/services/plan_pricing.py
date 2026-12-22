"""Canonical plan prices and PIX calculation in integer cents."""

from decimal import Decimal, ROUND_HALF_EVEN


DEFAULT_PLAN_PRICE_CENTS = {
    "TRIMESTRAL": 12_990,
    "SEMESTRAL": 23_990,
    "ANUAL": 39_990,
}

PIX_DISCOUNT_PERCENTAGES = {
    "TRIMESTRAL": 5,
    "SEMESTRAL": 8,
    "ANUAL": 10,
}


def pix_price_cents(plan_code: str, base_price_cents: int) -> int:
    """Calculate the published PIX amount, preserving the current half-even cent rule."""
    code = plan_code.upper().strip()
    discount = PIX_DISCOUNT_PERCENTAGES.get(code)
    if discount is None:
        raise ValueError("Plano sem desconto PIX configurado.")
    discounted = Decimal(base_price_cents) * Decimal(100 - discount) / Decimal(100)
    return int(discounted.quantize(Decimal("1"), rounding=ROUND_HALF_EVEN))
