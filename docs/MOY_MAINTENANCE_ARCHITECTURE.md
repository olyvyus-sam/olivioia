# MOY — Arquitetura Definitiva do Sistema de Manutenção (`MOY-MAINTENANCE-01`)

**Data:** 2026-12-27  
**Branch / SHA da Correção:** `fix/moy-maintenance-control-center` (`e15954b`)  
**Imagens Implantadas em Produção:**
- Backend: `moy-maint-backend:e15954b` (`sha256:193b00da1b79b81be0c0658a2e2761ad1052ce60d80d1df34d76b5de5c58c4b8`)
- Frontend: `moy-maint-frontend:e15954b` (`sha256:4d113f40fd65c8e8a0931b0e51994c28abdc7b8ba67bbcdb0b80e6b47db54f72`)

---

## 1. Causa Raiz Identificada na Auditoria

A auditoria direta no ambiente produtivo (`moy-prod-frontend`, `moy-prod-backend`, `moy-prod-nginx` e `https://moy.ia.br/`) comprovou **duas causas raiz P0 combinadas**:

1. **Fail-Open Silencioso no Middleware do Next.js (`frontend/src/middleware.ts`):**
   - O middleware lia apenas `process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"`.
   - No container produtivo `moy-prod-frontend`, apenas `BACKEND_INTERNAL_URL=http://moy-prod-backend:8000` e `API_INTERNAL_URL=http://moy-prod-backend:8000` estavam definidas.
   - Assim, 100% das requisições tentavam consultar `http://127.0.0.1:8000/api/v1/health/maintenance` dentro do container do frontend (`ECONNREFUSED`), caindo no `catch { return NextResponse.next(); }` e pulando tanto a verificação de manutenção quanto os cabeçalhos de bypass de cache.
2. **Cache Estático Full-Route do Next.js em `/` (`s-maxage=31536000` / `x-nextjs-cache: HIT`):**
   - `frontend/src/app/page.tsx` não declarava `export const dynamic = "force-dynamic"`, gerando HTML estático no build com `Cache-Control: s-maxage=31536000, stale-while-revalidate`.
3. **Defeitos Secundários Corrigidos:**
   - `frontend/src/app/manutencao/page.tsx` era client-only (`useEffect`), impedindo que clientes sem JS (`curl` / bots / probes) recebessem a mensagem personalizada no HTML 503. Convertido em Server Component dinâmico (`force-dynamic`) com paleta oficial MOY (`#082446`, `#EA731A`, `#F4F1E8`).
   - `backend/app/services/maintenance_service.py`: corrigido `NameError` em `body.get(errors)` → `body.get("errors")`, adicionado `SELECT ... FOR UPDATE` no PostgreSQL, health check do Redis e verificação HTTP real do domínio público (`verify_public_maintenance_state`).
   - `frontend/src/components/admin/maintenance-control-center.tsx`: eliminada duplicidade do cartão `landing_page` e substituído o selo genérico `"Cloudflare: Não configurado"` por indicadores diferenciados (Tunnel, Cache Externo, Purge API opcional e sonda HTTP real do domínio público com alerta de divergência).

---

## 2. Arquitetura e Fluxo Definitivo

```text
Admin (/gestao) ──► RBAC + MFA TOTP + CSRF + Origin
       │
       ▼
PUT /api/v1/admin/maintenance/{scope_key}
       │
       ├──► PostgreSQL (maintenance_scopes + maintenance_history + admin_audit_logs) [FONTE ÚNICA DA VERDADE]
       ├──► Redis (DEL moy:maintenance:snapshot:v1) [CACHE AUXILIAR — falha não reverte PG]
       └──► Cloudflare Purge API (OPCIONAL — falha/ausência não bloqueia manutenção)
       │
       ▼
Visitante em https://moy.ia.br/
       │
       ▼
Cloudflare Edge (CF-Cache-Status: DYNAMIC) ──► olivio_tunnel ──► moy-prod-nginx ──► moy-prod-frontend
       │
       ▼
frontend/src/middleware.ts ──► resolveInternalBackendOrigin() ──► GET /api/v1/health/maintenance (no-store)
       │
       ├──► Ativo: rewrite /manutencao (HTTP 503 + Cache-Control: no-store + Retry-After + SSR customizado)
       └──► Inativo: / (HTTP 200 + Cache-Control: no-store + CDN-Cache-Control: no-store)
```

