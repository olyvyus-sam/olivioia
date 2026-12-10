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
