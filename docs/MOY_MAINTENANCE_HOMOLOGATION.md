# MOY — Relatório de Homologação e Evidências (`MOY-MAINTENANCE-01`)

**Data de Execução:** 2026-12-27  
**Classificação Final:** **`MOY-MAINTENANCE-01 — 100% IMPLEMENTADO, HOMOLOGADO E OPERACIONAL EM PRODUÇÃO`**  
**Branch / SHA Final:** `fix/moy-maintenance-control-center` (`e15954b`)  
**Digests Implantados em Produção:**
- `moy-maint-backend:e15954b` — `sha256:193b00da1b79b81be0c0658a2e2761ad1052ce60d80d1df34d76b5de5c58c4b8`
- `moy-maint-frontend:e15954b` — `sha256:4d113f40fd65c8e8a0931b0e51994c28abdc7b8ba67bbcdb0b80e6b47db54f72`

---

## 1. Testes Automatizados (Backend — PostgreSQL 16 + Redis 7 Reais)

- `backend/tests/test_etapa01_foundation_and_maintenance.py`: **3/3 PASSED** (RBAC, cookies `HttpOnly`, revogação, MFA, CSRF, precedência simultânea, agendamento, HTTP 503 server-side).
- `backend/tests/test_maintenance_definitive.py`: **7/7 PASSED** (10 escopos registrados, preservação total de APIs/webhooks sob `landing_page` e `global_system`, mapeamento real de todos os módulos, correção `NameError` Cloudflare, indicador honesto sem credenciais, detecção de consistência 503 e divergência `CF-Cache-Status: HIT`).

---

## 2. Homologação Completa em Staging (PostgreSQL 16 + Redis 7 + Nginx + Playwright 5 Resoluções)

- **Segurança & Governança:** Sem auth (`401`), estudante (`403`), admin pré-MFA (`403`), admin pós-MFA sem CSRF (`403`), origem inválida (`403`), admin com MFA + CSRF + Origin (`200`).
- **Pré-visualização (`/manutencao?preview=1`):** Renderizou sem alterar o estado real (`/` manteve `200`).
- **Ativação / Desativação P0:** `/` alternou `200` → `503` (com `Cache-Control: no-store`, `Retry-After > 0`, mensagem customizada no SSR HTML, `suporte@moy.ia.br`, botão `/login`) → `200` imediatamente.
- **Preservação de rotas durante `landing_page`:** `/login`, `/dashboard`, `/gestao`, `/concursos`, `/cronograma`, `/simulados`, `/inteligencia-banca`, `/tutor` e `POST /api/v1/subscriptions/webhooks/abacatepay` preservados (nenhum retornou `503`).
- **Persistência pós-reinício isolado:** `PRE_RESTART_HTTP=503` → `docker restart moy-maint-stg-backend moy-maint-stg-frontend` → `POST_RESTART_HTTP=503` → restauração `POST_RESTORE_HTTP=200`.
- **Playwright nas 5 resoluções oficiais (HTTP 503, card visível, CTA `/login` visível, zero overflow horizontal):**
  - `1920×1080`: **PASS**
  - `1366×768`: **PASS**
  - `1024×768`: **PASS**
  - `768×1024`: **PASS**
  - `390×844`: **PASS**
- **Indicadores UI verificados no Playwright:** `lpCardCount: 1` (duplicidade eliminada), `Tunnel: Operacional`, `Cache externo: Validado`, `Purge API: Opcional (não configurado)`, `Estado efetivo no domínio público: HTTP 200/503`.

---

## 3. Homologação Real no Domínio Público (`https://moy.ia.br/`)

| Teste | Resultado Real Observado |
|---|---|
| **Teste A — Baseline Operacional** | `https://moy.ia.br/` → `HTTP/2 200`, `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`, `CF-Cache-Status: DYNAMIC`; `/gestao` → `200`. |
| **Teste B — Ciclo 1 Ativação** | `https://moy.ia.br/` → **`HTTP/2 503`**, `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`, `Retry-After: 1799`, `CF-Cache-Status: DYNAMIC`, página oficial MOY (`Estamos preparando melhorias para você.` + `suporte@moy.ia.br`). Preservados: `/login` (`200`), `/gestao` (`200`), `/dashboard` (`200`), `POST /api/v1/subscriptions/webhooks/abacatepay` (`401` — validação AbacatePay ativa, não bloqueado por 503). Sonda pública interna: `live_probe_consistent: true`. |
| **Teste C — Ciclo 1 Desativação** | `https://moy.ia.br/` → **`HTTP/2 200`**, `Cache-Control: no-store`, `CF-Cache-Status: DYNAMIC`, conteúdo PLG restaurado sem cache residual. |
| **Teste D — Ciclo 2 Repetição** | Ativação → **`HTTP/2 503`** (`Retry-After: 1799`); Desativação final → **`HTTP/2 200`** (`CF-Cache-Status: DYNAMIC`). |
| **Teste E — Sem API Cloudflare** | `cf_purge_status: not_configured` — manutenção 100% operacional sem credenciais de purge. |
| **Teste F — Preservação Externa (`misscat`)** | Olivio AI (`200`/`200`), Dona Gata (`running`), `olivio_tunnel` (`running`, intacto desde `2026-12-06`), 52/52 containers, RAM `11Gi` livre, Swap `11Gi` livre, PSI `0.00`, Disco `/` `49%`. |
