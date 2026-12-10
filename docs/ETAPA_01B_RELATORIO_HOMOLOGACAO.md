# Olivio AI — Relatório técnico da Etapa 01-B

**Estado:** trabalho corretivo em revisão; não é homologação.
**Branch:** `fix/phase01a-ssot-hardening`.
**Base do PR #2:** `feat/branding-academic-tech-premium` em `64747398fd6e3233613ec1bc8e17e99b1d4d6084`.
**Checkout usado:** cópia de trabalho isolada `.etapa01b.ZgnUAuSL`, iniciada em `7dd972e0fe059471ab7210e403e3029fdfc3d5ff`.
**Produção:** não acessada. Não foram acessados dados reais de assinantes nem o Docker socket.

## 1. Estado e escopo

O PR #2 estava aberto e em rascunho, com head `7dd972e0fe059471ab7210e403e3029fdfc3d5ff` no início desta continuação. A cópia de trabalho partiu desse SHA, sem alterações locais anteriores. O checkout principal e o worktree do host mencionados nas instruções não foram modificados nem inspecionados.

Foram implementadas mudanças para os sete impeditivos, mas diversos cenários obrigatórios continuam sem teste de ponta a ponta. O resultado é **não pronto para homologação independente** enquanto esses cenários, o CI remoto e as limitações descritas abaixo não forem revisados.

## 2. Mudanças técnicas e referências

| Área | Mudanças relevantes |
|---|---|
| Parser e pipeline SSOT | `backend/app/services/exam_notice_parser.py:64` — blocos de escopo explícito, cargos/especialidades, tabelas, continuidade entre páginas e rejeição de cargo desconhecido. `backend/app/services/catalog_pipeline.py:1255,1463` — ponte de vínculo e revisão de origem do documento. `backend/app/api/v1/endpoints/exams.py` e `catalog.py` integram as rotas ao pipeline canônico. |
| Origem oficial e prontidão | `backend/app/models/document.py`; `backend/app/services/ssot_engine.py:939,1078`; `backend/app/services/document_research_agent.py` — estado persistente da verificação, escopo do edital e seleção do corpus oficial. Prontidão requer tópicos validados com evidência; estado parcial não é apresentado como completo. |
| Planos, sessões, resumos e flashcards | `backend/app/api/v1/endpoints/study_plans.py`, `study_sessions.py:257`, `summaries.py`, `flashcards.py:279,498` — matrícula/contexto no servidor, snapshot atual, filtros por cargo/edital, artefatos históricos e bloqueio de geração/reaproveitamento sem contexto oficial válido. |
| Questões e simulados | `backend/app/api/v1/endpoints/questions.py`, `simulated_exams.py`, `board_intelligence.py`; `backend/app/services/question_generator.py:1130` e `agent_orchestrator.py` — propagação do snapshot, tópico validado e filtragem de questões reutilizadas pela versão. |
| Persistência | `backend/alembic/versions/013_ssot_document_and_artifact_scope.py:29` — provenance documental, snapshot em artefatos, FKs compostas e triggers de consistência, incluindo questões em simulados. T16 (`backend/tests/test_ssot_phase01_integration.py:1327`) testa instalação já na revisão 009; T17 (`:1287`) testa snapshot de outra prova. |
| Testes adicionais | `backend/tests/test_ssot_homologation.py:81` testa bloqueio de geração oficial sem tópico/evidência. |
| UI e CI | `frontend/src/app/(dashboard)/cronograma/page.tsx`, `flashcards/page.tsx`, páginas de resumos, `frontend/next.config.js`, `package.json`, `package-lock.json`, `.eslintrc.json` e `.github/workflows/ssot-homologation.yml`. O workflow adiciona tipos, lint, testes e build do frontend. |
| Regras do agente | `AGENTS.md` — recomposto com as regras fornecidas pelo proprietário no contexto desta sessão e complementado com preservação de alterações preexistentes, não mascaramento de falhas, proteção contra prompt injection, rastreabilidade, limites de recursos, ADRs e pendências entre sessões. |

O checkout da branch não continha `AGENTS.md` rastreado quando a revisão começou. O documento foi criado com base nas instruções fornecidas pelo proprietário no chat; isso não substituiu um arquivo local preexistente.

## 3. Sete impeditivos desta auditoria

