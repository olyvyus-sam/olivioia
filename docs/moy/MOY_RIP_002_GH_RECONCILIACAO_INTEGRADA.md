# MOY — Relatório de Reconciliação dos Históricos e Candidato Integrado

Data: 2027-01-02
Branch isolada: `fix/moy-rip-002-integrated-candidate`
Worktree: `/home/olyvyus/moy/staging/rip002gh-integrated-opencode`
Evidências privadas: `/home/olyvyus/moy/staging/rip002gh-opencode-evidence/`

## 1. Parecer executivo

**NO-GO comercial e operacional mantido.** Produção permaneceu intocada e somente leitura; NVIDIA Parse continua `DEFERRED`; nenhuma despesa foi gerada; nenhum banco, credencial ou dado produtivo foi alterado ou copiado para homologação. A reconciliação controlada dos 18 commits exclusivos da produção sobre o candidato aprovado RIP-002 G/H foi concluída em branch isolada, com resolução semântica dos quatro conflitos, regressão local completa em PostgreSQL 16/Redis descartáveis e ensaios de migração, dump, restauração e reversão. O candidato integrado permanece pendente de auditoria independente do Codex, confirmação contratual do cache Pro/30 dias e autorização expressa do proprietário.

## 2. Referências de histórico

| Papel | SHA completo |
|---|---|
| Base aprovada (merge-base) | `e15954bafbb8c468400d489b43b943be18af1391` |
| Código aprovado RIP-002 G/H (QG-01) | `6fb6c7c0a040d2f7d7f948bf0e3690546870a148` |
| Tip documental aprovado (branch preservada) | `713b8fbab7190b946f7ce90a61d0ca9103f88689` |
| Produção reconciliada (18 commits exclusivos) | `9c6657be9f988bc4f05ebd023ecae809b14bad0a` |
| Merge controlado na branch integrada | `513fe04d34d3b163ba6f64f8192aa89e9060cee2` |
| Correções de integração (testes/contrato/segurança) | `5f3f7b7a578b67b905f7650dff0f135d53413a49` |

A branch aprovada `fix/moy-rip-002-gh-opencode` (worktree `staging/rip002gh-opencode`) e suas evidências não foram alteradas. A branch `fix/moy-rip-002-integrated-candidate` foi publicada no remoto sem force push.

## 3. Matriz dos 18 commits exclusivos da produção

Alvos: `e15954b..9c6657b`. A coluna “Disposição” registra como cada alteração foi incorporada ao candidato integrado; “PRESENTE_INTEGRAL” indica que o patch reverso é aplicável ao HEAD integrado, e “MESCLADO/AJUSTADO” indica integração semântica com o código candidato (incluindo conflitos ou equivalência funcional já existente).

