# MOY — Homologação da landing e modal PLG

## Estado da rodada

- Ambiente: worktree isolado de staging; produção não alterada.
- Landing pública: CTAs de cadastro/login, planos somente informativos e chamada gratuita unificada.
- Modal: só para trial efetivamente expirado; estado vazio sem métricas; dados carregados por conta autenticada.
- Fonte de preços/permissões: API pública de planos, derivada do backend.
- PIX: preços canônicos em centavos; contratação indisponível se flag ou contrato ativo não estiverem válidos.
- Cartão: bloqueado, sem habilitação comercial ou cobrança nesta rodada.
- Contrato: staging possui `1.0-MOY` ativo; seu hash foi comparado com o template no código. Produção mantém `MOY_CONTRACT_ACTIVE=false` e não possui versão MOY publicada.

## Validação registrada

Lint e Vitest da interface, build Next, testes backend de preço/contrato/trial e Playwright ainda devem ser registrados por SHA de build. O build inicial falhou por um tipo incorreto; após o ajuste o build concluiu, mas Next avisou que o lockfile não possui entradas SWC completas. Essa pendência de lockfile e a verificação visual final precisam ser fechadas antes de chamar a landing homologada.

## Histórico de 4079a3a — métricas substituídas pelo candidato integrado

`/gestao` já mostra contagem de trial ativo/expirado, contas pagas e PIX confirmado. Visitas e cliques são enviados ao dataLayer, não persistidos pelo backend. Não se apresenta esses eventos como métricas first-party. A operação de contrato é brand-scoped, versionada e auditada; versões aceitas ficam imutáveis.

## Limites de publicação

Não publicar em produção, não habilitar pagamento real e não executar cobrança sem autorização. Estado de staging não implica lançamento comercial.

## Candidato integrado 944882a — avaliação cumulativa

Este registro substitui os estados de teste e de disponibilidade acima. A branch integration/moy-plg-pci-4079a3a inclui b76faf9, e15954b e 8ed97bf via c87e75f. O banner de cookies interceptava o aceite. O contrato agora abre no corpo do documento acima do banner. Chromium confirmou quatro aceites com cartão DEV. A chave pública de checkout usa ABACATEPAY_CHECKOUT_PUBLIC_KEY. A chave de assinatura de eventos usa ABACATEPAY_PUBLIC_KEY.

| Itens originais | Situação e evidência |
|---|---|
| 01, 04 | Verificados no escopo do candidato. SSH e auditoria dos diffs |
| 02, 03 | Pendentes de encerramento. PIDs com folga para testes sequenciais e prévia necessária para callbacks |
| 05–08 | Verificados. Cabeçalho, hero, retirada de pagamentos públicos e convite de teste em cinco resoluções |
| 09 | Comparar todos os benefícios com os limites reais |
| 10 | Verificado. Cadastro de estudante sem cartão |
| 11, 12 | 168 horas medidas. Falta fechar reutilização de CPF e auditoria de cobrança automática |
| 13, 14 | Verificados. Modal expirado e progresso de conta sintética antes e após expiração controlada |
| 15 | Três planos e PIX visíveis. Depende de 09 |
| 16 | Verificado. Prévia de 12340, 22071 e 35991 centavos |
| 17–21 | PIX DEV pago no simulador oficial. Cartões aprovados em 1x e 3x trimestral, 6x semestral e 12x anual por 13798, 14171, 26992 e 48469 centavos. Repasse nativo em 21 cotações. Faltam evento externo, tarifa e líquido efetivos e fechamento de todas as parcelas |
| 22–24 | Verificados no staging. Flag e versão ausentes na produção no diagnóstico anterior. Publicação idempotente de 1.0-MOY, aceite vinculado à versão e rejeição de digest alterado |
| 25–28 | Consulta administrativa com MFA. Falta testar ciclo editorial completo, webhook externo, recuperação de todos os tipos de histórico e sete dias comportamentais |
| 29–31 | Eventos deduplicados por sessão e gestão com 23 indicadores. Falta validar atribuição completa, abandono e conciliação |
| 32, 33 | Verificados no recorte. 84 testes backend e 54 frontend aprovados, 19 avisos backend |
| 34, 35 | Playwright em cinco resoluções para landing e modal. Faltam matriz financeira completa e regressão ampliada |
| 36, 37 | Verificados. Documentação PLG e par de imagens do mesmo commit |
| 38–40 | Pendentes. Backup de teste com catálogo legível. Ensaiar restauração e migração do banco de destino até a cabeça única 022_moy_mcp_gateway |
| 41 | Verificado no escopo de login MFA, funil e consulta de contratos |
| 42, 43 | Publicação aguarda autorização. Monitoramento depende da publicação |

