# MOY — Correção QG-01 e consolidação da auditoria RIP-002 G/H (OpenCode)

Data: 2027-01-02
Branch: `fix/moy-rip-002-gh-opencode` (base `69a4a2e47133b4db35955dd114692071d62236ca`)
Commit de código validado: `6fb6c7c0a040d2f7d7f948bf0e3690546870a148`
Status global: **PARTIAL / NO-GO comercial**. A regressão QG-01 e a configuração das suítes obrigatórias foram corrigidas e os dois workflows passam no mesmo SHA; a auditoria independente do Codex e a autorização do proprietário continuam obrigatórias antes de qualquer publicação.

## 1. Problema e causa raiz

1. **QG-01 (regressão de CI)**: `MoyQuestionGatewayService.search_questions` reutilizava `_recent_search_pages` antes de `check_and_reserve_capacity`. Assim, uma repetição sequencial após esgotamento de cota recebia cache hit (`200`) em vez de `429`, permitindo bypass das cotas comerciais e do provedor. O coalescing concorrente já estava correto; a falha era específica do reuso sequencial.
2. **48 erros / 5 falhas / 5 ignorados no log `m9_backend_pytest.log`**: execução em ambiente incompatível (`ENVIRONMENT=staging`, sem `MOY_TEST_DATABASE_URL`, sem API de teste, sem frontend montado e sem PostgreSQL descartável no loopback). Não eram 48 defeitos de produto. A tabela da seção 4 classifica cada grupo.
3. **Divergência da matriz de segurança (24/8 x 23/9)**: em `37936b8` havia 24 caminhos iguais a SEC e 8 divergentes; `447d80f` alterou `gateway_service.py` para a deduplicação sequencial, passando a 23 iguais e 9 divergentes em `69a4a2e`. O método de comparação é o mesmo (`git rev-parse <rev>:<path>`); a diferença é o único arquivo do gateway.

## 2. Solução aplicada

- `backend/app/services/question_gateway/quota_manager.py`: `check_and_reserve_capacity` recebeu `reserve_burst: bool = True`. O caminho de acerto de cache usa `reserve_burst=False` porque não haverá chamada externa, mas continua validando provedor ativo, circuit breaker, orçamento de homologação, cotas mensais oficiais/locais de requisições e questões e cotas diárias oficiais. Nenhum contador é incrementado na admissão.
- `backend/app/services/question_gateway/gateway_service.py`: o reuso sequencial em memória (TTL padrão de 60 s, limite de 128 entradas, configurável por classe para teste) só é servido depois da admissão comercial acima. Ao expirar, a entrada é descartada e uma nova chamada externa é exigida. O acerto continua registrando `cache_hit_delta=1` sem consumir requisição ou questão; coalescing concorrente, contabilização de falha e isolamento por processo foram preservados. Não há cache persistente novo nem ampliação do TTL contratual de 30 dias do `ExternalQuestionCache`.
- `backend/tests/test_commercial_access.py`: mantido o teste concorrente original e adicionados testes de (a) reuso sequencial autorizado, expiração, nova chamada e bloqueio por cota de questões, e (b) isolamento entre instâncias/processos com ledger global esgotado.

Não foram alteradas regras de negócio, asserções existentes, produção, `main`, nem removidos/ignorados testes. NVIDIA Parse permanece `DEFERRED` e não foi testado/consumido.

## 3. Arquivos e testes

Arquivos de código do commit `6fb6c7c`:
- `backend/app/services/question_gateway/gateway_service.py`
- `backend/app/services/question_gateway/quota_manager.py`
- `backend/tests/test_commercial_access.py` (+120 linhas)

Documentação deste commit: este relatório e `docs/checkpoints/OPENCODE_CONTINUITY.md`.

### Suítes obrigatórias — execução local isolada (PostgreSQL 16 + Redis descartáveis)

| Suíte | Resultado |
|---|---|
| `tests/test_commercial_access.py` | **34 passed**, 0 failed, 0 skipped |
| `tests/test_moy_rip_001.py` + `tests/test_question_gateway.py` | **41 passed**, 0 failed, 0 skipped |
| `tests/test_evidence_validation.py` + `tests/test_ssot_phase01_integration.py` | **128 passed**, 0 failed, 0 skipped |

