import pytest
from app.services.plan_pricing import verified_installments, DEFAULT_PLAN_PRICE_CENTS


@pytest.mark.parametrize("code,n", [(code,n) for code,limit in zip(DEFAULT_PLAN_PRICE_CENTS,(3,6,12)) for n in range(1,limit+1)])
def test_native_quote(code,n):
    base = DEFAULT_PLAN_PRICE_CENTS[code]
    row = dict(installmentCount=n, total=base+100, customerFee=100, installmentAmount=(base+100)//n)
    quote = dict(amount=base,amountAfterDiscount=base,discount=0,installments=[row])
    assert verified_installments(quote,base,code)[0]["total"] == base+100
    row["customerFee"] += 1
    with pytest.raises(ValueError):
        verified_installments(quote,base,code)


@pytest.mark.asyncio
async def test_moy_checkout_requires_contract(monkeypatch):
    from fastapi import HTTPException
    from app.api.v1.endpoints import subscriptions as routes
    monkeypatch.setattr(routes.settings, "BRAND_NAME", "MOY")
    with pytest.raises(HTTPException) as err:
        await routes.create_abacatepay_checkout("ANUAL", None, None)
    assert err.value.status_code == 403
    assert err.value.detail["code"] == "MOY_CONTRACT_ACCEPTANCE_REQUIRED"


@pytest.mark.parametrize("payload,expected", [
    ({"platformFee": 410, "customerFee": 500}, 410),
    ({"platformFee": 0}, 0),
    ({"fee": 80}, 80),
    ({"customerFee": 808}, None),
    ({"platformFee": None, "fee": 80}, None),
    ({"platformFee": True}, None),
    ({"platformFee": -1}, None),
    ({"platformFee": 10001}, None),
])
def test_webhook_processing_fee(payload, expected):
    from app.api.v1.endpoints.subscriptions import _processing_fee
    assert _processing_fee(payload, 10000) == expected


@pytest.mark.parametrize("environment,dev,prod,key_mode,expected", [
    ("staging", True, False, "dev", True),
    ("staging", True, False, "prod", False),
    ("production", False, False, "prod", False),
    ("production", False, True, "dev", False),
    ("production", True, True, "prod", False),
    ("production", False, True, "prod", True),
])
def test_card_environment_guard(environment, dev, prod, key_mode, expected):
    from types import SimpleNamespace
    from app.services.plan_pricing import card_checkout_available
    config = SimpleNamespace(
        BRAND_NAME="MOY", ENVIRONMENT=environment, MOY_CARD_SANDBOX=dev,
        MOY_CARD_PRODUCTION_ENABLED=prod, ABACATEPAY_API_KEY=f"abc_{key_mode}_fixture",
        ABACATEPAY_CHECKOUT_PUBLIC_KEY="pk_fixture", ABACATEPAY_PUBLIC_KEY="fixture",
        ABACATEPAY_WEBHOOK_SECRET="fixture", ABACATEPAY_API_URL="https://api.abacatepay.com/v2",
    )
    assert card_checkout_available(config) is expected
    config.ABACATEPAY_CHECKOUT_PUBLIC_KEY = ""
    assert not card_checkout_available(config)