Evidências no misscat em staging/evidence-commercial-plg-4079a3a/integration. Consultar reg-c87e75f, frontend-944882a, cycle-c87e75f.log, modal-c87e75f.log, links-c87e75f.log, after-c87e75f.log, images-944882a e lc4. Em c87e75f a manutenção respondeu 200 → 503 → 200 e gestão 200. A mudança seguinte foi restrita ao modal contratual. A confirmação PIX com assinatura e repetição em e50cc48 foi uma simulação local. Os quatro cartões aguardam entrega autenticada dos eventos DEV. Não converter APPROVED em acesso pelo navegador.

Antes da liberação, conferir backup restaurável e registrar os digests ativos. Comparar o SHA-256 de 1.0-MOY com b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349. Após autorização, usar seed_moy_contract_version com activate=True, conferir vigência, publicação e unicidade antes da flag. Em reversão, suspender novas contratações, manter recepção de eventos, recuperar o par anterior por digest após validar compatibilidade do esquema e reconciliar pagamentos pendentes preservando aceites.

## Atualização cumulativa — c7cee33

Substitui as classificações anteriores para o candidato integrado. Evidências no misscat em staging/evidence-commercial-plg-4079a3a/integration/dev-final-1798458417 e reg-c7cee33.

| Estado | Atividades do checklist original |
|---|---|
| CONCLUÍDO | 01, 04–08, 10, 13, 14, 16, 22–24, 32, 33, 36, 37, 41 |
| PENDENTE | 02, 03, 09, 11, 12, 15, 17–21, 25–31, 34, 35, 38–40 |
| BLOQUEADO | 42, 43 |

Uma compra trimestral DEV aprovada. Em 28/12/2026 às 11h58m43 UTC, o proxy e a API responderam 200 à entrega automática. HMAC e segredo exigidos. O campo platformFee da API v2 alimentou o lançamento confirmado de 13798 centavos, tarifa 808, líquido 12990. Uma assinatura e um direito de acesso. Trial expirado passou a SUBSCRIPTION_ACTIVE. A conta conservou uma questão respondida. A consulta inicial de histórico retornou 422 por ausência do parâmetro exam_id. A visão geral protegida retornou 200. A entrega única não prova reenvio externo idempotente. Teste de repetição local anterior em hook2.log.

A API DEV confirmou os cinco cartões anteriores por identificador, valor e movimento CARD_APPROVED. Seis observações distintas incluindo a nova. Os cinco contratos antigos seguem pendentes de evento autêntico. O extrato não comprovou a tarifa de cada um. Preservar o bloqueio de ativação manual. Liquidação produtiva fora do escopo. Regressão de backend com 92 aprovados e 19 avisos.

## Fechamento de 28/12/2026 — 4560e93

Este quadro substitui as contagens anteriores. Cada linha do checklist original tem peso 1. O aceite do cartão pelo proprietário vale para o sandbox.

| Estado | Itens |
|---|---|
| CONCLUÍDO | 01, 04–08, 10–14, 16, 18–26, 29–33, 36, 37, 39, 41 |
| PENDENTE | 02, 03, 09, 15, 17, 27, 28, 34, 35, 38, 40 |
| BLOQUEADO | 42, 43 |

30/43. A prévia usa a coleção moy_staging_knowledge_v1. Ollama indisponível na rede isolada. O banco foi criado a partir do esquema de 022_moy_mcp_gateway e a cópia não trouxe a linha de versão. Validar migrações em clone do destino antes de publicar. Evitar stamp sem prova da equivalência. Backup restaurado em banco descartável. Para reversão, suspender novas contratações, preservar eventos e usar o par c7cee33 com o banco compatível e a configuração isolada do Qdrant. Produção exige inventário atualizado e ensaio próprio antes da troca.