| # | Commit | Assunto | Disposição no candidato integrado |
|---|---|---|---|
| 1 | `75313f7` | fix(gestao-contratos): expose compatible metrics/kpis contract fields and add defensive frontend fallbacks | MESCLADO/AJUSTADO — conflito em `contracts.py` e `contratos/page.tsx`; mantido contrato seguro do candidato (dashboard, rascunhos, auditoria, status/badges) e adicionados `metrics`/`kpis`, `is_active`, aliases `resolved_*` e leituras tolerantes; fallbacks do frontend preservados; teste de dashboard ajustado ao contrato real sem enfraquecer asserções. |
| 2 | `4f1d533` | feat(gestao-contratos): expose content_template and add full-text reader modal for any contract version | MESCLADO/AJUSTADO — `content_template` exposto no endpoint e modal “Ler minuta” preservado na página admin junto aos recursos do candidato. |
| 3 | `53800d1` | chore(contracts): align MOY default contract seed foro to Comarca de Joao Pessoa/PB | PRESENTE_INTEGRAL — template `STANDARD_CONTRACT_MOY_V1_TEMPLATE` com foro da Comarca de João Pessoa/PB. |
| 4 | `c33006d` | chore(contracts): remove Gemini provider mention from contract template | PRESENTE_INTEGRAL — menção removida; digest do template atualizado em teste e documentação permanece pendente de revisão documental. |
| 5 | `32d7b86` | fix(security-csrf): attach X-CSRF-Token header from moy_csrf_token cookie on all FormData and raw POST uploads | EQUIVALENTE JÁ PRESENTE — correção reconciliada anteriormente no candidato via `b719d20`/SEC; helper CSRF e envio em FormData/raw POST confirmados em `frontend/src/lib/api.ts` e componentes. |
| 6 | `006d384` | feat(catalog): soft-hide removed exam cards from Concursos Disponiveis while preserving 100% of DB and embeddings | PRESENTE_INTEGRAL — soft-hide por `is_active=False` sem remoção de dados/embeddings. |
| 7 | `a93a319` | fix(catalog-wizard): support explicit exam_id lookup, map doc_subtype on complementary upload, display extraction summary and auto-close modal | MESCLADO/AJUSTADO — `exam_id` explícito e parâmetros documentais incorporados; anotação FastAPI corretamente tipada como `Annotated[Optional[uuid.UUID], Query(...)]`; frontend com `doc_subtype` e resumo/auto-close preservados. |
| 8 | `6582ce4` | fix(catalog-wizard): use exam_id query param in loadExamAndPositions instead of loadCatalog | PRESENTE_INTEGRAL — `loadExamAndPositions` consulta `/catalog/exams?exam_id=...`. |
| 9 | `870b84c` | fix(catalog-wizard): use exact complementary modal state setter on auto-close | PRESENTE_INTEGRAL. |
| 10 | `38f052e` | feat(wizard-ux): load positions by exam_id, allow extra PDF upload in Step 2, and replace user-visible Job labels with pedagogical Portuguese across frontend | MESCLADO/AJUSTADO — carga por `exam_id`, upload extra no Step 2 e linguagem pedagógica preservados sobre a UI do candidato. |
| 11 | `ab766b7` | fix(wizard-ux): wire Step 2 extra PDF upload button to exact recovery handler | PRESENTE_INTEGRAL. |
| 12 | `e35a91a` | fix(catalog-wizard): preserve verified positions across notice re-uploads and fix Step 2 extra document upload refresh | PRESENTE_INTEGRAL — fallback de posições por aviso e refresh do upload extra incorporados. |
| 13 | `4f45420` | feat(ai-ingestion): always run AI extraction (positions, disciplines, topics) on uploaded complementary PDFs | MESCLADO/AJUSTADO — fluxo de IA para PDF complementar integrado a `catalog_pipeline.py` mantendo o núcleo SSOT/proveniência do candidato. |
| 14 | `ec31087` | fix(context-ai-wizard): unify notice fallback in context/select, fix async lazy-load MissingGreenlet on AI topic insertion, and deduplicate area label in Step 4 | MESCLADO/AJUSTADO — conflito em `catalog_pipeline.py` resolvido preservando proveniência do candidato; `ordered_notices`/fallback incorporado em `context.py` e deduplicação de área no wizard. |
| 15 | `20fd92e` | fix(ui): remove technical processing jargon and update review CTA to Continuar minha preparacao | MESCLADO/AJUSTADO — linguagem pedagógica e CTA “Continuar minha preparação” preservados. |
| 16 | `752dcb8` | fix(pipeline,ui): do not fail main edital ingestion when optional position is in annex/portal | PRESENTE_INTEGRAL. |
| 17 | `b91cb42` | fix(ssot,ui): link AI-extracted complementary PDF syllabus to position SSOT and hide UUID in Step 6 | MESCLADO/AJUSTADO — vínculo de ementa extraída por IA ao cargo preservado, incluindo `_complete_positions`; removida atribuição indevida de `doc.official_notice_id` fora de `EDITAL_COMPLEMENTAR`, preservando a invariante de proveniência validada pelos testes. |
| 18 | `9c6657b` | fix(ssot): flush eligible document provenance before linking AI-extracted disciplines to position | PRESENTE_INTEGRAL — flush de proveniência elegível e `complete_syllabus_positions` incorporados. |

## 4. Solução dos quatro conflitos semânticos

