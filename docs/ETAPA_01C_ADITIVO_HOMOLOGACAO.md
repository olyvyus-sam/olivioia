# Aditivo de homologação — Etapa 01-C

Este aditivo registra os testes locais concluídos; onde divergir do histórico em `ETAPA_01B_RELATORIO_HOMOLOGACAO.md`, este resultado é o mais recente. **Não concede homologação.** Checkout isolado `/workspace/olivioia/.etapa01b.ZgnUAuSL`, branch `fix/phase01a-ssot-hardening`, SHA base local `ffda0a65797cf68d8b218f3dfa6c39380e877c5c`. Alterações ainda não commitadas/enviadas. Checkout raiz e mudanças independentes não foram acessados nem modificados. Sem merge, deploy, produção ou avanço à Etapa 02.

## 1. Sete impeditivos

| # | Resultado | Limitação |
|---|---|---|
| 1. Ingestão multicargo | PDF sintético multipágina, posições A/B, conteúdo comum/específico, revisão, complemento e vínculo concorrente em `test_real_multipage_pdf_review_links_topics_to_each_position` e `test_concurrent_position_discipline_link_is_idempotent`. | Corpus sintético não cobre a diversidade dos editais reais. |
| 2. Recuperação por cargo/versão | APIs de cronograma e questões após alternar A/B; versões em `test_t13_different_document_versions_isolated`. | Não há cobertura visual da UI nem exaustão de todas as rotas. |
| 3. Origem/autorização | E2E prova complemento não verificado inerte e complemento verificado consolidado; pesquisa oficial sem allowlist manual prévia em `test_official_research_can_ingest_pertinent_source_without_manual_host_preapproval`. | Referência textual, descoberta/download remoto e geração não estão encadeados no mesmo E2E; casos ambíguos requerem revisão. |
| 4. Prontidão por tópicos | `test_validated_discipline_without_topics_and_critical_dependency_readiness`: disciplina sem tópicos mantém syllabus ausente; dependência crítica bloqueia cronograma. | UI não testada visualmente para todos os estados. |
| 5. Integridade PostgreSQL | Migration 014 e testes diretos para tópico fora do snapshot, cargo/versão divergentes, questão sem rastreabilidade e simulado incompatível. | Evidência em PostgreSQL sintético. |
| 6. Reuso de questões/artefatos | Testes bloqueiam questão sem snapshot, mistura com questão legada e tópico/contexto incompatível. | Sem matriz exaustiva de cada módulo e sem auditoria de dados reais. |
| 7. Ponta a ponta | E2E cobre upload, SSOT, validação, geração/recuperação de plano e questões, troca de cargo, complemento pendente/verificado e histórico de resposta. | E2E completo com programa externo permanece parcial. |

## 2. Vinte cenários de aceitação

