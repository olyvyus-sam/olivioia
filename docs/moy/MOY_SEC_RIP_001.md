# MOY-SEC-RIP-001 — Isolamento pedagógico e segurança do acervo

Data: 2026-12-31
Branch: `fix/moy-sec-rip-001-isolamento-pedagogico`
Base: `c1494e013c83af3008c52488a3cbce015f245ddd`
Worktree: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/work` (misscat)
Escopo: correções locais de segurança, testes em PostgreSQL descartável e documentação. Sem push, merge, deploy ou alteração de produção.

## 1. Resultado executivo

A operação fechou as pendências técnicas dos itens 02, 03, 05, 06, 08, 09 e 11 no código local, adicionou regressões dedicadas e corrigiu as duas falhas abertas da execução anterior (corrida da notificação do catálogo e fixture de titularidade em entitlements). A validação final local passou em backend, frontend e TypeScript. A aprovação final permanece condicionada à auditoria independente do Codex; este relatório não declara homologação independente.

## 2. Commits locais

Sobre a base `c1494e0`:

- `ecf027d0b2d87c51a6091471a2e37ed89ed8c0d4` — scope question reads and generation to authorized owners and live sources
- `d9e016f0539d7d9dc652ca050d655af8c6a1e39f` — revalidate practice context, private retrieval and gateway grants
- `909fc1543391e13a9db243dddf06ad75959ea83f` — bind historical practice, jobs, exports and study artifacts to authorized context
- `ae1921ea1d0f4602da2896ca50f204e72f42078a` — scope authorial plans to enrolled topics with approved questions
- `9166bd251f0f7000db315871807d4b8df3092a8c` — make catalog completion notification atomic and scope entitlement fixture to owner
- `74918b723d46886cbe649f0f7424e54980e5acf8` — separate authorial evidence and cover quota and incomplete attempts
- `c268807ca5011a8eb18da9a1e0af59f34e05c258` — keep final completion notification intact
- `c51a603c29e212ef7a3982778dc2689368dc06be` — centralize board counts and discipline metadata on public policy

O commit de documentação é o HEAD da branch após estes oito commits. O SHA final da branch deve ser confirmado com `git rev-parse HEAD` antes de qualquer promoção.

## 3. Correções por bloco

### Preservação (Microetapa A)
Bundle verificável dos quatro commits recuperados criado fora do repositório em `sec-rip-001-ae1921e.bundle`, SHA-256 `11fb282648eb62d74bfb432c1a8deff7083bce66cae9ec14c97c3f92361a1ba4`, com verificação e restauração em clone temporário.

### Regressões da suíte anterior (Microetapa B)
- `catalog_pipeline.py`: a notificação final passou a ser definida antes de `_record_stage(COMPLETED)`; o estágio não sobrescreve mais título/mensagem finais já gravados, eliminando a janela observável de notificação intermediária.
- `test_plan_entitlements.py`: a questão sintética usada pela fixture passou a ter titularidade explícita (`owner_user_id` + `source_layer=ai_generated`) por usuário, preservando a política de questão pública em vez de afrouxá-la.

### Pendências de segurança (Microetapa C)
- **Item 02 — centralização:** `contest_dna_service.py` deixou de usar SQL bruto para o Raio-X e passou a consumir `content_access.reusable_question(None)`; `student_strategy_engine.py` e os contadores/disciplinas de `board_intelligence.py` também passaram a usar a política central. Predicados novos `authorial_question` e `simulation_question` mantêm a decisão no backend.
- **Item 03 — titularidade:** `reusable_question` mantém o fallback legado `generated_by_user_id` somente quando não há conflito com `owner_user_id`; confrontos de titularidade são rejeitados. Não houve backfill de dados históricos.
- **Item 05 — tentativas incompletas:** o envio de simulado valida que todas as questões originalmente vinculadas são legíveis/validáveis antes de criar `SimulatedExamAttempt` ou `QuestionAttempt`; qualquer ausência retorna 409 sem persistir tentativa parcial. Regressão adicionada em `test_incomplete_intelligence_simulation_submit_is_atomic`.
- **Item 06 — cota BancaDNA:** a contagem permanece restrita a questões de IA com `generated_by_user_id` (fluxos BancaDNA/Raio-X/geração IA com reserva) mais `GeneratedBancaQuestion`; conversões de flashcard usam `owner_user_id`/`private_origin` e não consomem a cota. Regressão adicionada cobrindo legado, conflito de titularidade, derivado de flashcard, questão de outro usuário e geração direta.
- **Item 08 — leitura sem mutação:** o caminho de consulta do acervo autoral usa apenas leitura (`authorial_snapshot`); os consumidores de simulado e prática foram ajustados para aceitar questões autorais somente no escopo autorizado (snapshot do simulado ou `practice_scope` histórico), sem revalidar ou consolidar SSOT em GET. Auditoria estática dos handlers GET não encontrou mutação de estado de concurso; os `commit` encontrados em GET pertencem a configuração administrativa de segurança e sincronização de pagamento PIX, fora do estado documental do concurso.
- **Item 09 — autoral x oficial:** `reusable_question` exclui explicitamente `question_origin=inedita_autoral`, `is_official_exam_question=false` e `source_authority=material_autoral_secundario_verificado`; `authorial_question` é o único predicado para o acervo autoral e exige vínculo de escopo/snapshot; `shared_document` e `document_provenance` continuam rejeitando material autoral como evidência oficial. Simulados próprios, listagem/responder do Intelligence, caderno de erros, métricas e sessões de estudo foram ajustados para recompor o acesso autoral apenas dentro desse vínculo, evitando a regressão funcional observada no E2E.
- **Item 11 — vínculos não verificados:** teste dedicado em PostgreSQL confirma que tópico e vínculo cargo-disciplina permanecem `LEGACY_UNVERIFIED` com evidência autoral, que tentativas de promovê-los a `VALIDATED` são bloqueadas pelos triggers do banco e que o documento autoral não entra no catálogo compartilhado.

## 4. Validação executada (real)

Harness oficial: `bash scripts/qa/rip002c.sh suite` em PostgreSQL 16 descartável, imagem local de QA, sem rede externa.

- Execução oficial 1 em `c268807`: core `364 passed`, ssot `56 passed`, commercial `53 passed` — total 473 coletados/executados/aprovados, 0 falhas, 0 ignorados.
- Execução oficial 2 em `c268807`: mesmos totais (473/473/0/0).
- Execução direcionada após `c51a603`: `test_board_intelligence.py` `9 passed`.
- Suítes direcionadas adicionais: `test_moy_rip_001.py` + `test_moy_intelligence_engine.py` `34 passed`; `test_plan_entitlements.py` + `test_commercial_access.py` `37 passed`; regressões novas `3 passed`; correção de notificação `test_ssot_phase01_integration` (2 casos) + `test_catalog_original_25_scenarios_run_on_disposable_postgres` `3 passed`.
- Frontend: Vitest `10 files / 59 tests passed`; `tsc --noEmit` exit 0.

### Reconciliação de contagem (467 x 470 x 473)
- `467` era a contagem histórica de referência registrada no handoff anterior, anterior às adições de regressão desta operação.
- `470` era a contagem real do HEAD recuperado `ae1921e`: core 361 (360 passaram + 1 falhou) + ssot 56 + commercial 53.
- `473` é a contagem do candidato atual: os mesmos 470 casos mais 3 regressões novas adicionadas em `test_moy_rip_001.py` no commit `74918b7`; todos os 473 foram coletados, executados e aprovados nas duas execuções completas.

## 5. Riscos residuais e limites

- Não há migração/backfill de dados legados; registros antigos com `generated_by_user_id` continuam dependendo do fallback compatível e de revisão de titularidade.
- Métricas administrativas globais e contadores públicos de catálogo ainda podem contabilizar linhas privadas em totais agregados, sem exposição de enunciado; não foram alterados para evitar mudança de contrato de métricas fora do escopo.
- A auditoria estática de leitura é complementar aos testes; não substitui revisão independente de todos os endpoints.
- Nenhum push, merge, deploy ou contato com produção foi realizado.
- A aprovação independente e o parecer final GO/NO-GO são de responsabilidade do Codex em etapa posterior.

## 6. Evidências e documentos

- Bundle inicial: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/sec-rip-001-ae1921e.bundle` (SHA-256 `11fb2826...`).
- Bundle final: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/sec-rip-001-final.bundle` (ver `*_EVIDENCIAS.md` para SHA-256 e verificação).
- Logs de suíte: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/rip002c-suite-kBwAr9AB` e `rip002c-suite-z3OaBoHD`.
- Frontend: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/frontend-qa-WaXHZMOT` (`vitest.log`, `tsc.log`).
- Matriz: `docs/moy/MOY_SEC_RIP_001_MATRIZ_SEGURANCA.md`.