1. `backend/app/api/v1/endpoints/contracts.py`: preservados escopo por `brand_slug`, endpoint de rascunho seguro (não publica diretamente, exige admin/auditoria, valida marcadores e publicação) e leitura tolerante de campos opcionais do candidato. Incorporados `metrics`/`kpis`, `content_template`, `is_active` e aliases de payload legado (`resolved_version`, `resolved_title`, `resolved_content`, `resolved_summary`). O teste `test_admin_contracts_dashboard.py` foi alinhado ao contrato real (incluindo `content_sha256`, terceiro mock de `audit_events` e asserções adicionais), sem remover ou enfraquecer verificações.
2. `backend/app/services/catalog_pipeline.py`: mantido o fluxo SSOT/proveniência do candidato e incorporadas as linhas produtivas de proveniência (`official_notice_id` apenas no caso permitido, `_complete_positions`, flush antes do vínculo de disciplinas extraídas por IA).
3. `frontend/src/components/resumos/summary-studio-tools.tsx`: mantido o import `useEntitlements` do candidato; resultado final equivalente ao HEAD aprovado.
4. `frontend/src/app/(admin)/gestao/contratos/page.tsx`: mesclados os recursos do candidato (edição/publicação/ativação/desativação, auditoria, status e badges) com os recursos produtivos (modal “Ler minuta”, fallback `metrics`/`kpis`, campos opcionais e payload compatível). Corrigida propriedade duplicada `version` no payload de criação/edição detectada por `tsc --noEmit`.

Correções adicionais de integração no commit `5f3f7b7`: anotação FastAPI de `exam_id` em `catalog.py`, limpeza da atribuição indevida de proveniência em `catalog_pipeline.py`, digest do template em `test_d21_legal_governance_cancellation.py` com asserções de conteúdo (Comarca de João Pessoa/PB e ausência de “Gemini”) e ajuste do teste de contratos.

## 5. Matriz dos 32 caminhos de segurança/controle

Comparação de blobs (`git rev-parse <rev>:<path>`) entre candidato integrado (`5f3f7b7`), baseline SEC (`e049dec`) e produção (`9c6657b`). Resultado: **32/32 presentes** no candidato; **22 idênticos ao SEC** e **10 divergentes do SEC** (todos presentes; nenhum idêntico à produção, cujos arquivos estão em estado anterior aos controles SEC).