Total das suítes obrigatórias: **203 passed, 0 failed, 0 skipped**. Logs e `SHA256SUMS` em `/home/olyvyus/moy/staging/rip002gh-opencode-evidence/` (ambiente restrito no Misscat): `mandatory_commercial_access.log`, `mandatory_rip001_question_gateway.log`, `mandatory_evidence_ssot.log`.

### GitHub Actions — mesmo SHA `6fb6c7c0a040d2f7d7f948bf0e3690546870a148`

| Workflow | Run | Resultado |
|---|---|---|
| CI Concurso Platform (run 66) | https://github.com/olyvyus-sam/olivioia/actions/runs/53287437531 | **success** |
| Homologação SSOT (run 230) | https://github.com/olyvyus-sam/olivioia/actions/runs/53287437608 | **success** |

O job de backend do Platform passou por migrações Alembic, paridade ORM, suíte principal, suíte SSOT e suíte comercial dedicada; o frontend passou por `tsc`, lint, Vitest e build. O workflow SSOT passou por migrações, quatro suítes SSOT e frontend.

## 4. Classificação integral do log antigo (`m9_backend_pytest.log`)

### 48 erros de fixture/ambiente

| Grupo | Quantidade | Causa |
|---|---:|---|
| `test_commercial_access.py` | 32 | `TEST_DATABASE_URL=None`; `_assert_isolated_test_database` falhou com `AttributeError` antes de qualquer asserção de produto |
| `test_moy_rip_001.py` | 13 | fixture exigiu PostgreSQL descartável `olivio_ci` em loopback; ambiente não tinha o banco |
| `test_d21_legal_governance_cancellation.py` | 3 | mesmo PostgreSQL descartável ausente |

Com o ambiente descartável correto e o banco dedicado `moy_commercial_test` (CI e execução local), todos esses testes executam e passam nas suítes correspondentes.

### 5 falhas reais do log antigo

| Teste | Causa no log antigo | Situação atual |
|---|---|---|
| `test_b1_security_homologation.py::test_b1_9_frontend_zero_localstorage_tokens` | `FileNotFoundError` de `/frontend/src/lib/admin-api.ts`; frontend não montado no container | Passa com worktree completo/CI |
| `test_board_intelligence.py::test_official_questions_exist_in_db` | `MOY_TEST_DATABASE_URL=None` | Passa no banco dedicado/CI |
| `test_board_intelligence.py::test_api_bancas_returns_200` | `MOY_TEST_API_BASE_URL` sem hostname de teste | Passa com `moy-test`/CI |
| `test_catalog_and_pipeline.py::test_catalog_original_25_scenarios_run_on_disposable_postgres` | `ENVIRONMENT=staging` em vez de `test` | Passa com `ENVIRONMENT=test`/CI |
| `test_official_portal_enrichment.py::test_selectable_position_parity_and_no_legacy_brand_in_modal` | `FileNotFoundError` de `/frontend/src/components/modals/select-position-modal.tsx`; frontend não montado | Passa com worktree completo/CI |

### 5 ignorados no log antigo

Os 5 ignorados correspondem aos 5 testes de `tests/test_plan_entitlements.py`, cuja fixture `isolated_candidate_services` faz `pytest.skip` quando `MOY_TEST_API_BASE_URL` ou `MOY_TEST_DATABASE_URL` estão ausentes. Com o ambiente da suíte comercial dedicada, os 5 executam; `test_full_e2e_intelligence_engine_postgres` não foi ignorado no log antigo porque `DATABASE_URL` PostgreSQL estava configurada. Não há skips novos ou artificiais.

## 5. Reconciliação de controles de segurança e funcionalidade produtiva

Fonte: `rip002gh-antigravity-review-69a/paths.txt` e `history.txt`. Comparação por blob Git (`git rev-parse <rev>:<path>`):

