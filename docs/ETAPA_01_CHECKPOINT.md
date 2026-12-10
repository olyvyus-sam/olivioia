# Checkpoint — Etapa 01-C

## Estado de início

- Checkout: `/workspace/olivioia/.etapa01b.ZgnUAuSL` (repositório Git separado).
- Branch: `fix/phase01a-ssot-hardening`.
- HEAD e remoto no início: `ffda0a65797cf68d8b218f3dfa6c39380e877c5c`.
- Worktree Etapa 01-B estava limpo. O checkout raiz `/workspace/olivioia` tem alterações locais independentes (24 modificados e untracked) e não deve ser editado/copiadado/reaplicado.
- PR #2 aberto, draft, sem merge. Workflow 48565636509 passou em ambos os jobs.
- Nenhuma operação de shell estava ativa ao iniciar esta etapa.

## Bloco 1 — documentos e requisito auditável

- Lidos integralmente: `AGENTS.md`, `ARCHITECTURE_AND_UX_RULES.md`, `/workspace/OLIVIO_AI_HANDOVER.md`, `README.md`, `docs/ETAPA_01B_RELATORIO_HOMOLOGACAO.md`.
- Criada matriz inicial das NC originais em `docs/AUDITORIA_SSOT_REQUISITOS_ETAPA_01.md`.
- Testes executados neste bloco: nenhum; não houve alteração de código funcional.
- Alterações neste bloco: os dois documentos acima.

## Próximo bloco

Blocos 1 e 2 concluídos; ver abaixo. Próximo: completar cenários HTTP/migration faltantes, executar regressões por grupo, então revisar matrizes e integrar PR.

## Bloco 2 — cenário vermelho (defeitos reproduzidos)

- Documentação específica consultada: `docs/architecture.md`, `docs/database.md`, `docs/security.md`, `docs/testing.md`. O `README.md` referencia `docs/ingestion.md`, mas esse arquivo não existe neste checkout; anotado como lacuna documental.
- Cenários novos adicionados em `backend/tests/test_ssot_phase01_integration.py`: ausência de notificação de plano pronto em upload PDF sem programa; reprocessamento determinístico no T14; três consolidações concorrentes iguais no T15; associação de tópico criado após o snapshot a artefato histórico.
- Execução PostgreSQL descartável, selecionando os testes novos/alterados: **5 failed, 17 deselected**, 20 warnings, em 3,05s.
- Defeitos comprovados: versão/id de snapshot muda em reprocessamento idêntico (`2` vs esperado `1`); concorrência cria 3 snapshots; upload real sintético de cargo único/multicargo gera notificação "plano pronto" sem syllabus; e o trigger 013 falha com `record "new" has no field "notice_id"` antes de avaliar o tópico. O último teste foi reforçado para exigir a mensagem de rejeição de escopo, evitando que esse erro espúrio conte como aprovação.
- Nenhuma alteração de código de produção até este checkpoint. Testes atualmente intencionalmente vermelhos; não mascarar.
- Foi acrescentado teste da pesquisa automática com PDF oficial sintético e host ainda sem revisão administrativa. Após corrigir o próprio harness do teste, PostgreSQL descartável confirmou `dependencies_resolved == 0` (esperado 1); a causa no código é a exigência de hostname presente em `approved_hosts` antes de chamar a ingestão. Resultado: 1 failed, 22 deselected; o erro de harness intermediário foi corrigido antes de usar o resultado como evidência.
- O teste de pertinência documental demonstrou o bloqueio host previamente aprovado; o harness agora injeta `catalog_pipeline_service` diretamente e não substitui a lógica de pesquisa/resolução que está sendo testada.
- Próximo: testar modo automático de pesquisa/download via domínio oficial ainda não previamente revisado; confirmar snapshots/documentos e testar tópicos tardios, tópicos de outro cargo/versão, questão legada e simulados. Em seguida implementar migration 014 e correções funcionais estritamente necessárias.

## Bloco 3 — correções guiadas pelos testes vermelhos