| # | Impeditivo | Estado observado | Evidência / limite |
|---|---|---|---|
| 01 | Ingestão de edital com múltiplos cargos | **Parcial** | Parser e vínculo explícito foram ampliados; PDFs sintéticos reais cobrem cargo único, múltiplos cargos, páginas múltiplas, conteúdo comum e tópico específico. Anexos complementares, tabelas complexas e programa externo ainda não têm fluxo completo testado. |
| 02 | Cronogramas e materiais por cargo/versão | **Parcial** | Plano e sessões agora consultam contexto atual; guias e flashcards guardam snapshot; artefatos antigos são separados ou bloqueados para geração. Faltam testes de API após alternar cargo e versão, inclusive na UI. |
| 03 | Origem e autorização documental | **Parcial** | Estado de verificação é persistente; fonte enviada como edital não é autorizada apenas pela categoria; fluxo de revisão administrativa confere URL e pertinência. O ciclo de complemento não verificado e seus efeitos na SSOT precisa de teste E2E dedicado. |
| 04 | Prontidão baseada em tópicos validados | **Parcial** | Regra de SSOT usa tópicos com evidência e readiness é por módulo. Ainda falta cenário explícito de dependência crítica que bloqueia módulo e concordância UI/backend para todos os estados. |
| 05 | Integridade relacional PostgreSQL | **Parcial** | Migration 013 adiciona FKs, checks e triggers; T16 testa upgrade/downgrade/retry em dados sintéticos e T17 tenta associar questão a snapshot de outro concurso. Faltam casos diretos para todas as combinações de cargo, tópico, documento e simulados. |
| 06 | Reutilização de questões e artefatos antigos | **Parcial** | Questões contextuais reutilizadas são filtradas pelo snapshot; questões legadas sem snapshot não entram no conjunto oficial; simulados validam IDs contra seu snapshot. Faltam testes de recuperação de questão legada, artefato de outro cargo e histórico de respostas em versão anterior. |
| 07 | Homologação ponta a ponta | **Parcial** | 48 testes finais nas duas suítes SSOT e 6 testes Vitest passam localmente. Upload real sintético percorre parser/pipeline, mas o fluxo completo até geração contextual por provedor não foi exercitado; CI GitHub desta nova revisão ainda não foi executado. |

## 4. Vinte cenários solicitados

| # | Cenário | Resultado |
|---|---|---|
| 1 | Upload real de PDF de cargo único | **Passou** — PDF sintético enviado pela rota HTTP e pipeline canônico; dependências externas foram isoladas por mocks. |
| 2 | Upload real de PDF multicargo | **Passou** — upload preserva mais de um cargo sem criar vínculo automático de disciplinas. |
| 3 | Disciplina comum e tópicos específicos por cargo | **Passou** — PDF multipágina revisado: tópico comum aparece nos dois cargos; tópico do Auditor não aparece no Analista. |
| 4 | Conteúdo em várias páginas | **Passou** — coberto pelo PDF sintético multipágina. |
| 5 | Edital que referencia programa externo | **Parcial** — detecção de dependência e URL tem teste unitário; falta upload e resolução de ponta a ponta do documento externo. |
| 6 | Edital sem conteúdo programático | **Passou** — cargos são preservados e nenhum vínculo de conteúdo é inventado. |
| 7 | Complemento que resolve pendência | **Não demonstrado** — falta cenário HTTP com upload complementar que resolva dependência e atualize snapshot. |
| 8 | Documento privado classificado incorretamente como oficial | **Passou em teste de banco/serviço** — mudar categoria e flag compartilhada não supera estado de verificação pendente. Não é um teste completo de interface. |
| 9 | Complemento com origem não verificada | **Não demonstrado ponta a ponta** — o fail-closed está implementado, mas falta teste comprovando que SSOT já homologada permaneça inalterada após ingestão complementar pendente. |
| 10 | Troca de cargo e recuperação do cronograma ativo | **Parcial** — endpoint filtra matrícula/cargo/snapshot; falta teste de API que altere seleção e verifique a resposta ativa. |
| 11 | Troca de versão e recuperação de material | **Parcial** — consultas e persistência carregam snapshot; teste de rotas de recuperação por versão ainda falta. |
| 12 | Disciplina válida sem tópicos validados | **Não demonstrado especificamente** — readiness conta tópicos validados; falta cenário de integração que prove o estado e a resposta do módulo nesse caso exato. |
| 13 | Dependência crítica afeta prontidão | **Parcial** — a regra considera dependências críticas; falta teste de readiness da matriz para módulo bloqueado por dependência documental crítica. |
| 14 | Associação incompatível diretamente no banco | **Passou parcialmente** — testes cobrem FK de vínculo cruzado e snapshot de questão em outro concurso; combinações adicionais permanecem pendentes. |
| 15 | Questão legada não verificada | **Parcial** — código não seleciona questão sem snapshot como oficial; falta teste que insira legado, solicite geração e prove que ele não foi reutilizado, preservando respostas anteriores. |
| 16 | Recuperação de artefato de outro cargo | **Parcial** — consultas de planos, questões e flashcards usam a matrícula/snapshot; falta chamada de API de recuperação com artefato do segundo cargo. |
| 17 | Vinculação concorrente | **Parcial** — consolidação simultânea e idempotência foram testadas; falta corrida concorrente sobre o vínculo de cargo/disciplina em si. |
| 18 | Migração com dados sintéticos acadêmicos e comerciais | **Parcial** — T16 preserva usuário, matrícula, plano, questão, tentativa e entitlement sintéticos desde revisão 009; permissões, assinatura completa e todos os tipos de histórico não foram cobertos. |
| 19 | Recuperação após falha de migration | **Passou** — T16 injeta interrupção após DDL parcial, verifica rollback da transação, retenta upgrade e testa downgrade/reupgrade. |
| 20 | Upload até geração contextualizada | **Não demonstrado integralmente** — upload, revisão e consolidação estão cobertos separadamente; ainda falta executar o gerador contextual até persistência e recuperação do artefato no mesmo teste. |