---

## 3. Escopos Independentes e Rotas Afetadas

| Escopo (`scope_key`) | Rotas Frontend Bloqueadas (HTTP 503) | Endpoints Backend Bloqueados (HTTP 503) | Preservações Garantidas |
|---|---|---|---|
| `landing_page` (P0) | Exclusivamente `/` | Nenhum endpoint de API bloqueado | `/login`, `/dashboard`, `/gestao*`, `/concursos`, `/cronograma`, `/simulados`, `/inteligencia-banca`, `/tutor`, sessões, pagamentos e webhooks |
| `student_area` | `/dashboard`, `/concursos`, `/cronograma`, `/simulados`, `/tutor`, `/flashcards`, `/caderno-erros`, `/resumos`, `/prova-didatica`, `/inteligencia-banca`, `/assinatura`, etc. | APIs pedagógicas (`/study-plans`, `/questions`, `/simulated-exams`, `/rag`, `/agents`, `/bancas`, `/banca-dna`, `/ssot`, etc.) | `/`, `/gestao*`, `/api/v1/admin/*`, `*/admin/*`, webhooks |
| `new_signups` | `/register`, `/cadastro` | `POST /api/v1/auth/register` | Login de usuários existentes (`POST /api/v1/auth/login`) |
| `subscriptions` | — | `POST /api/v1/subscriptions/{checkout,subscribe,pix}`, `POST /api/v1/contracts/accept` | Assinaturas vigentes, `GET /subscriptions/*`, `POST /api/v1/subscriptions/webhooks/abacatepay` |
| `feature_tutor` | `/tutor`, `/agentes` | `/api/v1/rag*`, `/api/v1/agents*` | Demais módulos pedagógicos e `/gestao*` |
| `feature_question_gen` | — | `/api/v1/questions/generate*`, `/api/v1/banca-dna/generate*`, `/api/v1/question-gateway/generate*` | Acervo existente (`GET /api/v1/questions`) e históricos |
| `feature_simulated_exams` | `/simulados` | `/api/v1/simulated-exams*` | Demais módulos |
| `feature_notice_pipeline` | — | `/api/v1/catalog/{upload,ingest}`, `/api/v1/ssot/ingest`, `/api/v1/documents/upload` | Demais módulos |
| `feature_payments` | — | `/api/v1/subscriptions/{checkout,pix,subscribe}` | `POST /api/v1/subscriptions/webhooks/abacatepay` |
| `global_system` | Todas as rotas públicas e de estudante | Todas as APIs não isentas | `/gestao*`, `/api/v1/admin/*`, `*/admin/*`, `/api/v1/ai-ops/*`, `/api/v1/auth/admin/*`, `/api/v1/health*`, `/api/v1/subscriptions/webhooks/*` |

---

## 4. Resiliência e Comportamento sob Falhas

- **Redis indisponível:** `get_public_maintenance_snapshot` consulta diretamente o PostgreSQL; `update_maintenance_scope` persiste no PostgreSQL e ignora erro de invalidação Redis sem reverter a transação. O painel informa honestamente `redis.status = "unavailable"`.
- **Cloudflare API indisponível / não configurada:** Persistência no PostgreSQL e aplicação HTTP 503/200 continuam 100% operacionais graças à política `Cache-Control: no-store` + `Cloudflare-CDN-Cache-Control: no-store`.
- **Indisponibilidade simultânea de PostgreSQL e Redis:** O middleware aplica *fail-open* controlado apenas para não derrubar sessões autenticadas/administrativas, mantendo cabeçalhos `no-store` em `/`, enquanto a API administrativa recusa mutações e reporta erro real (nunca exibe falso sucesso).