- Implementados localmente: migration 014 para fingerprint semântico e validação de pertencimento exato do tópico no snapshot; fingerprint calculado sobre payload oficial e corpus normalizado; reuso de snapshot idêntico após advisory lock; correção da inspeção dinâmica `NEW.notice_id` do trigger de estudo de cronogramas.
- Pesquisa documental: baixador agora usa stream com limite rígido de 15 MiB, valida redirecionamentos contra SSRF a cada salto, desativa proxy herdado e permite ingestão automática apenas de host HTTPS sob domínios oficiais configurados, após correspondência de órgão, certame e ano. Revisão administrativa permanece para fontes ambíguas.
- Notificações do pipeline: concluído localmente. A fila cria uma notificação de recebimento, os estágios atualizam a mesma notificação, o final só anuncia plano se ele existir, e falha informa que não houve validação. Duplicatas e resposta do upload também não prometem plano ausente. Testes de upload de PDF sem conteúdo validado e suíte completa passaram.
- Teste PostgreSQL descartável direcionado (sem filtrar avisos): primeira execução após correções: **4 passaram, 1 falhou, 19 deselected, 20 warnings**. A falha era o fixture reutilizar a coleção `discipline.topics` carregada pelo ORM durante o primeiro snapshot. Após expirar explicitamente a relação no fixture, segunda execução: **5 passaram, 19 deselected, 20 warnings** em 2,21s.
- Cobertura aprovada neste bloco: T14 reprocessamento idempotente; T15 consolidação concorrente; upload real de PDF sem plano não gera notificação de sucesso; fingerprint ignora upload privado pendente e muda com novo conteúdo oficial, preservando snapshot histórico; pesquisa ingere documento sintético pertinente de host oficial sem aprovação administrativa prévia; tópico validado criado depois do snapshot é rejeitado pelo PostgreSQL.
- Avisos apresentados (não filtrados): 18 avisos de depreciação Pydantic v2 e 2 avisos `pytest-asyncio` sobre fixture de event loop preexistente.
- Arquivos alterados até aqui: `backend/app/services/catalog_pipeline.py`, `backend/app/services/document_research_agent.py`, `backend/app/services/ssot_engine.py`, `backend/alembic/versions/014_ssot_snapshot_semantic_integrity.py`, `backend/tests/test_ssot_phase01_integration.py`, este checkpoint e `docs/AUDITORIA_SSOT_REQUISITOS_ETAPA_01.md`.
- SHA permanece base auditada `ffda0a65797cf68d8b218f3dfa6c39380e877c5c`; alterações ainda não commitadas. Raiz intacta; sem push/merge/deploy.

## Pendências

- Notificação no erro do job; cenários externos ponta a ponta e complemento pendente/verificado; mudança de cargo/versão via recuperação API; prontidão com disciplina sem tópicos/dependência crítica; associação por outro cargo/versão, questão legada e questão de simulado incompatível; corrida de vínculos; migration preservando assinatura, permissões e históricos; cenário completo de upload→SSOT→cronograma/questão→troca de cargo→complemento e preservação acadêmica.
- Rodar suíte integral existente, todos os testes SSOT novos, migration desde revisão 009, Vitest, TypeScript, lint, build e `git diff --check`.
- Atualizar relatório 01-B com resultado individual dos vinte cenários e relatórios/matrizes NC-01..NC-10 e sete impeditivos; confirmar CI remoto e registrar commit completo e workflow.
- Atualizar cada bloco com comandos, arquivos, resultado real e SHA local/remoto.
- Sem merge, deploy, acesso a produção ou avanço para Etapa 02.

## Bloco 5 — validação final local e documentação 01-C

- Retomada confirmada no checkout isolado `.etapa01b.ZgnUAuSL`, branch `fix/phase01a-ssot-hardening`, HEAD ainda `ffda0a65797cf68d8b218f3dfa6c39380e877c5c`. As alterações existentes foram preservadas. `pgrep` não encontrou pytest/npm/alembic ativo; tentativa de consultar sessão de teste anterior indicou processo já encerrado, sem arquivo temporário em uso conhecido. Checkout raiz não foi inspecionado ou modificado.
- Suite integral depois dos testes de readiness e vínculo concorrente: `python -m pytest tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` — **55 passed, 0 failed, 0 skipped, 19 warnings, 15.21s**. PostgreSQL temporário descartável e fixtures sintéticas. Warnings visíveis: 17 Pydantic e 2 pytest-asyncio.
- Frontend executado em sequência: `npm test` — **6 passed**; `npx tsc --noEmit` — exit 0; `CI=1 npm run lint` — exit 0, 13 warnings visíveis; `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build` — exit 0, 80 páginas estáticas, alerta de pacote SWC opcional ausente no lockfile.
- `git diff --check` passou. Foram atualizados `docs/AUDITORIA_SSOT_REQUISITOS_ETAPA_01.md` e `docs/ETAPA_01B_RELATORIO_HOMOLOGACAO.md`; criado `docs/ETAPA_01C_ADITIVO_HOMOLOGACAO.md` com a matriz dos sete impeditivos, vinte cenários e resultados; esta checkpoint atualizada.
- Ainda parciais: cenário E2E único ligando referência externa do edital até geração e recuperação; preservação de esquema comercial de assinatura numa migration iniciada em revisão 009 (tabelas completas não existem nessa base histórica). A matriz identifica esses limites sem declarar aprovação.
- Pendências operacionais: revisar diff completo, comparar branch remota/PR #2, commit e push autorizados anteriormente, acompanhar workflow novo e registrar resultado remoto. Não houve commit/push nesta sessão até este checkpoint. Nenhuma homologação foi declarada; auditor externo mantém decisão.
- Sandbox bubblewrap continua não inicializável neste kernel; aprovação escalonada foi usada apenas para inspeção/testes no checkout isolado e PostgreSQL temporário. Nenhuma configuração global foi alterada.

