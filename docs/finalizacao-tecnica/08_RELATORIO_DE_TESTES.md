# 08 — Relatório de Testes

## Frontend (worktree local após alterações)

```bash
cd frontend
npx tsc --noEmit
npx vitest run
```

- `tsc`: **RC=0**.
- Vitest: **10 arquivos, 59 testes, 59 passed, RC=0**.
- Inclui `src/lib/__tests__/contact.test.ts` atualizado para canais confirmados e `mailto` funcional.

## Backend direcionado

```bash
python -m pytest tests/test_d21_legal_governance_cancellation.py -q
```

- Resultado: **7 passed, 0 failed, RC=0** (19 warnings).
- Executado em container backend `moy-backend-commercial-p0:e3012a3` com código montado, PostgreSQL 16 descartável e flags de pagamento/checkout desligadas.

## Backend seletivo por arquivo em PostgreSQL 16 descartável

- Ambiente: container PostgreSQL 16 descartável `olivio_ci`, loopback, removido ao final; migração `alembic upgrade head` **RC=0**.
- 22 arquivos executados individualmente para evitar interferência de event loop/fixtures.
- **17 arquivos com RC=0; 5 arquivos com falha; 164 passed, 10 failed**.
- Falhas registradas sem ajuste artificial:
  - `test_admin_console.py`: 1 falha — cadastro de teste sem aceite obrigatório de Termos (422).
  - `test_auth.py`: 2 falhas — fixture `client` retorna `async_generator` (erro de teste legado).
  - `test_mcp_and_agents.py`: 2 falhas — `KeyError: 'status'` e orquestrador assíncrono.
  - `test_phase5_evolution.py`: 4 falhas — cadastro de teste sem aceite obrigatório de Termos (422).
  - `test_summary_generator.py`: 1 falha, 1 passed.
- Não executados nesta rodada: `test_ssot_phase01_integration.py`, `test_plan_entitlements.py`, `test_commercial_access.py` (exigem API/banco isolados adicionais; não simulados como aprovados).
- A primeira tentativa de suíte completa falhou na coleta/ambiente (dependência `mcp_server` fora do contexto e event loop), sem resultado conclusivo; os logs por arquivo são a evidência válida desta rodada.

## Evidências

Logs sanitizados em `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/finalizacao-tecnica-20261230/logs/` (`frontend-quick.log`, `backend-d21.log`, `backend-byfile.tsv`, `alembic-upgrade.log`, `one-*.log`) e `SHA256SUMS` no diretório pai.

**Avaliação:** frontend e regressões críticas passam; a suíte backend ampla ainda possui dívida de testes/fixtures e não atinge regressão zero. Portanto, a finalização técnica é **parcial**.