| # | Cenário | Evidência e resultado |
|---:|---|---|
| 1 | Upload PDF cargo único | `test_t01_single_position_exam`, `test_real_pdf_upload_uses_canonical_pipeline_and_preserves_positions` — **passou**. |
| 2 | Upload PDF multicargo | `test_t02_t03_t04_multi_position_shared_and_exclusive_disciplines`, E2E — **passou**. |
| 3 | Disciplina comum/tópicos específicos | E2E A/B — **passou**. |
| 4 | Conteúdo em várias páginas | PDF multipágina no fluxo — **passou**. |
| 5 | Referência externa | Detecção, pertinência e ingestão de fonte oficial testadas separadamente — **parcial**, falta encadear no E2E. |
| 6 | Edital sem programa | Cargo preservado, geração bloqueada, sem falsa notificação de plano pronto — **passou**. |
| 7 | Complemento resolve pendência | PDF revisado atualiza SSOT/versão no E2E — **passou** via revisão administrativa. |
| 8 | Privado marcado oficial | `test_t11_private_material_never_promoted_to_official_ssot` — **passou**. |
| 9 | Complemento não verificado | Fingerprint/snapshot oficial e artefatos preservados no E2E — **passou**. |
| 10 | Troca de cargo/cronograma | APIs A→B não retornam plano A como plano ativo oficial de B — **passou**. |
| 11 | Troca de versão/material | Snapshot novo, material anterior preservado no histórico e novo cronograma — **passou** nos caminhos cobertos. |
| 12 | Disciplina sem tópicos | Readiness ausente e cronograma bloqueado — **passou**. |
| 13 | Dependência crítica | Cronograma bloqueado, regra específica de módulo respeitada — **passou**. |
| 14 | Associação incompatível no banco | Cargo, versão, evidência e pertencimento ao snapshot — **passou** nas combinações testadas. |
| 15 | Questão legada | Persistência bloqueia questão sem rastreabilidade/simulado misto — **passou** nos casos testados. |
| 16 | Recuperar material de outro cargo | APIs e trigger exercitados após troca — **passou** nos endpoints cobertos. |
| 17 | Vínculos concorrentes | Teste de associação e T15 — **passou** sem duplicidade/conflito. |
| 18 | Migration preserva dados | Usuário/role, matrícula, plano, questão, tentativa, `access_entitlements` desde 009 — **parcial**; assinatura comercial completa não existe nessa base histórica. |
| 19 | Falha e recuperação migration | T16 injeta falha, confirma rollback/retry/downgrade/reupgrade — **passou**. |
| 20 | Upload→geração→recuperação | E2E sintético incluindo complemento e histórico — **passou**; referência externa encadeada continua parcial. |

## 3. Correções e resultados

- **Notificação:** `catalog_pipeline.py:727,781` atualiza uma notificação persistente durante os estágios; só anuncia plano pronto se `_ensure_user_study_plan_from_exam` retornar um plano. Upload sem programa não produz notificação falsa.
- **Idempotência semântica:** `ssot_engine.py:488,844-986` calcula fingerprint determinístico do conteúdo oficial e reusa snapshot idêntico sob lock. Upload pendente é inerte; alteração oficial cria versão. T14, T15 e `test_snapshot_fingerprint_ignores_unverified_upload_and_tracks_official_content_change` passaram.
- **Pesquisa autônoma:** `document_research_agent.py:168` limita a host HTTPS oficial permitido, checa redirects/SSRF, tamanho e pertinência. Ambiguidade cai para revisão administrativa.
- **Snapshot/artefatos:** migration `014_ssot_snapshot_semantic_integrity.py` adiciona fingerprint, imutabilidade e validação do tópico/documento/evidência no snapshot exato. T16 inicia em 009, testa falha/retry/downgrade; 009/013 não foram alteradas.

### Comandos finais executados

