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


def verified_installments(quote: dict, base: int, code: str) -> list[dict]:
    """Repasse nativo. Nunca somar uma segunda tarifa ao total cotado."""
    if quote.get("amount") != base or quote.get("amountAfterDiscount") != base or quote.get("discount") != 0:
        raise ValueError("Cotação incompatível")
    limit = {"TRIMESTRAL": 3, "SEMESTRAL": 6, "ANUAL": 12}[code]
    result = {}
    for row in quote["installments"]:
        n, total, fee, part = (row[k] for k in ("installmentCount", "total", "customerFee", "installmentAmount"))
        if any(type(v) is not int or v <= 0 for v in (n, total, fee, part)):
            raise ValueError("Valores de parcela inválidos")
        if n in result or total - fee != base or abs(total - part*n) >= n:
            raise ValueError("Repasse inconsistente")
        if n <= limit:
            result[n] = dict(count=n, total=total, fee=fee, installment=part)
    return [result[k] for k in sorted(result)]


def card_checkout_available(settings) -> bool:
    if not (
        settings.BRAND_NAME.strip().lower() == "moy"
        and settings.ABACATEPAY_CHECKOUT_PUBLIC_KEY.startswith("pk_")
        and settings.ABACATEPAY_API_URL.rstrip("/") == "https://api.abacatepay.com/v2"
        and settings.ABACATEPAY_WEBHOOK_SECRET
        and settings.ABACATEPAY_PUBLIC_KEY
    ):
        return False
    if settings.ENVIRONMENT == "staging":
        return (
            settings.MOY_CARD_SANDBOX
            and not settings.MOY_CARD_PRODUCTION_ENABLED
            and settings.ABACATEPAY_API_KEY.startswith("abc_dev_")
        )
    return (
        settings.ENVIRONMENT == "production"
        and settings.MOY_CARD_PRODUCTION_ENABLED
        and not settings.MOY_CARD_SANDBOX
        and settings.ABACATEPAY_API_KEY.startswith("abc_prod_")
    )
