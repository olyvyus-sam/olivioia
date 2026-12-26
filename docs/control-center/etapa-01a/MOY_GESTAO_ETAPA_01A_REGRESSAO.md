# MOY_GESTAO_ETAPA_01A_REGRESSAO.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Relatório de Ausência de Regressões (Seção 16)

---

## 1. Frontend — Vitest (Suíte Existente)
- **Comando:** `./node_modules/.bin/vitest run`
- **Exit Code:** `0`
- **Arquivos:** `9 passed (9)`
- **Testes:** `54 passed (54)` | Reprovados: `0` | Ignorados: `0`
- **Tempo:** `1.18s`
- **Regressões:** **0** (inclusive após substituição global de `Olivio AI` → `Moy IA`).

## 2. Frontend — TypeScript & ESLint
- **Typecheck (`./node_modules/.bin/tsc --noEmit`):** Exit Code `0` (**0 erros**).
- **Lint (`npm run lint`):** Exit Code `0` (**0 erros**; 0 warnings nos arquivos da Etapa 01/01-A).

## 3. Backend — Testes Executados contra PostgreSQL Isolado (`olivio-test-pg`)
- **Etapa 01 / 01-A (`test_etapa01_foundation_and_maintenance.py`):** `3/3 PASS` (autenticação/cookie/revogação/RBAC; manutenção independente/HTTP 503/Retry-After/Landing exclusiva; precedência simultânea e agendamento automático).
- **NVIDIA Lightning (`test_nvidia_lightning_integration.py`):** `3/3 PASS`.
- **Document Parser (`test_parser.py`):** `2/2 PASS`.
- **Notice Parser (`test_notice_parser.py`):** `1 PASS`, `1 FAIL` preexistente (`test_parse_notice_text_extraction`, não relacionado à Etapa 01).
- **Admin Console Legado (`test_admin_console.py`):** `1 FAIL` preexistente (helper legado `_register_temp_user` não enviava `accepted_terms: true`, exigido por alteração LGPD anterior à Etapa 01).

## 4. Conclusão de Regressão
- **Zero regressões introduzidas pela Etapa 01 / 01-A.** Falhas preexistentes em testes legados foram documentadas honestamente sem ocultação nem exclusão.
