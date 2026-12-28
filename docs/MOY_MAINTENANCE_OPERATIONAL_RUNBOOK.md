# MOY — Runbook Operacional do Modo de Manutenção (`MOY-MAINTENANCE-01`)

**Console Oficial:** `https://moy.ia.br/gestao` (e `https://moy.ia.br/gestao/manutencao`)  
**Dependência de Terminal / Cloudflare para Operação Diária:** **Nenhuma.**

---

## 1. Operação Normal pelo Proprietário (Zero Terminal)

### Ativar Manutenção Exclusiva da Landing Page (P0)
1. Acesse `https://moy.ia.br/gestao` autenticado com MFA TOTP.
2. Na **Central de Controle Independente do Modo de Manutenção**, localize o cartão **CONTROLE EXCLUSIVO P0 — Landing Page Institucional**.
3. *(Opcional)* Clique em **Pré-visualizar** para conferir a tela de manutenção sem alterar o estado real.
4. Clique em **Ativar Manutenção da Landing Page**.
5. Ajuste título, mensagem, previsão de retorno (opcional) e preencha a **Justificativa administrativa** (mínimo 5 caracteres).
6. Clique em **Ativar Manutenção Imediatamente**.
7. A interface consulta automaticamente `https://moy.ia.br/` e exibe `Estado efetivo no domínio público: HTTP 503` + `Cache externo: Validado` + `Tunnel: Operacional`.

### Desativar Manutenção da Landing Page
1. No mesmo cartão P0, clique em **Desativar Manutenção da Landing Page**.
2. Informe a justificativa e clique em **Desativar Manutenção e Restaurar Acesso**.
3. A interface confirma imediatamente `Estado efetivo no domínio público: HTTP 200`.

### Verificar Divergência
- Se houver divergência entre o estado persistido no PostgreSQL e o HTTP retornado por `https://moy.ia.br/`, um alerta vermelho explícito é exibido no cartão P0. Clique em **Atualizar** para reexecutar a sonda pública real.

---

## 2. Recuperação de Falhas (Contingência)

### Caso A — Redis indisponível
- Nenhuma ação manual necessária para manter o modo de manutenção funcionando: o backend lê diretamente do PostgreSQL (`moy_prod_db`).

### Caso B — Restauração de Emergência via Banco (se interface inacessível)
```bash
docker exec moy-prod-backend python3 -c "
import asyncio
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.models.user import User, UserRoleEnum
from app.services.maintenance_service import update_maintenance_scope
async def restore():
    async with AsyncSessionLocal() as db:
        adm = (await db.execute(select(User).where(User.role == UserRoleEnum.ADMIN).limit(1))).scalar_one()
        await update_maintenance_scope(db, scope_key='landing_page', actor=adm, reason='Restauração emergencial', enabled=False)
asyncio.run(restore())
"
```

---

## 3. Procedimento de Rollback das Imagens

Imagens de rollback preservadas integralmente em `misscat`:
- Backend anterior: `moy-rc-backend:b687804`
- Frontend anterior: `moy-rc-frontend:1c8575e`
- Backup pré-deploy de `moy_prod_db`: `/home/olyvyus/moy/backups/moy_prod_db_pre_maint_e15954b.dump` (`SHA-256: 9e5e73af22d4e9274c4edb5a40f9d8f7f838dcf553490efc36740bd6e1627857`)

Para reverter instantaneamente sem tocar em PostgreSQL, Redis, `olivio_tunnel`, Olivio AI ou Dona Gata:
```bash
docker rm -f moy-prod-backend moy-prod-frontend
docker run -d --name moy-prod-backend --network concurso-network --restart unless-stopped --memory 2g --cpus 2 -p 127.0.0.1:8060:8000 --env-file /home/olyvyus/moy/prod/moy_prod.env moy-rc-backend:b687804
docker run -d --name moy-prod-frontend --network concurso-network --restart unless-stopped --memory 1g --cpus 1 -e NODE_ENV=production -e BACKEND_INTERNAL_URL=http://moy-prod-backend:8000 -e API_INTERNAL_URL=http://moy-prod-backend:8000 moy-rc-frontend:1c8575e
docker exec moy-prod-nginx nginx -s reload
```