| # | Caminho | Relação com SEC | Estado | HEAD (10) | SEC (10) | Produção (10) |
|---|---|---|---|---|---|---|
| 1 | `backend/app/api/v1/endpoints/audio_summary.py` | igual SEC | presente | `36aadf9a2f` | `36aadf9a2f` | `2778b3c838` |
| 2 | `backend/app/api/v1/endpoints/board_intelligence.py` | igual SEC | presente | `ec4da0369c` | `ec4da0369c` | `5ba7282c06` |
| 3 | `backend/app/api/v1/endpoints/catalog.py` | divergente SEC | presente | `11976f0814` | `107beeb38d` | `9b95aea2b5` |
| 4 | `backend/app/api/v1/endpoints/documents.py` | igual SEC | presente | `69129dc11e` | `69129dc11e` | `5ebf367eae` |
| 5 | `backend/app/api/v1/endpoints/error_notebook.py` | igual SEC | presente | `90d45ae953` | `90d45ae953` | `86832a733e` |
| 6 | `backend/app/api/v1/endpoints/flashcards.py` | igual SEC | presente | `20897e7848` | `20897e7848` | `4f3cb09843` |
| 7 | `backend/app/api/v1/endpoints/intelligence_engine.py` | divergente SEC | presente | `0ee3b9b76a` | `0d18f18a06` | `985de79b76` |
| 8 | `backend/app/api/v1/endpoints/lei_seca.py` | igual SEC | presente | `88e92e10c4` | `88e92e10c4` | `21233b20f3` |
| 9 | `backend/app/api/v1/endpoints/question_gateway.py` | igual SEC | presente | `d1f2598aa5` | `d1f2598aa5` | `bc6b1c81e1` |
| 10 | `backend/app/api/v1/endpoints/questions.py` | igual SEC | presente | `1a60a9d8c3` | `1a60a9d8c3` | `585daa620a` |
| 11 | `backend/app/api/v1/endpoints/rag.py` | divergente SEC | presente | `bec1bebba0` | `4e875238ac` | `551902cac5` |
| 12 | `backend/app/api/v1/endpoints/simulated_exams.py` | igual SEC | presente | `64d5970eae` | `64d5970eae` | `097d2a8d71` |
| 13 | `backend/app/api/v1/endpoints/study_sessions.py` | divergente SEC | presente | `3702b6e7ee` | `1584a9bc19` | `377829a298` |
| 14 | `backend/app/services/agent_orchestrator.py` | igual SEC | presente | `94604c0791` | `94604c0791` | `d436d365fb` |
| 15 | `backend/app/services/autonomous_hack_pipeline.py` | igual SEC | presente | `3125e08ed6` | `3125e08ed6` | `eb2286e4d8` |
| 16 | `backend/app/services/banca_dna_engine.py` | igual SEC | presente | `56a6ca2fe1` | `56a6ca2fe1` | `932b59a994` |
| 17 | `backend/app/services/board_statistical_engine.py` | igual SEC | presente | `536693f677` | `536693f677` | `2909c4f70c` |
| 18 | `backend/app/services/catalog_pipeline.py` | divergente SEC | presente | `5aba8868aa` | `795cf9046a` | `e83e06b21e` |
| 19 | `backend/app/services/content_access.py` | divergente SEC | presente | `4eefc66e0f` | `61a4af40cf` | `absent` |
| 20 | `backend/app/services/contest_dna_service.py` | igual SEC | presente | `e50ece9047` | `e50ece9047` | `161e85a5cb` |
| 21 | `backend/app/services/document_provenance.py` | igual SEC | presente | `b5657b7a2c` | `b5657b7a2c` | `9d9ada60e1` |
| 22 | `backend/app/services/moy_intelligence_engine.py` | igual SEC | presente | `1f42083b17` | `1f42083b17` | `204bee7416` |
| 23 | `backend/app/services/pedagogical_retrieval.py` | divergente SEC | presente | `143fb247ef` | `6bc4994c2f` | `absent` |
| 24 | `backend/app/services/qdrant_client.py` | igual SEC | presente | `bf2b67a3ad` | `bf2b67a3ad` | `8a65c4fd23` |
| 25 | `backend/app/services/question_dedup.py` | igual SEC | presente | `27db9d8483` | `27db9d8483` | `7368a5d371` |
| 26 | `backend/app/services/question_gateway/gateway_service.py` | divergente SEC | presente | `0558193f67` | `74513e84f7` | `5a252043c5` |
| 27 | `backend/app/services/question_gateway/selection_engine.py` | igual SEC | presente | `2656e82ee3` | `2656e82ee3` | `d128143f6b` |
| 28 | `backend/app/services/question_generator.py` | igual SEC | presente | `325c945172` | `325c945172` | `83b601ae8d` |
| 29 | `backend/app/services/rag_engine.py` | divergente SEC | presente | `46ff3315a1` | `87729b3452` | `ceaee48b06` |
| 30 | `backend/app/services/student_strategy_engine.py` | igual SEC | presente | `db9a3d076c` | `db9a3d076c` | `84000af7af` |
| 31 | `backend/app/services/study_guide_generator.py` | divergente SEC | presente | `4eb28ef036` | `8cfed8d799` | `465e8cb009` |
| 32 | `backend/app/services/summary_generator.py` | igual SEC | presente | `9dfc8bde1d` | `9dfc8bde1d` | `c160cc0725` |

Justificativa das 10 divergências em relação ao SEC, todas sem redução de controles:

- `catalog.py`: lookup explícito por `exam_id` (compatibilidade do wizard) e fallback de posições em avisos, mantendo escopo e autenticação; anotação FastAPI corrigida.
- `intelligence_engine.py`, `rag.py`, `rag_engine.py`, `study_sessions.py`, `study_guide_generator.py`: integração RIP-001/002-D de evidência pedagógica permitida pelo SEC (`pedagogical_retrieval` e `collect_study_evidence`), mantendo isolamento por usuário/escopo.
- `content_access.py`, `pedagogical_retrieval.py`: `auto_compute=False` impede criação/ampliação implícita de snapshot de matrícula fora de admissão autorizada; controles de titularidade preservados.
- `catalog_pipeline.py`: fluxo SSOT/proveniência do candidato + correções produtivas de ementa complementar; nenhum dado oficial é inventado sem aviso/cargo.
- `question_gateway/gateway_service.py`: QG-01 — admissão comercial antes do reuso do cache sequencial efêmero, com `reserve_burst=False` no acerto, contabilização de cache hit e teste de expiração/cota/concorrência/isolamento.