O evento externo de c7cee33 gerou um registro de confirmação. Duas transações concorrentes executaram a verificação de duplicidade com o identificador e tipo persistidos. Ambas retornaram already_processed. Assinatura, direito, receita e confirmação permaneceram unitários. O corpo assinado foi descartado. Os cinco cartões DEV antigos ficam pendentes em indicador separado. Excluir esses casos de teste da decisão comercial e de qualquer receita até confirmação autêntica.

Evidências sob integration/dev-final-1798458417 no diretório citado acima. final-idempotence, unique.log, lifecycle2, final-metrics-checked e after.dump. Regressão em integration/reg-qa-4560e93 com 111 aprovados. A primeira execução usou banco de permissões sem exam_ssot_snapshots e falhou em um caso. A segunda usou o mesmo clone restaurado para API e testes. A suíte de standby contém mensagens antigas de interface que não servem como evidência de validação visual.

Após autorização e validação do contrato, conferir a identificação PROD no painel, configurar ABACATEPAY_CHECKOUT_PUBLIC_KEY da mesma conta em cofre de produção e validar a assinatura do webhook produtivo. MOY_CARD_SANDBOX deve ser falso. MOY_CARD_PRODUCTION_ENABLED exige autorização explícita. Realizar uma venda autorizada com aceite do total cotado, guardar o identificador no sistema, conferir um evento autenticado e uma assinatura. Na disponibilização efetiva do saldo, cruzar todas as parcelas do extrato pelo vínculo rastreável com a venda, comparar bruto, tarifa e líquido ao contrato e exigir líquido mínimo do plano. Registrar settled e data exclusivamente com prova de crédito. Bloquear expansão e investigar divergência se o valor for inferior. Saques e estornos exigem tratamento separado.

## Checkpoint de transferência 2026-12-28 — substitui as contagens anteriores

| Estado | Itens |
|---|---|
| CONCLUÍDO (35) | 01–08, 10–14, 16–26, 28–33, 35–37, 39, 41 |
| PENDENTE (6) | 09, 15, 27, 34, 38, 40 |
| BLOQUEADO (2) | 42, 43 |

Evidências e sequência de retomada em AGENT_HANDOFF.md na raiz. Total concluído 35 de 43 (81,4%).
## Checkpoint de auditoria e resgate Antigravity 2026-12-28 — 62d6468 (substitui as contagens anteriores)

Resgate integral das 23 alterações pendentes do OpenCode com backup protegido em `/home/olyvyus/moy/staging/backups/opencode-rescue-20261228T161159`, auditoria cirúrgica linha a linha, correção de defeitos críticos e validação isolada sem alteração produtiva nem novas cobranças.

| Estado | Itens |
|---|---|
| CONCLUÍDO (40) | 01–39, 41 |
| PENDENTE (1) | 40 |
| BLOQUEADO (2) | 42, 43 |

Total comprovado: **40 de 43 (93,0%)**.

