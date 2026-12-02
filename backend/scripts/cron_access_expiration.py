#!/usr/bin/env python3
"""
Cron Automático de Expiração de Acessos (A cada 5 minutos):
1. Usa pg_try_advisory_lock no PostgreSQL para garantir lock distribuído (previne concorrência).
2. Identifica usuários com trial de 168h vencido e atualiza status para TRIAL_EXPIRED.
3. Identifica assinaturas vencidas e atualiza para SUBSCRIPTION_EXPIRED.
4. Registra eventos de vencimento de forma idempotente em subscription_events.
"""
import asyncio
from datetime import datetime, timezone
from sqlalchemy import text

from app.core.database import AsyncSessionLocal
from app.services.access_control import access_control_service

ADVISORY_LOCK_KEY = 948271645


async def run_expiration_cron() -> None:
    async with AsyncSessionLocal() as db:
        lock_res = await db.execute(
            text(f"SELECT pg_try_advisory_lock({ADVISORY_LOCK_KEY})")
        )
        acquired = lock_res.scalar()
        if not acquired:
            print(
                f"[{datetime.now(timezone.utc).isoformat()}] [Cron 5min] Outra instância já está executando. Ignorando."
            )
            return

        try:
            stats = await access_control_service.process_expiration_cron(db)
            print(
                f"[{datetime.now(timezone.utc).isoformat()}] [Cron 5min] Processamento concluído: "
                f"trials_expirados={stats['expired_trials_updated']}, "
                f"assinaturas_expiradas={stats['expired_subscriptions_updated']}"
            )
        finally:
            await db.execute(text(f"SELECT pg_advisory_unlock({ADVISORY_LOCK_KEY})"))


if __name__ == "__main__":
    asyncio.run(run_expiration_cron())
