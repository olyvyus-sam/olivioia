# MOY_GESTAO_ETAPA_01A_TESTES_E2E.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Relatório de Homologação Playwright E2E  
**Ambiente Testado:** Frontend compilado Next.js 14.2.35 (`standalone`) + Backend FastAPI real (`moy-cc-backend-preview:8054`) + PostgreSQL real de homologação (`olivio-test-pg`) via `http://127.0.0.1:3064`  
**Evidências (screenshots + JSON):** `/home/olyvyus/moy/staging/etapa01a_pw_evidence/`

---

## 1. Resumo Quantitativo Real

| Execução | Comando | Exit Code | Total | Executados | Aprovados | Reprovados | Ignorados |
|---|---|---:|---:|---:|---:|---:|---:|
| **Rodada 1 (`KEEP_LP_ACTIVE=1`)** | `KEEP_LP_ACTIVE=1 node scripts/pw_etapa01a_homologacao.js` | `0` | 34 | 34 | **34** | 0 | 0 |
| **Passo 17 (Restart Backend + Frontend)** | `docker restart moy-cc-backend-preview` + restart `server.js` + `curl /` | `0` | 1 | 1 | **1** (`HTTP 503`) | 0 | 0 |
| **Rodada 2 (Ciclo Completo)** | `KEEP_LP_ACTIVE=0 node scripts/pw_etapa01a_homologacao.js` | `0` | 36 | 36 | **36** | 0 | 0 |
| **Rodada 3 (Teste Negativo Controlado)** | `PW_NEGATIVE_PROBE=1 node scripts/pw_etapa01a_homologacao.js` | **`1`** (esperado `!= 0`) | 7 | 7 | 6 | **1 (controlado)** | 0 |

## 2. Viewports Obrigatórios Verificados (Seção 8.2)
- `1920x1080`: **PASS** (`overflow=0px`, Card P0 visível) — `vp_1920x1080.png`
- `1366x768`: **PASS** (`overflow=0px`, Card P0 visível) — `vp_1366x768.png`
- `1024x768`: **PASS** (`overflow=0px`, Card P0 visível) — `vp_1024x768.png`
- `768x1024`: **PASS** (`overflow=0px`, Card P0 visível) — `vp_768x1024.png`
- `390x844`: **PASS** (`overflow=0px`, Card P0 visível) — `vp_390x844.png`

## 3. Verificações Críticas Confirmadas
- **Isolamento de Rastreadores:** `trackers=0` (zero requisições a GTM/GA/Ads/Hotjar).
- **Estabilidade JS:** `page_errors=0`.
- **Manutenção Exclusiva Landing Page:** `/` retornou `HTTP 503`, `Cache-Control: no-store`, `CDN-Cache-Control: no-store`, `Retry-After: 1739`, página oficial MOY com botão `/login`; estudante permaneceu `/auth/me == 200`, `/dashboard == 200`, `/simulated-exams == 200`; webhook AbacatePay `!= 503`; restauração devolveu `HTTP 200`.
- **RBAC & Sessão:** estudante bloqueado (`403`), `readonly` lê (`200`) e é bloqueado na escrita (`403`), logout revoga sessão no servidor (`/auth/admin/me == 401`).