## 6. Microetapa D — regressão local completa (SHA `5f3f7b7`)

Ambiente: PostgreSQL 16 descartável (`olivio_ci`/`moy_commercial_test` em `127.0.0.1:55432`/alias `moy-test`) e Redis descartável (`127.0.0.1:56379`), runner `moy-opencode-int-runner`, sem produção. Migrações aplicadas a partir de base limpa; `alembic current` em `027_contract_schema (head)`.

| Verificação | Resultado | Evidência privada |
|---|---|---|
| `python -m compileall -q app tests` | PASS | `reg_compile.log` |
| `python ../tests/test_isolation.py` | PASS | `reg_isolation.log` |
| Alembic upgrade head + current | PASS (`027_contract_schema`) | `reg_migrate.log` |
| Paridade ORM x migrações (`scripts/qa/ripc_parity.py`) | PASS — `PASS effective ORM parity; SQL extensions retained` | `reg_parity.log` |
| Suíte principal (mesmos critérios do job backend-checks) | **371 passed**, 0 failed | `reg_main.log` |
| Suíte SSOT (`test_ssot_phase01_integration.py`) | **56 passed**, 0 failed | `reg_ssot.log` |
| Suíte comercial/plataforma (`board_intelligence`, `p0_and_essays`, `commercial_access`, `plan_entitlements`, `etapa02`) com API local e `MOY_LEGAL_APPROVALS` | **55 passed**, 0 failed | `reg_commercial.log` |
| Frontend `npm ci` | PASS | `front_npm_ci.log` |
| Frontend `npx tsc --noEmit` | PASS (exit 0) | `front_tsc.log` |
| Frontend `npm run lint` | PASS (exit 0; somente warnings preexistentes) | `front_lint.log` |
| Frontend `npm test` (Vitest) | PASS — 10 arquivos / **59 testes** | `front_vitest.log` |
| Frontend `npm run build` | PASS (exit 0) | `front_build.log` |

Total backend no SHA final: **482 passed, 0 failed, 0 skipped** (371 + 56 + 55), somados aos 59 testes Vitest. Os cinco testes antes falhos por ambiente foram cobertos pelas suítes acima e passaram (frontend/localStorage, Banca/Board, catálogo em PostgreSQL descartável e paridade de posições/origem), sem skip ou enfraquecimento de asserções.

## 7. Microetapa E — ensaio de implantação e rollback (ambiente isolado)

| Ensaio | Resultado | Evidência |
|---|---|---|
| Migração desde revisão de produção (`021_b5_contracts_parity`) até head (`027_contract_schema`) com dados sintéticos de usuário, MFA, sessão admin, edital/documento e simulado | PASS — `027_contract_schema (head)`; usuário/MFA/sessão/documento/simulado preservados (`mode=standard`); 7 tabelas de contratos criadas vazias (sem seed legal/pagamento). | `rehearsal_upgrade_021_to_027.log` |
| Reversão Alembic de `027` até `021` sobre a mesma base sintética | PASS (exit 0), sem perda dos dados semeados. | `rehearsal_downgrade_027_to_021.log` |
| Dump lógico (`pg_dump -Fc`) da base descartável com dados de teste e restauração em base separada `olivio_restore_test` | PASS — **117 tabelas com contagens idênticas**; revisão `027_contract_schema`. | `rehearsal_counts.log`, `rehearsal_counts.diff`, `rehearsal_restore_alembic.log`, `rehearsal_dump.sha256` |
| Rastreabilidade de imagens de produção (somente leitura) | Registrado `moy-prod-backend:9c6657b` → `sha256:44f492a5a969dd3adddc02d6294d277e93f99ef21a21067a187e2265a2ec2add`; `moy-prod-frontend:9c6657b` → `d2be37c6ef2b`. Nenhuma imagem foi reconstruída, reetiquetada ou implantada. | `image.txt` (revisão), inspeção local |
| Compatibilidade frontend/backend | `tsc`, lint, Vitest e build do frontend integrado PASS; contratos de API cobertos por testes backend (`test_admin_contracts_dashboard.py`, `test_plan_entitlements.py`, `test_commercial_access.py`) | logs desta seção e seção 6 |

