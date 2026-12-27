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