- 32 caminhos backend avaliados; `SEC=e049dec75db30970fe0343ce00918df0f056f99d`, `HEAD` candidato e produção `9c6657be9f988bc4f05ebd023ecae809b14bad0a`.
- Em `37936b8`: **24 idênticos / 8 divergentes**. Com o QG-01 em `447d80f` e na correção `6fb6c7c`: **23 idênticos / 9 divergentes**. A diferença de contagem é exclusivamente `backend/app/services/question_gateway/gateway_service.py`.
- Os 9 divergentes são: 8 caminhos de integração pedagógica/privacidade já presentes na base do candidato (`intelligence_engine.py`, `rag.py`, `study_sessions.py`, `catalog_pipeline.py`, `content_access.py`, `pedagogical_retrieval.py`, `rag_engine.py`, `study_guide_generator.py`) e `gateway_service.py` (QG-01). Os 23 restantes mantêm blob idêntico ao SEC.
- Nenhum dos 32 blobs do candidato é idêntico ao blob de produção `9c6657b`; portanto a equivalência funcional com produção permanece **BLOCKED/PARTIAL** e exige revisão e ensaio de restauração antes de qualquer troca.
- Os **18 commits produtivos exclusivos** de `e15954b..9c6657b` permanecem intactos na branch de produção; não foram mesclados nem reescritos. Ensaio não destrutivo `git merge-tree 6fb6c7c 9c6657b` indicou **4 conflitos**: `backend/app/api/v1/endpoints/contracts.py`, `backend/app/services/catalog_pipeline.py`, `frontend/src/app/(admin)/gestao/contratos/page.tsx` e `frontend/src/components/resumos/summary-studio-tools.tsx`. A integração desses commits exige branch própria e revisão do proprietário/Codex; não foi executada nesta correção.

| Finalidade | Estado nesta correção | Risco residual |
|---|---|---|
| Licença / QG-01 | **PASS** na regressão de cota, reuso autorizado e contabilização | Contrato de cache Pro de 30 dias e conferência de produção pendentes com proprietário |
| Titularidade e isolamento pedagógico | **PARTIAL** — suítes comerciais e RIP-001 passam | Revisão independente dos 8 caminhos divergentes e equivalência produtiva |
| CSRF / identidade / MFA | **PARTIAL** — reconciliação `b719d20` preservada e CI passa | Ratificação de controles em produção pelo Codex |
| Origem/licença de questões e documentos privados | **PARTIAL** — suíte de evidências/SSOT passa | Testes Qdrant/Firefox/Groq e validação de produção pendentes |
| Dados / migrações | **PARTIAL** — Alembic, paridade ORM e upgrade histórico passam | Ensaio de dump/restauração e comparação de vínculos/contagens pendentes |
| Credenciais | **BLOCKED** | Varredura de histórico/bundle e ambiente de produção não certificados nesta etapa |

## 6. Riscos residuais e itens contratuais

- Auditoria independente do Codex ainda não realizada sobre este novo SHA; status comercial continua **NO-GO** até auditoria GO e autorização do proprietário.
- Microetapas visuais/Qdrant/Groq/API das Questões Pro/simulado único de 30 questões e evidências de navegador não foram reexecutadas nesta correção; permanecem conforme a auditoria (E/F/H/I/J BLOCKED ou PARTIAL).
- NVIDIA Parse permanece oficialmente **DEFERRED**, sem chamadas ou reativação.
- Equivalência com produção e integração dos 18 commits produtivos estão pendentes; nenhum merge ou deploy foi feito.
- Não houve geração de despesas, alteração de produção, force push, remoção de testes ou uso de serviços/containers existentes do Codex.

## 7. Próxima ação exata

1. Submeter o tip da branch `fix/moy-rip-002-gh-opencode` (código `6fb6c7c` + documentação) a auditoria independente restrita do Codex, incluindo os logs locais e os dois workflows do mesmo SHA.
2. Em paralelo, o proprietário deve confirmar o contrato de cache Pro/30 dias e autorizar o ensaio isolado de integração dos 18 commits produtivos (resolver os 4 conflitos) e de restauração/equivalência de produção.
3. Manter **NO-GO comercial** e não fazer merge em `main`/produção até parecer independente GO e autorização expressa.