Plano de implantação (somente após auditoria Codex e autorização do proprietário; **não executado**):
1. Congelar SHAs, gerar imagens backend/frontend a partir do commit aprovado, registrar digests e configurar variáveis por nome (sem segredos em texto claro).
2. Em janela autorizada, pausar tráfego/novas contratações, executar backup lógico verificado (`pg_dump -Fc` + SHA-256) e conferir restauração em base separada antes da troca.
3. Aplicar `alembic upgrade head` (`021`→`027`) com monitoramento de locks/timeout; confirmar contagens, vínculos, assinaturas, MFA e paridade ORM.
4. Subir backend/frontend candidatos em paralelo interno, validar `/health`, autenticação, contratos, QG-01 e fluxos críticos com dados sintéticos; só então trocar tráfego autorizado.
5. Interromper diante de divergência de dados, segurança ou saturação.

Plano de rollback: interromper novas contratações; manter recepção de eventos; restaurar o dump conferido em base separada e validar contagens/vínculos; reverter imagens para os digests previamente fixados (`moy-prod-backend:9c6657b` / frontend correspondente) ou aplicar `alembic downgrade 021_b5_contracts_parity` conforme ensaio; reconciliar pagamentos e aceites preservando registros. Nada disso foi aplicado em produção.

## 8. Microetapa F — Questões Pro, QG-01 e cache persistente (inspeção somente leitura)

- **QG-01 confirmado**: `gateway_service.py` mantém janela efêmera em memória por processo com `SEQUENTIAL_DEDUP_TTL_SECONDS = 60.0` e `SEQUENTIAL_DEDUP_MAX_ENTRIES = 128`; o reuso sequencial só ocorre após `check_and_reserve_capacity(..., reserve_burst=False)` (revalida admissão comercial, assinatura/plano e cotas). Não há chamada externa no acerto; `requests_charged=0`, `questions_charged=0`, `cache_hit=True`, `cache_hit_delta=1`, auditoria registrada; falha de admissão não consome burst e não vaza cache; instâncias/processos distintos não compartilham a janela; expiração em 60 s retorna ao provedor. Cobertura em `test_question_gateway.py`, `test_commercial_access.py`, `test_plan_entitlements.py` e `test_moy_rip_001.py` (todos PASS).
- **Plano Pro ativo preservado**: limites oficiais (`20.000` questões Pro) e consumo continuam governados por `check_and_reserve_capacity`/`record_provider_consumption`; nenhuma política persistente nova foi habilitada e nenhuma chamada real ao provedor foi feita nesta reconciliação.
- **Mecanismo persistente Pro/30 dias apenas inspecionado**: `question_provider_configs.cache_ttl_days` é limitado por `min(30, max(1, settings.API_DAS_QUESTOES_CACHE_TTL_DAYS))`; `license_guard.compute_licensed_expiry`/`ensure_licensed_content` aplicam `expires_at <= fetched_at + 30 dias` e bloqueiam conteúdo expirado; `external_question_cache` é técnico e não amplia retenção. A configuração contratual do armazenamento persistente Pro/30 dias permanece **pendente de confirmação do proprietário**; nenhuma retenção foi ampliada.

## 9. Publicação e CI

Push realizado em `origin/fix/moy-rip-002-integrated-candidate` sem force. No host de execução não há `gh`/token de API do GitHub para consultar os runs após o push; a validação dos workflows deve ser conferida no SHA final da branch em:

- `https://github.com/olyvyus-sam/olivioia/actions/workflows/ci.yml` (Platform)
- `https://github.com/olyvyus-sam/olivioia/actions/workflows/ssot-homologation.yml` (SSOT)

Os workflows disparam em push para `fix/**` e executam exatamente as etapas reproduzidas localmente (backend: compileall, isolamento, migrações, paridade, suíte principal, SSOT e comercial; frontend: `npm ci`, `tsc`, lint, Vitest e build). O relatório registra o resultado local do SHA; a confirmação dos dois runs no mesmo SHA final permanece pendência operacional de verificação.

## 10. Pendências, riscos e próximos passos