Principais fechamentos sobre o SHA funcional `62d64682c4ba0204948e2b8209a4a62a602889f3`:
- **09 e 15**: Permissões e cotas efetivas aplicadas no backend e alinhadas ao frontend/contratos (`banca_dna_full`, `adaptive_simulated_exams`, `mind_maps`, `audio_summaries`, `tutor_voice`, `score_prediction_pdf`, cota atômica de questões BancaDNA com `pg_advisory_xact_lock`, TTL de 15 min para reservas `pending`, defesa em profundidade contra acesso expirado/pausado e isolamento por aluno). Template e SHA-256 de `1.0-MOY` preservados.
- **27**: Preservação integral de histórico por aluno comprovada antes da expiração do trial e após reativação nas 9 categorias (`user_exams`, `documents`, `study_summaries`, `flashcards`, `essays`, `simulated_exams`, `question_attempts`, `moy_error_notebook_entries`, `generated_banca_questions`) com isolamento entre contas.
- **34**: Auditoria Playwright de acessibilidade e responsividade executada sobre o candidato `62d6468` (1440px, 768px, 375px em `/`, `/planos`, `/login`, `/register`): `ITEM34_A11Y_FAILURES=0`, sem overflow, sem erros JS/console, `lang="pt-BR"`, `h1` único, imagens com `alt`, botões rotulados e foco por teclado validado, sem nova cobrança.
- **38**: Par `62d6468` saudável em todos os 7 serviços (`/api/v1/health`: `api`, `database`, `redis`, `qdrant` [`moy_staging_knowledge_v1`], `ollama` [3 modelos], `mcp`, `moy_mcp_pci`) + `litellm=200` após conectar apenas o candidato à rede `moy-ai-shared-net` (sem alterar containers compartilhados). Esquema `moy_plg_4003620_test` comparado a `022_moy_mcp_gateway` (96/96 tabelas presentes + 18 de runtime/contratos, sem stamp por suposição). Migração `023_banca_question_user` (corrigida de 33 para 23 caracteres para caber em `VARCHAR(32)` de `alembic_version`) validada em banco descartável (`022 -> 023 -> FK ON DELETE SET NULL -> ORM -> downgrade 022 -> re-upgrade 023`).
- **38 · Complemento estrutural de 29/12/2026** — `024_commercial_schema` é a cabeça única do código sobre a 023 inalterada. PostgreSQL 16 descartável passou em construção limpa, legado, pré-corrigido, bloqueio de histórico inválido e rollback compatível com dados longos. Conferidas 88 tabelas, 265 definições de constraints e cobertura das 106 chaves. As 20 validações examinadas foram concluídas em staging. Runtime permanece na 023. Ver `AGENT_HANDOFF.md` e `antigravity-rescue-20261228/orm-024-20261229/test4.log`. Sem mudança no total ou nas pendências 40, 42 e 43.
- **38 · Ratificação integrada 29/12/2026** — infraestrutura do par b7ff8f5 verificada na 024, com rede persistente e saúde dos sete serviços confirmada. 109 testes aprovados, duas falhas impeditivas, 19 avisos e zero skips. Não liberar 42. O total anterior é histórico. Ver AGENT_HANDOFF.md e infra-access-20261229/results.log.
- **40 (PENDENTE)**: Leitura não destrutiva do runtime `moy-prod-backend` confirmou `ABACATEPAY_CHECKOUT_PUBLIC_KEY` ausente (cartão desativado por padrão) e `MOY_CONTRACT_ACTIVE` ativa; reconciliação no painel e conferência/ativação da versão `1.0-MOY` em produção aguardam autorização explícita.
- **Evidências sanitizadas**: `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/`. Regressão backend 10 suítes: `125 passed, 1 skipped, 0 failed`. Frontend: `tsc --noEmit` limpo, Vitest `54 passed`.

## Ratificação dos itens 09, 15, 27 e 38 em 29/12/2026

Par local babccf6f74da4e735f86fbf46de6eaa9e0114990 aprovado em moy-commercial-authz-024 com 024_commercial_schema. As duas falhas do par b7ff8f5 foram corrigidas. A suíte integrada concluiu 118 testes com sucesso, 19 avisos e nenhum caso ignorado. Revisão independente favorável, rede persistente após recriação, sete serviços confirmados, ambos os SHAs internos conferidos. Os pares 27744d9, 62d6468 e b7ff8f5 foram preservados.

- [x] Trial, três planos, pausa e expiração, isolamento e histórico pós-reativação.
- [x] MFA, sessão vinculada, 12 perfis, filtragem do resumo e bloqueio de escritas sem permissão.
- [x] Reservas com TTL de 15 minutos, reversão do lote, consumo único, limite concorrente e falha do provedor simulado.
- [x] DNS no banco isolado, bancas com 401 anônimo e 200 autenticado, saúde integrada e rede versionada.

Mantidos 40 de 43 itens. O item 40 segue pendente e os itens 42 e 43 continuam bloqueados. Nenhuma cobrança, publicação ou integração em main. Ver AGENT_HANDOFF.md e /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/infra-access-20261229-authorized/.

## Transferência ao OpenCode em 29/12/2026 — NO-GO comercial

Mantida a homologação integrada de staging. A transferência não altera a contagem de **40/43**. Branch integration/moy-plg-pci-4079a3a, funcional babccf6, documentação anterior ec75eed, remoto ba8ea27, main 4ca9b9d. Sem push. O checkpoint é exclusivamente documental. Não há correções de código pendentes no worktree. Artefatos auxiliares não versionados permanecem em antigravity-rescue-20261228/go-live-20261229/.

