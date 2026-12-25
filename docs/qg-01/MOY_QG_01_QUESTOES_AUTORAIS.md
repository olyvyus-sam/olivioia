# MOY_QG_01_QUESTOES_AUTORAIS.md

**Etapa:** MOY-QG-01 — Governança de Questões Autorais da MOY

## 1. Capacidade Real Comprovada no Fornecedor
- O OpenAPI 3.1.0 (`v3/api-docs`) **não expõe** endpoints REST `POST/PUT/DELETE` para criação/edição/exclusão de questões próprias.
- O plano Pro permite cadastrar questões próprias pelo **painel web do fornecedor** e consultá-las via `GET /api/v1/questoes?origem=proprias`.

## 2. Arquitetura de Soberania da MOY
- A fonte primária de questões autorais permanece no PostgreSQL próprio da MOY (`questions`).
- Tabela `authorial_question_sync_registry` com `CHECK (is_student_private = false)` e `CHECK (is_third_party_protected = false)`.
- Endpoint `POST /api/v1/question-gateway/admin/authorial/stage` comprovado via HTTP real:
  - Bloqueou tentativa de envio com `is_student_private=true` retornando **HTTP 403**.
  - Exige aprovação explícita (`license_clearance_verified=true`) antes de liberar pacote para cadastro autorizado no painel.