## 5. Matriz das dez não conformidades originais

O PR #2 não contém comentários de revisão, o corpo do PR registra as evidências anteriores, e o checkout/documentação versionada não inclui a lista descritiva das dez não conformidades originais. Sem esses critérios, não é seguro inventar correspondência. O auditor deve fornecer ou anexar a lista para que os itens sejam mapeados sem suposições.

| Item citado pela auditoria | Estado |
|---|---|
| NC original 01 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 02 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 03 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 04 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 05 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 06 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 07 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 08 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 09 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |
| NC original 10 | **Não mapeável:** descrição original indisponível no PR/checkout acessíveis. |

## 6. Evidências de teste

| Verificação | Resultado final |
|---|---|
| Compilação Python (`compileall`) | Passou. |
| `tests/test_ssot_homologation.py` + `tests/test_ssot_phase01_integration.py` | **48 passaram**, 0 falharam, 0 ignorados; pytest reportou 19 avisos, sem filtrá-los. PostgreSQL temporário loopback com dados sintéticos. |
| Upgrade já em revisão 009 até 013 | Passou em T16 com dados sintéticos; revisão 009 não foi reaplicada. |
| Falha e retentativa de migration | Passou em T16. |
| Vitest | **6 passaram**. |
| `npx tsc --noEmit` | Passou, sem saída. |
| `CI=1 npm run lint` | Código 0; 13 avisos preexistentes de dependências de hooks/uso de `<img>`. |
| `CI=1 NEXT_TELEMETRY_DISABLED=1 npm run build` | Código 0; 80 páginas estáticas geradas. O Next avisa que o lockfile não contém todos os pacotes SWC opcionais, mas não falha em CI. |
| `git diff --check` | Passou após os últimos ajustes; sem whitespace errors. |
| CI remoto novo | **Passou** no commit de código `6b73fed525cc07b440ee92a470748a6b6966b4a8`; run `48565169904`, conclusão `success`. O commit `79330a8f9add0e4a7af50b21b7ef44e7e86e4f21` contém apenas atualização deste relatório. [Workflow de homologação SSOT](https://github.com/olyvyus-sam/olivioia/actions/runs/48565169904). |

Em uma execução local fora do modo CI, o Next tentou reparar o lockfile e imprimiu erro interno (`fetchPkgInfo` sem `os` para versão SWC não encontrada), embora o comando tenha terminado com código 0. A execução em modo CI confirmou build com código 0. Esse aviso/erro auxiliar permanece risco residual e não foi ocultado.

Uma execução intermediária falhou em asserção cujo regex não correspondia à mensagem real de bloqueio de documento não verificado; a asserção foi corrigida para verificar a rejeição observada, e a suíte final voltou a passar. Nenhum teste foi ignorado deliberadamente.

## 7. Isolamento, dados e recursos

- Migrações e integração usaram PostgreSQL descartável iniciado localmente em loopback, no próprio processo de teste, com banco `olivio_ci` e fixtures sintéticas. O processo foi encerrado pelo `trap` do comando de execução.
- PDFs de teste foram gerados em memória com ReportLab. Gemini, pesquisa web, Qdrant e fetch HTTP foram mockados quando o cenário exercitava a lógica local de upload/revisão.
- Não houve conexão com PostgreSQL de produção, Redis, Qdrant de produção, Docker socket, gateway ou outro container do misscat nesta continuação. Portanto, isto **não constitui prova de isolamento de rede do misscat**.
- O build Next foi limitado a um worker por `experimental.cpus: 1`; não foi feito provisionamento de serviços externos.
- `npm ci` instalou 490 dependências conforme lockfile. Há avisos de pacotes deprecated, incluindo ESLint 8, e avisos de hooks já existentes.

## 8. Procedimento de importação sanitizada do worktree

O caminho `/home/olyvyus/olivioia-phase01a` não foi acessado. Quando o proprietário transferir uma cópia, a recepção deve ocorrer em diretório novo dentro do checkout autorizado, sem tocar no original:

1. Gerar cópia em arquivo temporário ou diretório separado, preservando `git status --short`, branch e SHA-base em um manifesto de texto.
2. Incluir diff rastreado e arquivos novos/não rastreados relevantes; listar cada arquivo e seu hash para inspeção individual.
3. Excluir `.env*`, chaves, tokens, credenciais, backups, bancos, uploads e quaisquer dados reais ou pessoais.
4. Revisar nomes, conteúdo e diffs da cópia antes de extração. Não executar scripts importados automaticamente.
5. Comparar cópia com o branch base em nova branch; não fazer cherry-pick, merge ou cópia automática para o código principal.
6. Guardar o original sem alteração e registrar auditoria de cada arquivo aceito ou rejeitado.

## 9. Pendências e riscos residuais

1. Obter do auditor a descrição das dez NC originais para completar sua matriz.
2. Completar os cenários assinalados como parciais/não demonstrados nas tabelas de 20 testes, especialmente complemento não verificado, geração ponta a ponta, alternância cargo/versão e dependência crítica.
3. Revisar se os 13 avisos de lint anteriores devem ser corrigidos nesta etapa ou mantidos formalmente aceitos; não são falhas de lint, mas aumentam ruído.
4. Resolver ou aceitar explicitamente o aviso de SWC opcional no lockfile Next 14.2.35 em CI. O build retorna sucesso, mas o helper local tentou acessar metadado de uma versão SWC não presente.
5. Rodar o workflow remoto depois do push e registrar link, SHA e resultado integral de cada job.
6. A auditoria independente ainda não foi executada. **A Etapa 01-A não está homologada e não se deve iniciar Etapa 02.**

## 10. Comandos executados (sem segredos)

> **Atualização Etapa 01-C:** consulte [o aditivo de homologação 01-C](ETAPA_01C_ADITIVO_HOMOLOGACAO.md) para as matrizes de sete impeditivos e vinte cenários, resultados finais e limitações. Ele substitui os resultados locais anteriores onde houver conflito e não declara homologação.

- `git status --short --branch`, `git diff --stat`, `git diff --check`.
- `python -m compileall -q app`.
- PostgreSQL sintético temporário: `initdb`, `pg_ctl`, `psql`, Alembic `upgrade`/`downgrade`, com limpeza via `trap`.
- `python -m pytest tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` — resultado registrado como 48 passados e 19 avisos.
- `npm install --package-lock-only --include=optional --ignore-scripts --no-audit --no-fund`.
- `npm ci --no-audit --no-fund`, `npm test`, `npx tsc --noEmit`, `CI=1 npm run lint`, `CI=1 NEXT_TELEMETRY_DISABLED=1 npm run build`.
- Consulta somente leitura via integração GitHub ao PR #2, reviews e comentários; PR confirmado aberto e em rascunho antes das alterações.

Não houve merge ou deploy. A tentativa inicial por HTTPS não autenticou; após confirmação de que SSH estava disponível, os commits foram enviados por fast-forward via `git push git@github.com:olyvyus-sam/olivioia.git HEAD:refs/heads/fix/phase01a-ssot-hardening`. O workflow `48565169904` passou no commit de código `6b73fed525cc07b440ee92a470748a6b6966b4a8`. O head remoto atual é `79330a8f9add0e4a7af50b21b7ef44e7e86e4f21`, cujo único delta adicional é este registro documental; não há workflow reportado para esse SHA no momento da consulta. O PR #2 segue aberto e em rascunho, sem merge.

## 10. Atualização de encerramento da Etapa 01-C

Os fatos e resultados antigos deste relatório são históricos. Para a execução conclusiva, consulte [`ETAPA_01C_ADITIVO_HOMOLOGACAO.md`](ETAPA_01C_ADITIVO_HOMOLOGACAO.md), que documenta a pesquisa externa ponta a ponta, o monitor periódico com identidade de sistema, a migração pré-Etapa 01→015 e a matriz individual dos vinte cenários. Resumo local: 79 testes backend e 6 testes frontend passaram; TypeScript, lint e build passaram com avisos visíveis. O workflow [48629477747](https://github.com/olyvyus-sam/olivioia/actions/runs/48629477747) passou nos dois jobs no SHA de código `d613c2e9ca07944e994fb43cb99d5c2292b68974`; um novo CI será disparado pelo commit deste registro. O PR permanece sem merge e a decisão de homologação pertence ao auditor independente O.SAM.

### Decisão independente posterior

Em 2026-12-10, O.SAM homologou a Etapa 01 após revisar o SHA `f196460ce809d1675b130640affefd1bf5cdd2ff` e confirmar o CI [48630028768](https://github.com/olyvyus-sam/olivioia/actions/runs/48630028768). Foram reportados 85 testes aprovados (79 backend e 6 frontend). A homologação não autoriza merge nem implantação. A Etapa 02 aguarda o respectivo prompt de implementação.