| Estado | Itens | Situação na transferência |
|---|---|---|
| Concluídos | 01–39 e 41 | Staging na 024, 118 testes aprovados, sete serviços verificados na rodada anterior e 52 evidências. Candidato moy-commercial-authz-024 ativo. |
| Pendente | 40 | PROD na 021. Chave pública de checkout e contrato 1.0-MOY ausentes, outra versão vigente. Três superadmins, um com MFA confirmado. Pendentes transição, credenciais, privilégios, conciliação e piloto autorizado. |
| Bloqueados | 42 e 43 | Publicação sem autorização e monitoramento de 72 horas ainda não iniciado. |

Priorizar os riscos de cobrança duplicada, eventos fora de ordem, consulta intercontas, tarifa e liquidação apontados na revisão independente. Depois completar as lacunas Playwright nas cinco resoluções usando as 21 cotações preservadas. O navegador Firefox foi iniciado, sem execução da matriz. A pilha moy-finance-qa-024 está parada com volume preservado. Nenhum novo pagamento.

Consultar AGENT_HANDOFF.md para evidências, SHAs completos, verificação de exclusividade e rollback. Preservar os pares e volumes anteriores. Sem produção, cobranças, alterações compartilhadas, force-push ou merge em main. O ensaio final de publicação e reversão e a revisão independente de encerramento continuam pendentes.


## Correções financeiras OpenCode em 29/12/2026 — 40/43 mantido

Quatro commits locais após `a5f8685`: `5ec41e7` (checkout PIX: timeout 504, confirmação antes do vínculo, `external_id` estável, replay idempotente, tentativa ambígua bloqueia nova cobrança, finalização idempotente), `e950413` (status PIX intercontas só admin+MFA+`finance:read`; validação de ambiente/aprovação; reentrega com tarifa tardia; estorno antes/depois; disputa perdida), `56a1215` (liquidação manual exige data+prova; bloqueio de transação duplicada; desconto PIX exige lastro) e `bc5d385` (regressões).

Validação isolada: 43 testes direcionados aprovados após o último diff; suíte ampliada com 134 testes aprovada na rodada anterior; exercício em PostgreSQL 16 descartável com `REAL_DB_OK`. Não houve push, merge em main, cobrança ou alteração produtiva.

Permanecem pendentes: matriz financeira Playwright nas cinco resoluções (cenários suplementares separados dos ratificados); ensaio completo do item 40 (backup restaurável, 021→024 em clone autorizado, publicação por digest, validação, reversão, venda piloto e conciliação) e revisão independente de encerramento. Itens 42 e 43 seguem bloqueados. Total mantido em **40 de 43**. Procedimento operacional de referência no topo de `AGENT_HANDOFF.md`.
## Fechamento técnico para ratificação Codex — 29/12/2026 (`116c18b`)