| Comando | Resultado |
|---|---|
| `python -m pytest tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` | **55 passed, 0 failed, 0 skipped, 19 warnings, 15.21s**, PostgreSQL descartável e dados sintéticos. |
| `npm test` | **6 passed**, 1 arquivo. |
| `npx tsc --noEmit` | Exit 0. |
| `CI=1 npm run lint` | Exit 0, **13 warnings** visíveis (hooks e `<img>`). |
| `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build` | Exit 0, 80 páginas; aviso de dependências SWC ausentes do lockfile. |
| `git diff --check` | Passou. |
| CI GitHub no commit `9374295a76bf58d484f2b69dafae96df6f9c7d4b` | **Passou**: workflow [48608412708](https://github.com/olyvyus-sam/olivioia/actions/runs/48608412708), ambos jobs `success` (SSOT/PostgreSQL e frontend; Vitest, TypeScript, lint e build). O run `48608397315` também passou no evento `push`. |

Avisos de backend: 17 deprecações Pydantic e 2 warnings pytest-asyncio; não foram suprimidos. O bubblewrap não inicializa neste kernel. Após aprovação explícita, os comandos foram executados no checkout isolado com PostgreSQL temporário. Sandbox global não foi desativado; isso não constitui teste de isolamento de rede do misscat.

### Arquivos alterados

Código: `backend/app/services/catalog_pipeline.py`, `document_research_agent.py`, `ssot_engine.py`; testes: `backend/tests/test_ssot_phase01_integration.py`; migration nova `backend/alembic/versions/014_ssot_snapshot_semantic_integrity.py`; documentação: relatório 01-B, matriz NC original, este aditivo e checkpoint.

### Situação

As verificações locais e o CI no SHA registrado passaram, mas os cenários 5 e 18 estão parciais. A Etapa 01 permanece **não homologada** até revisão independente O.SAM; sem merge, deploy ou Etapa 02.

## Retificação final — missão de encerramento

Esta seção substitui os estados parciais acima apenas quanto às novas evidências. Checkout isolado `/workspace/olivioia/.etapa01b.ZgnUAuSL`, branch `fix/phase01a-ssot-hardening`, base local `048e311c36640aa59174f4c50472d9e925fc4be8`. O checkout raiz permaneceu intocado.

### Dois grupos impeditivos

| Grupo | Evidência executada | Resultado e limite |
|---|---|---|
| Pesquisa documental autônoma | `test_external_program_upload_research_ssot_and_generation_real_path`; `test_external_program_missing_or_not_pertinent_stays_pending_and_fails_closed` (404 e documento não pertinente); `test_external_research_resolution_is_limited_to_the_proven_position`; `test_scheduled_monitoring_cycle_ingests_as_system_and_refreshes_enrolled_student`; testes positivos/negativos de `_is_trusted_official_host`. | **Passou localmente.** Transporte HTTP, pesquisa remota, Gemini e Qdrant são fronteiras simuladas; parsing, detecção, ingestão canônica, SSOT, dependências, banco, rotas, geração/persistência/recuperação são reais. Fontes ambíguas dependem de revisão administrativa. |
| Migration e preservação comercial | `test_pre_etapa01_base_upgrade_preserves_commercial_and_academic_records`; `test_t16_migration_preserves_existing_student_and_exam_data`. | **Passou em PostgreSQL descartável.** Schema base anterior à Etapa 01 foi criado com migrations e `Base.metadata.create_all()` do código base; valores/IDs sintéticos comerciais e acadêmicos comparados até revisão 015. Falha injetada em 015 preserva versão/coluna e permite retry. |

### Matriz final dos 20 cenários

| # | Cenário | Evidência | Resultado |
|---:|---|---|---|
| 1 | Upload PDF cargo único | `test_t01_single_position_exam`, upload sintético canônico | Passou |
| 2 | Upload PDF multicargo | E2E de pesquisa externa | Passou |
| 3 | Disciplina comum e tópicos específicos | E2E A/B | Passou |
| 4 | Conteúdo em várias páginas | PDF sintético multipágina | Passou |
| 5 | Referência a programa externo | E2E upload→referência→busca/download→ingestão | Passou; fronteiras externas simuladas |
| 6 | Edital sem conteúdo interno | E2E negativo: 404/não pertinente | Passou; sem conteúdo fabricado |
| 7 | Complemento resolve dependência | Consolidação SSOT real por cargo | Passou para cargo comprovado |
| 8 | Documento privado marcado oficial | `test_t11_private_material_never_promoted_to_official_ssot` | Passou |
| 9 | Complemento não verificado não altera SSOT | Fingerprint/snapshot no E2E | Passou |
| 10 | Troca de cargo e cronograma ativo | Rotas reais A→B | Passou |
| 11 | Troca de versão e material | Testes de snapshot/histórico | Passou nos caminhos cobertos |
| 12 | Disciplina sem tópicos | `test_validated_discipline_without_topics_and_critical_dependency_readiness` | Passou; bloqueio fail-closed |
| 13 | Dependência crítica afeta readiness | Teste de readiness e E2E negativo | Passou |
| 14 | Associação incompatível no PostgreSQL | Triggers/FKs migration 014 | Passou nos casos cobertos |
| 15 | Questão legada sem rastreabilidade | Testes de artefato/questão contextual | Passou nos casos cobertos |
| 16 | Recuperar material de outro cargo | E2E alterna cargo e valida plano/questões | Passou |
| 17 | Vínculos concorrentes | `test_concurrent_position_discipline_link_is_idempotent`; T15 | Passou |
| 18 | Migration preserva dados comerciais e acadêmicos | Base pré-Etapa 01→015 e T16 desde 009 | Passou com amostra sintética; nenhuma tabela inventada |
| 19 | Falha e recuperação de migration | T16 injeta falha em 015 e repete upgrade | Passou |
| 20 | Upload até geração e recuperação | E2E com SSOT, plano, questão e histórico | Passou; provedores externos simulados |

Esses estados descrevem testes reproduzíveis; não significam que todas as fontes, editais, rotas ou interfaces foram exaustivamente homologadas.

### Evidência local consolidada

- `python -m pytest tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short`: **79 passed, 0 failed, 0 skipped, 19 warnings, 23.52s**. Avisos Pydantic e pytest-asyncio visíveis.
- `npm test`: **6 passed**; `npx tsc --noEmit`: exit 0; `CI=1 npm run lint`: exit 0, 13 warnings; `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build`: exit 0, 80 páginas. Avisos de lint/SWC mantidos.
- `git diff --check`: passou. Workflow [48629477747](https://github.com/olyvyus-sam/olivioia/actions/runs/48629477747), SHA `d613c2e9ca07944e994fb43cb99d5c2292b68974`: **success**, 2/2 jobs (SSOT/PostgreSQL e frontend). A próxima alteração documental requer confirmação do workflow no SHA resultante.
- Migration adicionada: `015_system_ingested_document_ownership.py`; nenhuma migration histórica foi alterada. O downgrade falha fechado caso existam documentos de sistema sem proprietário.

### Matriz final dos sete impeditivos

| # | Impeditivo | Estado local | Limitação |
|---:|---|---|---|
| 1 | Ingestão multicargo e pesquisa complementar | Coberto pelo E2E com ingestão canônica | PDFs sintéticos; fronteiras remotas simuladas |
| 2 | Recuperação por cargo/versão | APIs e alternância A/B testadas | Sem auditoria visual exaustiva da UI |
| 3 | Origem/autorização | Host HTTPS confiável, pertinência e evidência exigidos | Ambiguidades vão à revisão administrativa |
| 4 | Readiness | Disciplina sem tópicos e dependência incompleta bloqueiam | Módulos cobertos pelas regressões |
| 5 | Integridade relacional | PostgreSQL com migration 014 e cadeia posterior | Dialeto PostgreSQL |
| 6 | Reuso de questões/artefatos | Casos legados e escopo testados | Sem auditoria de dados reais |
| 7 | Homologação integrada | 79 testes backend + 6 Vitest; verificações frontend verdes; workflow 48629477747 2/2 success no SHA d613c2e | CI do commit documental subsequente pendente |

**Situação registrada antes da decisão independente:** os grupos impeditivos estavam testados localmente e aguardavam CI e auditoria O.SAM. A decisão posterior consta abaixo.

## Decisão formal de homologação

Em 2026-12-10, o auditor independente ChatGPT — O.SAM revisou o commit `f196460ce809d1675b130640affefd1bf5cdd2ff`, confirmou o CI [48630028768](https://github.com/olyvyus-sam/olivioia/actions/runs/48630028768) e **homologou a Etapa 01**. Os dois impeditivos finais foram considerados resolvidos no escopo dos testes e requisitos estabelecidos.

Ficam preservadas as evidências de **85 testes aprovados** (79 backend e 6 frontend), sem falhas ou testes ignorados nas suítes reportadas, e os resultados aprovados de TypeScript, lint, build e CI. Avisos e limitações de cobertura permanecem descritos acima.

A homologação vale para desenvolvimento e não autoriza merge, deploy ou implantação em produção. A Etapa 02 está liberada para desenvolvimento após o recebimento de seu prompt de implementação; até então, aguardar instruções.
