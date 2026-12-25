# MOY_GESTAO_ETAPA_01A_SEGURANCA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Auditoria de Segurança Administrativa

---

## 1. Controles Implementados e Verificados (Etapa 01 / 01-A)

| Controle | Implementação Real | Evidência / Teste | Estado |
|---|---|---|---|
| **Autenticação administrativa isolada** | `POST /api/v1/auth/admin/login` exige `role == ADMIN`, emite JWT `scope=admin` + `jti` + cookie `HttpOnly; SameSite=Lax` (`Secure` em produção). | `test_etapa01_admin_auth_cookie_revocation_and_rbac` (PASS) + Playwright E2E | Validado |
| **Separação de sessão estudante vs. admin** | `get_current_admin_context` rejeita qualquer token sem `scope == "admin"` com HTTP `403`. | Estudante bloqueado em `/auth/admin/login` (403) e `/admin/maintenance` (403) | Validado |
| **Revogação server-side de sessão** | `admin_sessions` (`jti`, `revoked_at`, `expires_at`, `last_seen_at`); `POST /auth/admin/logout` marca `revoked_at=now`. | Token antigo rejeitado com HTTP `401` imediatamente após logout | Validado |
| **Expiração por inatividade** | Timeout de 120 minutos em `get_current_admin_context` revogando automaticamente a sessão (`inactivity_timeout`). | Código auditado em `admin_rbac.py` | Validado |
| **RBAC granular no backend** | 12 perfis, 42 permissões via `require_admin_permission(...)` + `admin_role_assignments`. | Admin `readonly` lê manutenção (200) e é bloqueado (403) na escrita | Validado |
| **Confirmação reforçada em ação crítica** | `global_system` exige `maintenance:global` + `confirm_global=true` + `reason >= 5 chars`. | Sem `confirm_global`, retorna HTTP `400` | Validado |
| **Correção de `/gestao/seguranca`** | Migrado de `fetchApi` (token estudante) para `fetchAdminApi` (cookie/token admin) e incluído na Dimensão F. | Verificado no código e no Playwright E2E | Validado |
| **Proteção contra indexação** | `X-Robots-Tag: noindex, nofollow, noarchive` e `Cache-Control: no-store` em `/gestao*` via `middleware.ts`. | Verificado nos headers HTTP via Playwright E2E | Validado |
| **Auditoria imutável** | `admin_audit_logs` + `maintenance_history` registram ator, ação, data, recurso, ID, justificativa, diff e `correlation_id` sem senhas/tokens. | Verificado no banco `olivio-test-pg` | Validado |

## 2. Riscos Residuais Documentados (Honestidade)
1. **MFA (TOTP) para administradores:** coluna `mfa_verified` já preparada em `admin_sessions`, mas o fluxo TOTP/enrollment ainda não foi ativado (programado para Etapa 08 — Segurança e Conformidade).
2. **Proteção CSRF dedicada (Double-Submit Token):** mitigada parcialmente por `SameSite=Lax` + CORS restrito; token CSRF explícito recomendado na Etapa 08.
3. **Fallback `localStorage` em `admin-api.ts`:** mantido temporariamente para compatibilidade retroativa com clientes legados enquanto o cookie `HttpOnly` já é o mecanismo primário (`credentials: "include"`). Remoção total do `localStorage` prevista na Etapa 08 após migração completa de todas as telas.