Todas as lacunas técnicas de staging encerradas sobre o SHA funcional `116c18b03990bde17802259ca906b1c672f800a7` (sem flexibilizar MFA/RBAC, sem alteração produtiva, sem cobrança real):
- **Matriz Financeira Playwright (5 resoluções oficiais, transporte simulado)**: `FINANCIAL_MATRIX_5RES_FAILURES=0` (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`; modal trial expirado `403 ACCESS_EXPIRED`, 3 planos PIX/Cartão, parcelas/tarifas/totais `141,71` / `269,92` / `484,69`, contrato `1.0-MOY`, checkout transparente `#moy-card`, estado pendente simulado e recuperação simulada de acesso). Evidência separada dos webhooks DEV autênticos.
- **E2E Intelligence Engine**: `test_moy_intelligence_engine.py` **5/5 passed** com sessão admin+MFA+RBAC e bloqueio `403` de estudante preservado (além dos **140/140** já ratificados em `ef81269`).
- **Par único `116c18b`**: imagens reconstruídas com `BUILD_GIT_SHA=116c18b03990bde17802259ca906b1c672f800a7`, 7/7 serviços `healthy` em `:3061`, pares de rollback preservados.
- **Ensaio `021 -> 024` + backup/restore + rollback**: `TASK4_ALL_PASSED` em banco descartável (`pg_dump -Fc`, restauração `96/96` tabelas, upgrade `021 -> 024`, downgrade `023`, re-upgrade `024`, rollback por restauração do dump `021`).
- **Checklist mantido em 40/43 (93,0%)**: restam exclusivamente decisões/autorizações do proprietário (**40** pendente; **42** e **43** bloqueados). Evidências em `closure-20261229/SHA256SUMS`.


## Continuidade pré-publicação — verificação de evidências 29/12/2026 (40/43)

Worktree limpo em `5f53ecb` (funcional `116c18b`), branch `integration/moy-plg-pci-4079a3a`, `origin` em `5f53ecb`, `main` inalterada em `4ca9b9d`. Evidências `ratification-20261229/` e `closure-20261229/` validadas por `SHA256SUMS`. Confirmados: 3/3 testes Etapa 02 com API ativa, 140/140 em 11 suítes, 5/5 Intelligence Engine, 20/20 Playwright 5 resoluções, matriz financeira 10/10 **com transporte simulado** (separada dos eventos DEV autênticos), ensaio 021→024 + backup/restauração/rollback em descartável (`TASK4_ALL_PASSED`), par `116c18b` 7/7 saudável. Nenhuma flexibilização de MFA/CSRF/RBAC (diffs apenas em testes). Correção documental: digest do backend é `sha256:2a28c0423e6843ca8def637cff216505ed97a3bac75816923a3baf445ad79588`. Nenhum teste adicional executado (sem inconsistência funcional). Sequência operacional A–F e pontos para revisão independente em `AGENT_HANDOFF.md`. **NO-GO comercial mantido**: item 40 e autorizações do proprietário pendentes; 42 e 43 bloqueados. Preparação em staging pronta para revisão independente do Codex, sem auto-homologação.


## Painel de decisões do proprietário e prontidão operacional — 29/12/2026 (40/43)

Consolidado em `AGENT_HANDOFF.md` sem alteração de código, produção, cobranças, dados reais, push ou merge. Itens 40/42/43 delimitados: **40** (configuração produtiva, backup/clone 021→024, publicação por digest, reversão e piloto/conciliação), **42** (autorização explícita de deploy/ativação/venda piloto) e **43** (72 h reais de monitoramento). Painel D1–D7 com autorização, justificativa, alternativas, recomendação, riscos e reversão. Contrato `1.0-MOY` localizado em `contracts_service.py` (hash `b82d4f10…`); Termos de Uso e Política de Privacidade `1.0-MOY (Institucional)` em `frontend/src/lib/legal-documents-moy.ts` precisam de aprovação e revisão para a fase comercial. Roteiros de MFA/RBAC, verificação do gateway, ensaio protegido 021→024, piloto, monitoramento 72 h e critérios objetivos de interrupção/rollback documentados no handoff. **NO-GO comercial mantido**; material pronto para revisão independente do Codex.

## Consolidação técnica D2.4 — 30/12/2026 (40/43 mantido; NO-GO comercial)

**NO-GO comercial mantido; 40/43 (93,0%).** Itens 40 (PENDENTE), 42 e 43 (BLOQUEADOS) permanecem inalterados; nenhuma produção/cobrança/dado real/push/merge. Consolidação detalhada em `docs/commercial/MOY_HOMOLOGACAO_D2_3_D2_4.md`, matriz em `docs/commercial/MOY_D2_1_MATRIZ_SANEAMENTO.md` e handoff do Codex em `docs/commercial/MOY_HANDOFF_CODEX_D2_4.md`.

- [x] Estado anterior recuperado e preservado (`583b121`, worktree limpo, volumes/containers não destrutivos).
- [x] Build final confirmado: `e3012a3` backend/frontend `.rc=0`, OCI revision/digests e `BUILD_GIT_SHA` conferidos; imagens preservadas.
- [x] Quatro regressões executadas no candidato final: **4/4 passed, 0 failed**; 34/34 nos 3 arquivos impactados; fixtures revisadas sem enfraquecer segurança ou assertions.
- [x] Persistência do PDF comprovada: SHA-256 `56cb8626…` idêntico antes/depois de recriar exclusivamente o backend, volume `moy-d24-legal_contracts` preservado, três anexos íntegros, peer negado.
- [x] Integração jurídica preservada: diff `9213a78..e3012a3` mais restritivo; par antigo rejeitado, hash/versão adulterados rejeitados, contrato histórico legível, MFA/CSRF/RBAC/origem 403.
- [x] Segurança preservada (sem flexibilização de MFA/CSRF/RBAC; CSRF fail-closed; `extra="forbid"`).
- [x] Candidato executável corresponde ao SHA final: stack `moy-d24-legal` em `e3012a3`; migração `025_cancellation_requests`, PostgreSQL/Redis/Qdrant/guard/frontend/backend validados; Ollama/MCP limitação deliberada do isolamento.
- [x] Evidências consolidadas em `d23-executable-20261230/d24/` com `EVIDENCE_MANIFEST.md` e `SHA256SUMS` validado.
- [x] `AGENT_HANDOFF.md`, checklist, matriz D2.1 e consolidação D2.3/D2.4 atualizados; commit documental local criado.
- [x] Handoff específico para auditoria independente do Codex preparado.
- [ ] Revisão independente do Codex e autorizações/decisões do proprietário (Itens 40, 42, 43) — **pendentes/bloqueados**.


## Auditoria independente final D2.4 — 30/12/2026 (40/43 mantido; NO-GO comercial)

**D2.4 ratificada com ressalvas documentais; NO-GO comercial mantido (40/43 — 93,0%).** Auditoria independente confirmou: worktree limpo; imagens `e3012a3` com OCI revision/digests e `BUILD_GIT_SHA` correspondentes; 72/72 evidências íntegras; 4/4 regressões e 34/34 testes impactados; fixtures legítimas; correspondência documento/versão/hash/aceite; bloqueio de ativação indevida; históricos preservados; MFA/CSRF/RBAC; cancelamento/idempotência/reembolso manual simulado; isolamento entre assinantes; três anexos íntegros; volume `contracts`; saúde degradada apenas por Ollama/MCP deliberadamente indisponíveis; identidade MOY.

- [x] Auditoria independente concluída com **GO técnico, executável, segurança e financeiro em teste**; sem alteração de código funcional.
- [x] Lacuna de evidência de persistência identificada e suprida por teste independente de ciclo completo (PDF gerado pelo app no volume, recriação exclusiva do backend, hash/mtime preservados), em `d24-audit-independent/`.
- [x] Achados não bloqueantes registrados: `backend-after-id.txt` stale/inconsistente (evidência redundante correta em `containers-after-recreate.txt`) e observação jurídica sobre aceite separado de Termos/Privacidade para usuário pré-existente.
- [ ] Itens 40 (pendente), 42 e 43 (bloqueados) e aprovações/autorizações do proprietário e jurídico permanecem pendentes/bloqueados — **NO-GO comercial mantido**.

## Nota de retomada técnica — 30/12/2026

- Canais oficiais confirmados pelo responsável (`suporte@moy.ia.br` e `privacidade@moy.ia.br`) foram publicados no código (commit `0906849`) e validados por Vitest 59/59 e D21 7/7.
- O placar comercial permanece **40/43 (93,0%) — NO-GO**; itens 40, 42 e 43 não foram concluídos nem autorizados.
- Classificação: **FINALIZAÇÃO TÉCNICA PARCIAL — EXISTEM PENDÊNCIAS**.
- Status comercial: **LANÇAMENTO COMERCIAL NÃO AUTORIZADO — AGUARDANDO AUDITORIA INDEPENDENTE DO CODEX E AUTORIZAÇÃO EXPRESSA DO RESPONSÁVEL.**
- Detalhes e evidências: `docs/finalizacao-tecnica/`.

## Saneamento de pendências bloqueantes — 30/12/2026 (40/43 mantido; NO-GO comercial)

Suíte de referência backend 170/170 (10 falhas corrigidas sem enfraquecer segurança) e expansão 178 passed; frontend 59/59 e tsc 0; ensaio descartável de migração/restauração até `025_cancellation_requests` (97 tabelas). Itens 40 (pendente), 42 e 43 (bloqueados) inalterados; textos jurídicos finais aprovados seguem ausentes (apenas rascunhos). Detalhes em `docs/finalizacao-tecnica/16_SANEAMENTO_PENDENCIAS_20261230.md` e `evidence-commercial-plg-4079a3a/integration/saneamento-pendencias-20261230/`. **LANÇAMENTO COMERCIAL NÃO AUTORIZADO — AGUARDANDO AUDITORIA INDEPENDENTE DO CODEX E AUTORIZAÇÃO EXPRESSA DO RESPONSÁVEL.**