## Bloco 6 — PR/CI remoto

- Commit funcional/documental enviado por SSH ao branch autorizado: `9374295a76bf58d484f2b69dafae96df6f9c7d4b`. O push HTTPS inicial falhou por ausência de credencial interativa; não revelou segredo. Push SSH concluiu `ffda0a6..9374295`.
- PR #2 confirmado aberto, draft, não merged; corpo atualizado com resumo 01-C, resultados, limitações e link à matriz.
- Workflow do evento PR `48608412708`: conclusão `success`; jobs `SSOT — Homologação e integração` e `Frontend — tipos, lint, testes e build` ambos `success`. Workflow `push` `48608397315` também `success`.
- A documentação deste checkpoint e do aditivo foi atualizada após o CI; logo, será necessário gerar novo commit/push e esperar CI para o SHA final se essa alteração for incluída.
- Ainda não homologada: cenário E2E de referência externa encadeado e cobertura de assinatura comercial no caminho de migration desde 009 permanecem parciais; revisão independente O.SAM é obrigatória.

## Bloco 7 — auditoria da missão de encerramento e testes vermelhos

- Checkout isolado confirmado em `048e311c36640aa59174f4c50472d9e925fc4be8`, branch `fix/phase01a-ssot-hardening`, limpo no início; nenhuma operação interrompida. Os cinco documentos pedidos e o handover foram lidos. Checkout raiz segue intocado.
- Testes novos primeiro, sem alterar lógica produtiva: host oficial positivo/negativo; upload PDF principal→referência→download complementar→ingestão/SSOT/geração; fonte ausente/não pertinente; execução periódica do monitor e identidade do sistema.
- Primeiro resultado direcionado: **14 passed, 8 failed, 28 deselected, 20 warnings** (PostgreSQL descartável). Falhas comprovadas: host exato oficial é rejeitado; sufixo `.gov.br` aceita subdomínio lookalike; E2E multicargo marca dependência resolvida apesar de snapshot sem syllabus para algum cargo; falta notificação explícita para envio de complemento; monitoramento não oferece execução de ciclo isolado/testável.
- Ainda sem alteração de produção neste bloco. Próximo: instrumentar a causa do E2E sem mascarar; fechar identidade de serviço, resolução completa por cargo e notificação; depois adicionar teste independente de migração desde schema pré-Etapa 01 (base `77e13b5a4ff07536f8e057b5fb1e21e3acc5d21b`, migrada até 010 e inicializada pelo `Base.metadata.create_all()` do projeto base).
- Base histórica verificada: `77e13b5a4ff07536f8e057b5fb1e21e3acc5d21b` contém migrations 001–010, `main.py` chama `Base.metadata.create_all`, e os modelos comerciais `SubscriptionPlan`, `Subscription`, `AccessEntitlement`, `SubscriptionEvent`, `AIUsageQuotaConfig` já existiam. Migrations 001–010 não criam `subscription_plans`, `subscriptions`, `subscription_events` nem `ai_usage_quota_configs`; create_all da versão base é o mecanismo de criação existente. Migration 009 cria/preserva `access_entitlements`.

## Bloco 8 — fechamento dos dois grupos impeditivos

