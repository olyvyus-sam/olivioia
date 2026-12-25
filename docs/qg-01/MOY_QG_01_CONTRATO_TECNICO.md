# MOY_QG_01_CONTRATO_TECNICO.md

**Etapa:** MOY-QG-01 — Contrato Técnico de Integração
**Data:** 2026-12-25

## 1. Contrato de Entrada e Saída do MOY Question Gateway
- **Prefixo REST interno:** `/api/v1/question-gateway` (16 rotas registradas em `backend/app/api/v1/endpoints/question_gateway.py`).
- **Rotas Estudante / Plataforma (JWT + `access_control_service.enforce_active_access`):**
  - `GET /search` — pesquisa filtrada e paginada com sanitização anti-XSS e cache técnico 30d.
  - `GET /questions/{provider_code}/{external_id}` — recuperação priorizando cache válido <= 30d.
  - `POST /questions/{provider_code}/{external_id}/answer` — correção sob demanda via `/gabarito` (cacheado 30d) + gravação exclusiva de IDs em `external_question_user_history`.
  - `POST /questions/{provider_code}/{external_id}/contest` — contestação, quarentena e reporte opcional ao provedor.
  - `GET /reference/{entity}` — catálogos abertos em cache de memória (0 cota).
  - `GET /coverage` — contagem via `/questoes/contagem` (0 questões consumidas).
  - `POST /select` — Motor Inteligente de Seleção Híbrida (12 etapas).
- **Rotas Administrativas / Control Center (`require_role([UserRoleEnum.ADMIN])`):**
  - `GET /admin/providers`, `POST /admin/providers/{provider_code}/test-connection`, `PATCH /admin/providers/{provider_code}/config`, `POST /admin/providers/{provider_code}/cache/purge`, `GET /admin/audit-logs`, `GET/POST /admin/taxonomy-mappings`, `GET /admin/authorial`, `POST /admin/authorial/stage`.

## 2. Mapeamento de Erros HTTP do Fornecedor
| HTTP | Código Interno | Retry Automático | Ação no Gateway |
|---|---|---|---|
| `401` | `auth_invalid_key` | Não | Bloqueia chamada, audita sem expor chave |
| `402` | `subscription_required` | Não | Aciona fallback interno |
| `403` | `account_or_origin_forbidden` | Não | Aciona fallback interno |
| `404` | `not_found` | Não | Em `/gabarito`, retorna `gabarito_indisponivel` sem marcar erro ao aluno |
| `422` | `validation_error` | Não | Propaga erro sanitizado |
| `429` | `rate_or_quota_limit` | Apenas se rajada `Retry-After <= 5s` | Se cota esgotada, ativa fallback |
| `5xx` / Timeout / DNS | `provider_http_5xx` / `provider_timeout` | Sim (até 2x com backoff + jitter) | Incrementa circuit breaker (abre após 5 falhas consecutivas por 90s) |
