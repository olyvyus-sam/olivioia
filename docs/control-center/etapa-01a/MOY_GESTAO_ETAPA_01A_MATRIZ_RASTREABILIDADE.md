# MOY_GESTAO_ETAPA_01A_MATRIZ_RASTREABILIDADE.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Matriz de Rastreabilidade Oficial (Seção 17)

> Estados permitidos (Seção 17): `HOMOLOGADO` | `IMPLEMENTADO, NÃO HOMOLOGADO` | `REPROVADO` | `BLOQUEADO` | `NÃO IMPLEMENTADO`

| ID | Descrição | Prioridade | Rota / Endpoint | Persistência | Permissão | Evidência Real | Estado |
|---|---|---|---|---|---|---|---|
| `CC-01-01` | Build real de produção Next.js + Typecheck + Lint + Vitest | P0 | `frontend/` | N/A | N/A | `tsc` Exit 0, `lint` Exit 0, `vitest` 54/54 PASS, `next build` Exit 0 (`standalone/server.js`) | **HOMOLOGADO** |
| `CC-01-02` | Autenticação admin isolada + cookie `HttpOnly` + revogação server-side | P0 | `/api/v1/auth/admin/login`, `/logout`, `/me` | `admin_sessions` (`016`) | `scope=admin` | Backend PASS + Playwright `AUTH-01..04` PASS (`401` pós-logout) | **HOMOLOGADO** |
| `CC-01-03` | RBAC granular (12 perfis, 42 permissões) no backend | P0 | `/api/v1/admin/rbac/*`, `admin_rbac.py` | `admin_role_assignments` (`016`) | `security:read/write` | Backend PASS + Playwright `RBAC-01` (`readonly` 200 leitura / 403 escrita) | **HOMOLOGADO** |
| `CC-01-04` | Botão exclusivo P0 de Manutenção da Landing Page (`https://moy.ia.br`) na Visão Executiva | P0 | `/gestao`, `PUT /api/v1/admin/maintenance/landing_page` | `maintenance_scopes`, `maintenance_history` (`016`) | `maintenance:write` | Playwright `P0-LP-01..11` PASS + `HTTP 503` + `Retry-After` + restauração `HTTP 200` | **HOMOLOGADO** |
| `CC-01-05` | Independência operacional da área do estudante, simulados, webhooks e `/gestao` durante manutenção da Landing Page | P0 | `middleware.ts`, `maintenance_middleware.py` | PostgreSQL + Redis | Bypass inviolável | Playwright `P0-LP-06..09` PASS (`/auth/me=200`, `/dashboard=200`, `/simulated-exams=200`, webhook `!=503`) | **HOMOLOGADO** |
| `CC-01-06` | Persistência pós-restart real de backend e frontend | P0 | `moy-cc-backend-preview` + `server.js` | PostgreSQL (`olivio-test-pg`) | N/A | Passo 17: `HTTP_AFTER_RESTART=503` após `docker restart` + restart Next.js | **HOMOLOGADO** |
| `CC-01-07` | Manutenção geral (com `confirm_global`), parcial, precedência simultânea e agendamento automático pós-logout | P0 | `/api/v1/admin/maintenance/*` | PostgreSQL | `maintenance:write`, `maintenance:global` | Backend `test_etapa01_p0_*` e `test_etapa01a_simultaneous_*` (PASS) | **HOMOLOGADO** |
| `CC-01-08` | Cabeçalhos Cloudflare Free (`CDN-Cache-Control: no-store`, `Cloudflare-CDN-Cache-Control: no-store`) | P0 | `frontend/src/middleware.ts` | N/A | Público | Playwright `CF-01` e `P0-LP-03` PASS | **HOMOLOGADO** |
| `CC-01-09` | Conector de Purge Ativo via API Cloudflare v4 | P1 | `maintenance_service.py` | `maintenance_history` | `maintenance:write` | Retorna `not_configured` honestamente; sem credenciais em staging | **BLOQUEADO** |
| `CC-01-10` | Arquitetura de 6 Dimensões / 18 Módulos + correção `/gestao/seguranca` + `X-Robots-Tag: noindex` | P0 | `/gestao/*` | N/A | `scope=admin` | Playwright `NAV-01..02`, `NAV-SUB`, `SEC-01`, 5 viewports `overflow=0px` | **HOMOLOGADO** |
| `CC-01-11` | Isolamento de preview (zero GTM/rastreadores, zero DB prod) | P0 | `layout.tsx`, `olivio-test-pg` | `olivio-test-pg` | N/A | Playwright `ISO-01` (`trackers=0`) | **HOMOLOGADO** |
| `CC-01-12` | Substituição de branding `Olivio AI` → `Moy IA` | P1 | 38 arquivos frontend/backend | N/A | N/A | Vitest 54/54 PASS + Build produção PASS | **HOMOLOGADO** |
| `CC-01-13` | Inventário IA oficial (Groq gratuito, 0 referências a Grok, inferência real Ollama, 2 ferramentas NVIDIA) | P0 | `MOY_GESTAO_ETAPA_01A_INVENTARIO_IA.md` | N/A | N/A | Grep `grok`=0; Ollama `qwen2.5:1.5b`=`OK` (`4.923 ms`) | **HOMOLOGADO** |
| `CC-01-14` | MFA (TOTP) e Double-Submit CSRF dedicado | P1 | `admin_sessions.mfa_verified` | Coluna criada em `016` | `scope=admin` | Fluxo TOTP programado para Etapa 08 | **IMPLEMENTADO, NÃO HOMOLOGADO** |
