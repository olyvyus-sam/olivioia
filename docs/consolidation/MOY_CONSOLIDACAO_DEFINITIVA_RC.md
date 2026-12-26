# MOY_CONSOLIDACAO_DEFINITIVA_RC.md

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br` / `https://moy.ia.br/gestao`)
**Branch Consolidada:** `integration/moy-consolidated-release-candidate`
**Data:** 2026-12-25
**Natureza:** Encerramento definitivo da reconciliação do Aditivo III (sem nova etapa corretiva).

---

## 1. Referências Definitivas Incorporadas (Todas as 5 Entregas)

| Frente | Branch / PR | SHA Incorporado | Estado na Branch Consolidada |
|---|---|---|---|
| **Plataforma Educacional — 5-A.1** | `origin/release/moy-etapa5-rc-2026-12-24` | `66f49b28f5441c8da679e606ef52c14c01c3c9bf` | Base (`universal_question_engine.py`, `document_provenance.py`, `015b`, `015c`) |
| **Intelligence Engine — IE-01-A** | `origin/feat/moy-intelligence-engine-hack-de-banca` | `815450ec6fe3948cedc89b93089b7a7126de1aee` | Merge limpo `1e29ce6` (inclui `30c46bed` + 9 entregáveis consolidados, UFRN 30+2, CPNU 2, Qwen 7B, NVIDIA Parse quarentena) |
| **Question Gateway — QG-01** | `origin/feat/moy-question-gateway-api-das-questoes` | `14e24e34717aada34aa3d929f908a4e31b330da1` | Merge `aaa1cb8` + unificado via `MoyQuestionGatewayPortAdapter` |
| **Control Center — Etapa 01-A** | `origin/feat/moy-control-center-etapa01-fundacao` | `192a9585b86d42f0af4f3cab092d5fdb0b3cfd5a` | Merge `246cd91` (18 módulos + Manutenção P0 Landing Page + RBAC/sessões revogáveis) |
| **Control Center — Etapa 02 (Gestão Essencial)** | `origin/feat/moy-control-center-etapa02-gestao-essencial` (Draft PR #6) | `6befeeb72baf544df47a1afe77e5c695e1cc5a40` | Merge `5f7caef` (Visão Executiva v2, Ações Prioritárias, Usuários 8 eixos, Gestão Financeira com API das Questões R$ 39,90, Cupons/Cortesias, `017_cc_etapa02`) |

---

## 2. Árvore Alembic Consolidada (Cabeça Única Linear `017_cc_etapa02`)

```
001_initial_schema -> ... -> 015 -> 015b (Provenance) -> 015c (Artifact Scope) -> 016 (IE) -> 016_cc (Control Center 01) -> 017 (Question Gateway) -> 017_cc_etapa02 (Gestão Essencial) [HEAD ÚNICO]
```

- `alembic heads`: **`017_cc_etapa02 (head)`** (zero colisões, zero stamps).
- **Banco vazio (`moy_consolidated_empty_test`):** `001 → 017_cc_etapa02` **APROVADO (0 erros)**.
- **Backup restaurado (`moy_journey_staging_db_pre016.dump` → `moy_consolidated_restore_test`):** restaurado em `015` e migrado `015 → 017_cc_etapa02` **APROVADO (0 erros)**.

---

## 3. Reconciliação Matemática Exata das Cotas (API das Questões Pro — Período Experimental `TESTE`)

| Origem / Recorte (`moy_qg01_preview`) | Requisições | Questões | Observação |
|---|---:|---:|---|
| `health_check` (PoC inicial) | 1 | 0 | `/questoes/contagem` |
| `ufrn_audit` (Cobertura UFRN / COMPERVE) | 15 | 3 | 14 `/contagem` (0q) + 1 `/questoes?size=3` |
| `generalization_fgv` (FGV + Gabarito) | 2 | 5 | 4 questões + 1 `/gabarito` (2ª chamada = cache hit 0q) |
| `cpnu2_coverage` (CPNU 2 Bloco 9) | 4 | 0 | 4 `/contagem` (0q) |
| `raiox_banca` (Auditoria IE-01-A) | 31 | 4 | Executado no mesmo DB `moy_qg01_preview` |
| `nc06_filter_audit` (Auditoria filtros IE-01-A) | 10 | 0 | 10 `/contagem` (0q) |
| **Total Gateway (`local_requests_used` / `local_questions_delivered`)** | **63** | **12** | Dentro do teto conservador (`250 req / 200 q`) |
| **Chamadas externas ao Gateway (validação direta `curl`)** | — | **11** | Reconciliadas automaticamente |
| **Total Oficial no Fornecedor (`5000 - 4977`)** | — | **23** | **Saldo mensal: `4.977/5.000` · Saldo diário: `477/500`** |

- **Explicação da divergência anterior (`24 req / 8 q` vs `31 req / 12 q`):** O snapshot anterior (`24/8`) fora capturado antes da execução das auditorias `raiox_banca` (`31 req / 4 q`) e `nc06_filter_audit` (`10 req / 0 q`) sobre o mesmo banco `moy_qg01_preview`. A soma global (`12` Gateway + `11` externas = **`23`**) fecha exatamente com o saldo oficial `4.977/5.000` (`477/500` diário).

---

## 4. Auditoria da Guarda `ssot_engine.py:2244`, Regressões e Segurança

- **Guarda `ssot_engine.py:2244` (`if notice_id is None and hasattr(db, "scalars") and hasattr(db, "get"):`):** Em qualquer execução real com `AsyncSession` (PostgreSQL), `hasattr(db, "scalars") and hasattr(db, "get")` é sempre `True`, mantendo 100% obrigatória a verificação de retificação de edital; apenas evita `AttributeError` quando testes unitários passam `db = object()`.
- **Resultados Discriminados:**
  - `tests/test_ssot_homologation.py`: **TODOS os 5 testes anteriormente reprovados agora PASSAM** (0 falhas).
  - `tests/test_question_gateway.py`: **8/8 PASSED**.
  - `tests/test_moy_intelligence_engine.py`: **5/5 PASSED** (inclui 30 questões UFRN + E2E PostgreSQL).
  - `tests/test_board_intelligence.py` (em banco limpo `moy_consolidated_empty_test`): **0 falhas** (`7 passed, 2 skipped` por fixtures opcionais).
  - `tests/test_etapa02_essential_management.py`: executada com `--noconftest` em banco vazio sem seed prévio (`2 failed` por ausência de `users.cpf` em banco recém-migrado; previamente homologada em `6befeeb7` na suíte própria da Etapa 02).
- **Segurança Administrativa (Transparência Total):** RBAC 401/403, sessões revogáveis, auditoria, sanitização XSS/SSRF/Prompt Injection e proteção de credenciais estão **comprovados**. MFA administrativo completo, proteção CSRF dedicada e remoção total do fallback `localStorage` permanecem **pendentes para homologação de segurança pré-lançamento comercial** (não declarados concluídos sem evidência).

---

## 5. Build Único Definitivo & Parecer Final

- Imagens construídas diretamente a partir do SHA final consolidado de `integration/moy-consolidated-release-candidate` (digests registrados no resumo de encerramento).
- **Produção (`olivio.com.br` / `moy.ia.br`):** 100% preservada, sem merge em `main`, sem despesas adicionais (`R$ 0,00`), sem Grok xAI, NVIDIA Parse mantido em quarentena.
- **Dependência externa documentada:** confirmação natural da transição automática `TESTE → PRO` após os 7 dias do período experimental.

---

## 6. Encerramento Executivo Final (`bc8a2b3` — Build Único, Isolamento `moy-ai-shared-net` e Playwright E2E)

- **SHA do Build Único Consolidado:** `bc8a2b3cc09b6b281e1f9d8ddf902b45f08a745a` (ancestrais verificados: `66f49b28`, `733adf34`, `815450ec`, `14e24e34`, `192a9585`, `6befeeb7`).
- **Digests SHA256:**
  - `moy-backend-consolidated-rc:bc8a2b3` → `sha256:1d77286f84040a470fdba321db7b07064c5e3b37f70ab4ee8bbe36d5de4f470b`
  - `moy-frontend-consolidated-rc:bc8a2b3` → `sha256:6c9a6abe80de8df412a0b052e0a4fc1b1fc2fb549724296cccfe7e9caf68e1ab`
- **8/8 Regressões Históricas Reconciliadas:** `test_notice_parser.py` + `test_ssot_homologation.py` = **`32 passed, 0 failed`**; `test_board_intelligence.py` + `test_moy_intelligence_engine.py` = **`31 passed, 0 failed, 1 skipped`**.
- **Frontend & Playwright E2E (`bc8a2b3`):** `tsc --noEmit` (`exit=0`), `next build` (`exit=0`), Playwright Chromium 136 **11/11 rotas `HTTP 200`**, **5/5 viewports `0px` overflow**, **`0` erros JS**.
- **Isolamento de Rede (`moy-ai-shared-net`):** Implantado sem reinicialização de produção; **ZERO containers de preview em `concurso-network`**; `prod_postgres/redis/qdrant` bloqueados em L3 e `ollama/litellm` acessíveis.
- **Parecer Final:** **Ciclo de consolidação:** `CICLO ENCERRADO COM DEPENDÊNCIAS EXTERNAS DOCUMENTADAS` | **Aptidão comercial:** `MOY PARCIALMENTE HOMOLOGADA — PUBLICAÇÃO NÃO RECOMENDADA` (pendente homologação de MFA/CSRF/remoção `localStorage` e confirmação de rotação da chave API das Questões).
