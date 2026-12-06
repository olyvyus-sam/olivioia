import asyncio
from sqlalchemy import text
from app.core.database import AsyncSessionLocal

SQL1 = """
CREATE TABLE IF NOT EXISTS pix_discount_usages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cpf VARCHAR(14) NOT NULL UNIQUE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    plan_code VARCHAR(50) NOT NULL,
    discount_percentage NUMERIC(5,2) NOT NULL,
    original_price_cents INT NOT NULL,
    discounted_price_cents INT NOT NULL,
    provider_payment_id VARCHAR(100),
    status VARCHAR(50) DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
"""

SQL2 = "CREATE INDEX IF NOT EXISTS ix_pix_discount_usages_cpf ON pix_discount_usages(cpf)"

async def migrate():
    async with AsyncSessionLocal() as session:
        await session.execute(text(SQL1))
        await session.execute(text(SQL2))
        await session.commit()
        print("OK: Tabela pix_discount_usages criada com sucesso")

if __name__ == "__main__":
    asyncio.run(migrate())