- Conferido processo interrompido: sessão 49005 encerrada, suíte completa executada; `pgrep` não encontrou pytest/npm/alembic ativo. HEAD segue base `048e311c36640aa59174f4c50472d9e925fc4be8`; branch correta. Alterações apenas no checkout isolado.
- E2E documental: edital PDF sintético pela rota → referência e dependência → pesquisa/download PDF sintético → verificação → pipeline real → SSOT por cargo → cronograma/questões gerados, persistidos e recuperados → troca de cargo e preservação do histórico. Negativos 404 e documento não pertinente mantêm pendência e bloqueiam geração oficial. Teste separado comprova que conteúdo de A não resolve B.
- Monitor periódico: `run_ssot_monitoring_cycle` executado com ingestão de sistema sem representar usuário; dependência e cronograma da matrícula sintética atualizados. Testes de host aceitam raiz/subdomínio oficial e rejeitam lookalike.
- Migration independente: schema pré-Etapa 01 criado pelo código/mecanismos reais da base; dados sintéticos de role/permissão, plano, assinatura, evento, entitlement, quotas, matrícula, progresso/plano acadêmico, questão e tentativa comparados antes/depois até 015. T16 injeta falha em 015, valida rollback e retry. Nenhuma tabela comercial foi inventada.
- Backend SSOT/regressão: `python -m pytest tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` — **79 passed, 0 failed, 0 skipped, 19 warnings, 23.52s**.
- Frontend: `npm test` — **6 passed**; `npx tsc --noEmit` exit 0; `CI=1 npm run lint` exit 0 com 13 warnings; `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build` exit 0 com 80 páginas e aviso SWC. CI [48629477747](https://github.com/olyvyus-sam/olivioia/actions/runs/48629477747), SHA `d613c2e9ca07944e994fb43cb99d5c2292b68974`: **success**, dois jobs aprovados.
- Arquivos funcionais/testes: workflow, modelo Document, `catalog_pipeline.py`, `document_research_agent.py`, parser, `ssot_engine.py`, migration 015 e `test_ssot_phase01_integration.py`. Documentação: matriz NC, aditivo 01-C, este checkpoint e relatório 01-B.
- Próximo: validar diff documental, registrar o CI bem-sucedido do SHA de código e aguardar o workflow do commit documental final. PR #2 foi atualizado e continua draft. A decisão de homologação é do O.SAM. Sem merge, deploy, acesso à produção ou Etapa 02.

## Decisão formal — homologação da Etapa 01

- Em 2026-12-10, o auditor independente ChatGPT — O.SAM homologou a Etapa 01 após revisar o commit `f196460ce809d1675b130640affefd1bf5cdd2ff` e confirmar o CI `48630028768`.
- Os dois impeditivos remanescentes (pesquisa documental autônoma e migração/preservação comercial) foram aceitos no escopo dos testes e requisitos estabelecidos.
- Evidências preservadas: **85 testes aprovados** (79 backend SSOT e 6 frontend/Vitest), sem falhas ou ignorados nas suítes reportadas; TypeScript, lint, build e ambos os jobs do CI aprovados. Os avisos continuam registrados.
- Esta homologação é de desenvolvimento. Não autoriza merge, deploy ou implantação em produção.
- A Etapa 02 está liberada para desenvolvimento quando forem recebidas as instruções/prompt de implementação. Até lá, aguardar e não iniciar atividades da Etapa 02.

## Bloco 4 — E2E, snapshot e regressão geral

- E2E sintético ampliado no teste `test_real_multipage_pdf_review_links_topics_to_each_position`: PDF real multicargo enviado pela rota; validação do edital; plano e questão gerados pelas rotas; mudança do cargo impede recuperação de material exclusivo; complemento subido pendente deixa snapshot/versão intactos; revisão de origem do documento pelo fluxo real confere bytes; reanálise gera nova versão; plano antigo fica no histórico; tentativa de resposta permanece; novo plano usa snapshot atualizado.
- O E2E falhou inicialmente: o complemento foi vinculado às disciplinas/tópicos no banco, mas a SSOT revalidada a partir de relacionamentos ORM previamente carregados não os refletiu. Corrigida a revalidação de ingestão e a revisão de origem para consolidar em sessão ORM nova depois do commit. Execução direcionada final: **1 passou, 24 deselected, 20 warnings**.
- Testes de integridade PostgreSQL ampliados: imutabilidade contra `UPDATE` e `DELETE` direto; cascata de limpeza de exame sintético preservada; tópico pós-snapshot, tópico de outro cargo, tópico de outra versão, artefato sem snapshot e simulado que tenta inserir questão legada são rejeitados. Execução direcionada incluindo migration 009→014: **4 passaram, 22 deselected, 20 warnings**.
- Regressão SSOT completa executada sem ocultar warnings: `tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` — **52 passaram, 0 falharam, 0 ignorados, 19 warnings, 14,49s**, PostgreSQL descartável local. Inclui falha e reexecução da migration com amostra sintética. A migration foi ampliada para preservar também o papel `auditor` da conta sintética; tabelas de assinatura completa não existem nas migrations até 009, então somente `access_entitlements` é coberta no teste histórico.
- Verificado que documentos `EDITAL_PRINCIPAL` com metadata de cargo específico não são mais aceitos em outro cargo pelo seletor Python nem pelo trigger 014. Teste E2E altera apenas metadata sintética e demonstra rejeição pelo banco.
- Arquivos funcionais alterados: os quatro arquivos Python da lista acima e migration 014; teste integral em `backend/tests/test_ssot_phase01_integration.py`.
- Permanecem sem teste/conclusão neste ponto: prontidão crítica/módulo com tópico parcial (novo teste redigido, ainda não executado); corrida concorrente de associação do vínculo; teste de cenário externo completo separado (o E2E complementar foi pela revisão administrativa e o teste de pesquisa autônoma isolado cobriu URL oficial); Vitest, TypeScript, lint, build; matriz final de vinte cenários e NC; CI remoto; commit/push.
- Avisos conhecidos nas suítes completas: 17 avisos de depreciação do Pydantic v2 e 2 avisos do `pytest-asyncio` sobre fixture/event loop. Nenhum warning foi suprimido.