1. **Auditoria independente do Codex** do candidato integrado (obrigatória antes de qualquer GO).
2. **Autorização expressa do proprietário** — status comercial e operacional permanece **NO-GO**.
3. **Confirmação contratual** do cache persistente Pro/30 dias e da política de reuso QG-01 (janela efêmera 60 s/128 por processo, sem alterar retenção).
4. **Verificação dos workflows Platform e SSOT** no SHA final no GitHub (sem credenciais de API neste host).
5. **Homologação funcional ao Antigravity** em cópia isolada (seção 11), sem dados/credenciais produtivos e sem custo novo.
6. **Pendências funcionais/operacionais da auditoria anterior** permanecem: Qdrant/indexação e recuperação por cargo/revogação, Gemini/Groq/Qwen/Nemotron com fallback ratificado, Firefox/Playwright em rede isolada, jornada visual completa do simulado (cálculo com respostas conhecidas, tentativa única, histórico e segregação), imagens compatíveis e reconciliação de release por digest no momento da implantação autorizada.
7. **NVIDIA Parse**: continua `DEFERRED` por decisão do proprietário; não reativar sem êxito real sem custo e reavaliação após 30 dias de operação comercial efetiva.

## 11. Instruções de homologação funcional ao Antigravity

Objetivo: reproduzir o candidato integrado em ambiente descartável/isolado, sem tocar produção (`moy.ia.br`, containers/volumes produtivos, DNS, Cloudflare, pagamentos, MFA ou credenciais reais) e sem chamadas externas custeadas.

1. **Preparação**: checkout do SHA aprovado da branch `fix/moy-rip-002-integrated-candidate`; criar worktree/stack isolada com PostgreSQL 16 e Redis descartáveis (prefixos próprios, sem portas públicas), aplicar `alembic upgrade head` e registrar `alembic current`, hashes dos arquivos e digests das imagens usadas. Configurar `ENVIRONMENT=test`, `PAYMENTS_ENABLED=false`, `CHECKOUT_ENABLED=false`, `ALLOWED_ORIGINS` restrito ao loopback/rede interna.
2. **Migramção/rollback**: repetir o ensaio `021_b5_contracts_parity` → `027_contract_schema` com dados sintéticos de usuário, MFA, sessão admin, edital/documento e simulado; validar preservação de vínculos/contagens; testar dump/restauração em base separada e reversão para `021` antes de qualquer fluxo de UI.
3. **Backend**: executar `python -m compileall -q app tests`, `tests/test_isolation.py`, `scripts/qa/ripc_parity.py`, suíte principal, `test_ssot_phase01_integration.py` e suíte comercial (`board_intelligence`, `p0_and_essays`, `commercial_access`, `plan_entitlements`, `etapa02`) com API local e `MOY_LEGAL_APPROVALS` de fixtures; anexar logs e contagem final.
4. **Frontend**: `npm ci --no-audit --no-fund`, `npx tsc --noEmit`, `npm run lint`, `npm test -- --reporter=dot`, `npm run build`; conferir 59 testes Vitest e ausência de erros de tipo/build.
5. **Fluxos funcionais prioritários** (dados 100% sintéticos, provedores externos desabilitados/sem custo): login admin/MFA quando aplicável; dashboard de contratos (métricas/kpis, criação de rascunho sem publicação direta, leitura integral “Ler minuta”, auditoria, ativação/desativação); wizard de edital (upload principal e PDF complementar, `exam_id`, seleção de cargo/posições, CTA “Continuar minha preparação”, ausência de jargão técnico, bloqueio de UUID em Step 6); catálogo (soft-hide ao remover card sem apagar dados/embeddings); usuário comum sem privilégio admin em rotas administrativas e sem vazamento entre contas; CSRF em FormData/raw POST (403 sem token, 200 com token); QG-01 (reuso sequencial só após admissão, 60 s/128, sem chamada externa, contabilização única, expiração volta ao provedor, isolamento entre instâncias); assinatura/entitlements e isolamento multiusuário.
6. **Registro**: salvar logs, contagens, capturas e SHAs em pasta privada com `SHA256SUMS`; reportar qualquer divergência de dados, segurança ou saturação e interromper. Não emitir GO comercial: encaminhar evidências ao Codex e aguardar autorização do proprietário.
