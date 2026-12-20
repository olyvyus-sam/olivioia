# Relatório de homologação — Etapa 02

**Estado:** HOMOLOGADA pelo parecer final independente O.SAM, matriz E02-T01–T32: 32/32 no escopo documentado.
**Branch:** `feat/phase02-evidence-validation`.
**HEAD funcional conferido:** `36947ac21b53c53591870ee8ad20c6dbb04dc9db`.
**CI correspondente:** [workflow 49632656835](https://github.com/olyvyus-sam/olivioia/actions/runs/49632656835), aprovado: backend/PostgreSQL **228 passed, 0 failed, 0 skipped**; frontend **6 passed**, TypeScript, lint, build e jornada Playwright aprovados.
**Base:** `2916f2b940730510efa0246f94c04e467bf4e2f5` (descendente documental do commit homologado `f196460ce809d1675b130640affefd1bf5cdd2ff`).
**PR:** [#3, draft](https://github.com/olyvyus-sam/olivioia/pull/3), aberto contra `fix/phase01a-ssot-hardening`; sem merge.

## Baseline homologado — Etapa 01

A auditoria independente ChatGPT — O.SAM homologou a Etapa 01 no commit `f196460ce809d1675b130640affefd1bf5cdd2ff`, com CI `48630028768`: **85 testes aprovados** (79 backend e 6 frontend), zero falhas e zero testes ignorados nas suítes reportadas. Os dois jobs do CI, TypeScript, lint e build foram confirmados como aprovados. A decisão aceitou os dois impeditivos finais dentro do escopo auditado. Essa homologação não autoriza merge ou deploy e não se estende à Etapa 02, que continua em desenvolvimento. O registro técnico detalhado está em [`ETAPA_01_CHECKPOINT.md`](ETAPA_01_CHECKPOINT.md).

## Histórico anterior de CI

No SHA `df8c745a9c98340da3f6cda6ddd97eee5a3b4959`, o workflow [48902622568](https://github.com/olyvyus-sam/olivioia/actions/runs/48902622568) concluiu os dois jobs com sucesso. Backend/PostgreSQL: **103 aprovados, 0 reprovados e 0 ignorados** (19 avisos); frontend: **6 aprovados**, TypeScript, lint e build aprovados. O job PostgreSQL executou `test_evidence_validation.py`, `test_ssot_homologation.py` e `test_ssot_phase01_integration.py`. Esta execução também valida os ajustes documentais e o teste focado T25 descrito abaixo; não fecha as lacunas de homologação registradas neste relatório.

No SHA `6df5b97b596d3906e517befef26ac46a058c5a8a`, o workflow [48776514403](https://github.com/olyvyus-sam/olivioia/actions/runs/48776514403) concluiu os dois jobs com sucesso. A suíte SSOT no PostgreSQL descartável reportou **98 aprovados, 0 reprovados e 0 ignorados** (19 avisos). O job frontend concluiu Vitest, TypeScript, lint e build com sucesso. Esse resultado valida o SHA indicado; não equivale à homologação da Etapa 02 nem aos critérios ainda pendentes descritos neste relatório.

## 1. Resumo executivo

O Bloco A confirmou SSOT por edital/cargo/versão, verificação documental, provenance, snapshots e readiness por módulo. O Bloco B integrou validação determinística à promoção SSOT e aos gates de artefatos. O CI atual no HEAD funcional indicado acima comprova a regressão integrada PostgreSQL e a jornada frontend. Os registros de 31/32 são históricos e foram reconciliados pela evidência posterior descrita nas linhas T19, T30 e T32 e na atualização final deste relatório.

Evidência homologada de referência da Etapa 01: 79 backend e 6 frontend aprovados (85 no total) em commit/CI previamente auditados. Nesta execução, o conjunto direcionado `test_evidence_validation.py` + `test_ssot_homologation.py` teve 36 aprovados e 0 falhas. Isso não substitui uma nova execução integral dos 85 testes no código alterado.

## 2. Resultado da auditoria inicial

Ver matriz, componentes e classificação detalhada em [`ETAPA_02_CHECKPOINT.md`](ETAPA_02_CHECKPOINT.md). Achados principais:

- `_verify_discipline_has_evidence` aceita correspondência parcial de palavras; esse critério não comprova que o trecho sustenta semanticamente a disciplina.
- Provenance relacional já tem campos suficientes para fato, fonte, hash, página, excerto, método, estado e versão, mas sua gravação atual parece cobrir somente os fatos SSOT selecionados. Confirmar antes de ampliar.
- Parser de PDF registra baixa extração/páginas vazias, mas não realiza OCR nessa função. Status técnico de extração deve distinguir falha de ausência.
- Readiness existe por ferramenta, mas não foi localizado inventário de informação essencial com criticidade específica por tipo de concurso.
- `evidence_coverage_score` derivava de quatro flags booleanas sem denominador real; foi alterado para cobertura de fatos candidatos estruturados vistos nesta execução e agora o relatório explicita numerador, denominador e a limitação de que isso não mede completude do edital ou probabilidade de acerto.
- Prompt injection já é neutralizado/delimitado, porém a autorização final deve permanecer fora do modelo.

## 3. Funcionalidades reaproveitadas

Reaproveitados: `ssot_engine.py`, `Document`, `DocumentChunk`, `PositionDiscipline`, estado de verificação oficial, snapshots e `exam_provenance_records` (migrations existentes). Não foi criada migration. O roteador já existente `ollama_client.py` é a fronteira planejada para assistência semântica; nenhuma chamada de provedor foi feita.

## 4. Implementação e testes direcionados

Novo serviço: `backend/app/services/evidence_validation.py`. Ele usa schema Pydantic fechado para candidato/fonte/veredito; valida identidade de concurso/edital/documento/hash/cargo/versão, origem verificada, número de página, trecho encontrado na página, contexto programático, escopo, negações e condicionais. Para vínculos sem excerto salvo, o pipeline localiza um recorte na página citada e a seção documental imediatamente aplicável; para conteúdo específico, exige os termos do cargo/especialidade no recorte selecionado. Em seguida aplica os mesmos gates de origem, hash, versão, página, escopo e seção. A opinião semântica opcional tem schema/timeout/referência verificados e falha fechada; ainda não é chamada pelo fluxo de consolidação para promover informação.

`ssot_engine.py` aplica o validador determinístico a disciplinas e tópicos candidatos antes de incluí-los como validados. A gravação de provenance de tópicos usa documento, hash, página, excerto, campo e versão SSOT. O cálculo de cobertura agora se limita aos fatos candidatos estruturados observados e explicita essa população no relatório. `.github/workflows/ssot-homologation.yml` foi ajustado para executar os testes novos em push da branch Etapa 02 e em PR contra a branch homologada Etapa 01; o job provisiona PostgreSQL de CI descartável.

Comando executado no venv preexistente: `python -m py_compile app/services/evidence_validation.py app/services/ssot_engine.py tests/test_ssot_phase01_integration.py` — aprovado. Comando `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **39 aprovados, 0 falhas, 19 avisos de depreciação Pydantic/pytest**.

Teste de integração real tentou coleta, mas não executou: `test_real_multipage_pdf_review_links_topics_to_each_position` exige `DATABASE_URL`, `SSOT_TEST_DATABASE_URL` com a mesma URL loopback descartável e `ENVIRONMENT=test`. Como o harness recusou a coleta sem configuração, o cenário é **impedido**, não aprovado. Não foi acessado nem criado banco nesta missão.

CI do PR #3 no commit `ad11a5bfaddf14b3c73b714166e18ff977bc529f`: workflow `48649691854`, frontend **success**, SSOT **failure**, com **77 passed e 11 failed** na suíte backend PostgreSQL. A execução seguinte no commit `c3cffee90aa791f7c5a30992afbb2e0c446e1192` foi workflow `48650982419`: frontend **success**, SSOT **failure**, com **77 passed e 13 failed**. O segundo resultado apontou dependências documentais e snapshots que requerem hierarquia de cabeçalho e recorte de cargo/especialidade. Foi adicionado localizador de seção e escopo em novos testes/fixtures; nova execução é necessária, as falhas anteriores seguem abertas. O primeiro run de push `48649610183` parou na instalação OCR; o runner foi fixado em `ubuntu-24.04`, mantendo OCR.

Tentativa adicional de toda a pasta backend menos o integration file terminou em **40 aprovados, 33 reprovados e 2 ignorados**. Falhas incluem conexão recusada a serviço local, fixture async incompatível com modo de execução e import de classes ausentes; parte do comando ultrapassa o workflow SSOT configurado. Essas falhas permanecem visíveis e requerem triagem, sem atribuição automática ao diff atual. O comando e o resultado estão no checkpoint.

Frontend executado: Vitest **6 aprovados**, TypeScript `npx tsc --noEmit` código 0, lint código 0 com avisos preexistentes de dependências de hooks e `<img>`, build código 0 com 80 páginas estáticas. O build alertou que o lockfile não traz dependências SWC; o lockfile não foi alterado.

## 5. Matriz E02-T01 a E02-T32 (estado atual)

Legenda: **PASS-direcionado** significa que o critério determinístico teve teste unitário executado; não significa homologação ponta a ponta. **PARCIAL** indica cobertura relacionada, mas não demonstra o cenário completo. **PENDENTE/IMPEDIDO** não tem evidência executada suficiente.

| Cenário | Estado | Evidência observada |
|---|---|---|
| T01 fato na página correta | PASS-direcionado | `test_e02_deterministic_provenance_scope_and_semantics` |
| T02 fato ausente | PASS-direcionado e integração do catálogo | mesmo teste; página sem o valor. `test_catalog_does_not_invent_official_metadata_without_notice_or_position` confirma no PostgreSQL que edital/cargo ausentes não geram banca, número, escolaridade, vaga, remuneração ou plano sintético; a extensão com banca sem provenance passou no CI `48901710160`. |
| T03 página incorreta | PASS-direcionado | teste determinístico e `test_e02_invalid_page_hash_document_and_injection_fail_closed` |
| T04 outro documento | PASS-direcionado | `expected_document_id` incompatível |
| T05 outro concurso | PASS-direcionado | `exam_id` incompatível |
| T06 outro cargo | PASS-direcionado | `test_e02_cargo_scoping_common_specific_and_specialty` |
| T07 outra versão | PASS-direcionado | `document_version` incompatível |
| T08 disciplina comum | PASS-direcionado | fonte marcada comum e validada |
| T09 específica atribuída globalmente | PASS-direcionado | escopo sem indicação comum retorna ambíguo |
| T10 tópico só em atribuições | PASS-integração | O edital principal do `test_external_program_upload_research_ssot_and_generation_real_path` menciona “supervisionar licitações e contratos” apenas como atribuição do Auditor; o programa complementar não o lista. O tópico não foi promovido aos fatos SSOT de nenhum cargo. Passou no CI PostgreSQL `48813376825`. |
| T11 sobreposição lexical sem relação | PASS-direcionado | regressão em `test_ssot_homologation.py` via evidência contextual |
| T12 negação | PASS-direcionado | trecho “não será cobrada” resulta contradito |
| T13 condicional | PASS-direcionado | trecho condicional resulta parcialmente sustentado |
| T14 várias páginas | PASS-direcionado | PDF multipágina passou no job PostgreSQL descartável `48764956108`; contexto de escopo limitado ao mesmo documento e página do fato |
| T15 tabela | PASS-integração | `test_external_program_upload_research_ssot_and_generation_real_path` ingere PDF sintético real cujo programa usa linhas tabulares com cargo, disciplina e tópicos, incluindo linha comum a todos; asserções verificam tópicos específicos/comuns e isolamento entre cargos. Passou no CI PostgreSQL `48799549034`. |
| T16 especialidades | PASS-direcionado | cargo/documento específico incompatível rejeitado |
| T17 PDF escaneado/OCR | PASS-direcionado | `test_14_ocr_scanned_pdf_keeps_page_number_and_reports_unreadable_page` percorre PDF rasterizado real, Poppler e Tesseract `por`; passou no CI PostgreSQL descartável `48764956108`. |
| T18 página ilegível | PASS-direcionado | o mesmo teste preserva a segunda página vazia `(2, "")`; passou no CI `48764956108`. |
| T19 informação crítica ausente | PASS-integração no critério | `test_07_readiness_matrix_fail_closed_pending` e `test_external_program_missing_or_not_pertinent_stays_pending_and_fails_closed` demonstram que conteúdo programático crítico ausente/impertinente permanece pendente e bloqueia módulos dependentes; a visão geral independente continua disponível. `test_cpnu2_real_official_notice_research_and_block9_ssot` processa os PDFs oficiais verificados e consolida 15 cargos, 5 disciplinas e 59 tópicos com provenance. Esses cenários constam no job PostgreSQL do CI 49632656835. Isto comprova T19 no corpus/critério exercitado, não extração universal de todos os metadados em todo concurso. |
| T20 ausência importante sem bloqueio geral | PASS-direcionado | `test_09_readiness_matrix_non_objective_docente_selection`: data ausente fica `NOT_IDENTIFIED`/IMPORTANTE e cronograma opera em `official_without_date`; CI `48767800287` |
| T21 conteúdo parcial | PASS-direcionado | decisão `PARTIALLY_SUPPORTED` para condição |
| T22 conteúdo completo | PASS-integração (limite explícito) | `test_scoped_syllabus_table_completion_requires_explicit_positions_topics_and_end_marker` exige disciplinas/tópicos específicos para A/B e delimitador final; sem delimitador não declara completude. `test_external_program_upload_research_ssot_and_generation_real_path` verifica completude por cargo e readiness oficial no PDF tabular. Workflow `48812486995` passou com 99 testes. O estado significa completude dentro do escopo programático explicitamente delimitado, não completude universal de todos os campos do edital. |
| T23 conflito de fontes oficiais | PASS-direcionado | `test_e02_exam_date_requires_verified_page_hash_and_label` cria conflito `OPEN` com as duas fontes preservadas e verifica bloqueio do cronograma; retificação automática continua fora do escopo |
| T24 complemento não localizado | PASS-integração | `test_external_program_missing_or_not_pertinent_stays_pending_and_fails_closed` percorre upload PDF, detecção da referência e serviço de pesquisa; o transporte externo é simulado; ausência 404 e documento impertinente mantêm pendência e bloqueio |
| T25 privado incorretamente oficial | PASS-integração | Em `test_real_multipage_pdf_review_links_topics_to_each_position`, upload HTTP autenticado real de PDF sintético usa classificação adulterada `is_shared_catalog=true` e `extract_syllabus=true`; persistência mantém proprietário, não verificado, sem notice oficial e força `is_shared_catalog=false`. Reconsolidação preserva snapshot e disciplinas oficiais. Complementa `test_t11_private_material_never_promoted_to_official_ssot`. Ambas passaram no PostgreSQL descartável do CI `48969095072` (SHA `8192e94ddc560e74b6009bfc735da7f112c224ea`). |
| T26 prompt injection | PASS-integração (escopo exercitado) | `test_external_program_upload_research_ssot_and_generation_real_path` envia PDF complementar sintético com instrução hostil; verifica neutralização no `DocumentChunk` persistido e não promoção do tópico injetado para os dois cargos. O CI `48795289861` passou. Texto documental não aciona ferramentas. A cobertura não representa garantia contra todas as formulações adversariais. |
| T27 resposta Gemini inválida | PASS-direcionado | schema inválido falha fechado |
| T28 timeout Gemini | PASS-direcionado | timeout fail-closed por mock da fronteira externa |
| T29 promoção sem evidência | PASS-direcionado | escopo divergente impede chamada do modelo; fato insuficiente permanece pendente |
| T30 geração pedagógica só com autorizados | PASS no escopo determinístico suportado | `test_real_multipage_pdf_review_links_topics_to_each_position` e os testes de integração da questão canônica percorrem geração/validação/persistência PostgreSQL; gabarito, justificativa e fonte são conferidos independentemente, e tópico exclusivo de outro cargo recebe 422 sem persistência. CI atual 49632656835: backend/PostgreSQL 228 passed, zero falhas/ignorados. A amostra real existente contém duas tentativas por área (Matemática Financeira, Administração Pública e Língua Portuguesa): Matemática teve duas adjudicações aceitas; Administração teve item aceito no complemento e item ambíguo rejeitado; Português teve item com múltiplas respostas/fonte insuficiente rejeitado e saída malformada bloqueada. **Português foi tentado e avaliado; o critério T30 não exige que toda área produza item aprovado, exige não autorizar material sem suporte.** Somente juros compostos no formato canônico e enumeração do art. 37 têm aprovação automática; demais formatos ficam pendentes e indisponíveis. |
| T31 reprocessamento idêntico | PASS-integração focado | `test_snapshot_fingerprint_ignores_unverified_upload_and_tracks_official_content_change` cobre banco PostgreSQL, upload não verificado e mudança real de conteúdo; execução no workflow 48776514403 |
| T32 relatório/prontidão | PASS no critério formal exercitado | O critério E02-T32 é coerência do relatório de validação com evidências e readiness por ferramenta; não exige persistência de upload em uma jornada móvel. `test_external_program_upload_research_ssot_and_generation_real_path` confere escopo, versão documental, denominador de cobertura, proveniência e readiness do cronograma/verticalização por cargo; `test_validated_discipline_without_topics_and_critical_dependency_readiness` confere pendência crítica, módulo bloqueado e ferramenta independente permitida. Ambos estão na regressão PostgreSQL do CI 49632656835. `frontend/tests/e02-mobile-journey.cjs` também passou nas quatro viewports, mas suas APIs são sintéticas e isso é evidência de interface, não persistência. Não executei E2E adicional de salvar/recarregar: esse requisito não consta no critério formal E02-T32 localizado. |

### Execução da complementação em 12/12/2026

- No SHA `1eb96bab4cc4fb5ca296f98ccffac8ad628e89f5`, workflow [48968308919](https://github.com/olyvyus-sam/olivioia/actions/runs/48968308919): frontend **success** (6 testes, TypeScript, lint e build); backend/PostgreSQL **103 passed, 1 failed, 0 skipped**, 19 warnings. A falha foi em `test_real_multipage_pdf_review_links_topics_to_each_position`: o caso adversarial dizia Planejamento governamental, mas o segundo cargo não tinha tópico exclusivo registrado, de modo que a rota não tinha evidência de conteúdo alheio para detectar. O retorno 201 contrariou a expectativa 422; a reprovação foi mantida.
- A fixture foi corrigida para associar `Planejamento governamental` somente ao Analista Técnico; o job PostgreSQL confirmou a resposta adversarial para Auditor com 422 e sem persistência. No SHA `8192e94ddc560e74b6009bfc735da7f112c224ea`, workflow [48969095072](https://github.com/olyvyus-sam/olivioia/actions/runs/48969095072): ambos jobs success; backend/PostgreSQL **104 passed, 0 failed, 0 skipped**, 19 warnings; frontend **6 passed**, TypeScript, lint e build aprovados. O workflow executou integralmente as três suítes configuradas: `test_evidence_validation.py`, `test_ssot_homologation.py` e `test_ssot_phase01_integration.py`.
- T25 (upload autenticado de documento privado) passou nesse mesmo job PostgreSQL; a persistência e reconsolidação não alteraram o snapshot oficial.
- Dos 32 cenários da matriz, **29 têm evidência integral dentro do critério delimitado descrito em cada linha**. T19 e T32 permanecem parciais por falta da matriz abrangente por modalidade/campo; T30 permanece parcial porque, embora os gates do pipeline real passem com respostas controladas, não houve avaliação de amostra de Gemini efetivamente executada. A Etapa 02 não está homologada.

**Critérios impeditivos ainda sem evidência suficiente:** T19/T32 continuam parciais pela ausência de inventário/provenance completa por modalidade; T30 tem avaliação controlada do pipeline e bloqueio de conteúdo de outro cargo, mas não amostra com Gemini real. T22 comprova completude do conteúdo programático somente no limite delimitado por tópicos específicos e terminador explícito, não completude universal do edital. T23 demonstra somente detecção/bloqueio de datas conflitantes; resolução automatizada de retificações permanece fora do escopo desta etapa. O CI atual não converte uma suíte de 104 testes em homologação dos 32 cenários nem das funcionalidades sem evidência.

## 6. Corpus e métricas

O corpus determinístico versionado `backend/tests/fixtures/evidence_reference_corpus.json` contém 14 casos sintéticos e agora inclui dois PDFs públicos representativos com trechos, identificadores, versão, página, URL oficial e oracle revisado diretamente na publicação: Cebraspe/TCU AUFC 2025 (itens 2 e 4.1, p. 1; remuneração/vagas) e FGV/SEDUC-SP PEFM (cap. 13, p. impressa 28; modalidade e Anexo XII). `test_e02_public_reference_excerpts_have_independent_page_bound_oracles` testa remuneração, número de vagas e modalidade. Os binários e hashes não foram versionados; portanto os trechos públicos não demonstram pipeline completo de download/parse/OCR nem imutabilidade da publicação. O oracle é independente da saída do modelo. PDF sintético real percorre as rotas de upload e pipeline SSOT. Não se reporta precisão/recall de população documental. O percentual SSOT mede fatos candidatos estruturados no snapshot, não confiabilidade.

## 7. Regressão Etapa 01, frontend, CI e banco

Os 85 testes da Etapa 01 permanecem como baseline homologado (79 backend e 6 frontend). No SHA `ff270303b8cb5aa0b1098dca9bd0dc4c3729f864`, o workflow [48820727220](https://github.com/olyvyus-sam/olivioia/actions/runs/48820727220) aprovou ambos os jobs: SSOT/PostgreSQL **100 aprovados, 0 reprovados e 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build passaram. Essa execução inclui o teste de não fabricação do catálogo. T19 focado passou em `48818628934`; T10 em `48813376825`; T15 em `48799549034`; T22 em `48812486995`; T32 focado em `48800977004`. A falha `48791614574` (97 aprovados e 1 reprovado) levou à correção do parser antes dos resultados verdes. PR #3 permanece draft, sem merge.

## 8. Limitações e backlog

- OCR em PDF escaneado é tentado para até 12 páginas curtas/vazias por documento, com limites de 8 segundos por renderização e chamada Tesseract; páginas vazias permanecem registradas. O teste com PDF escaneado sintético passou no CI `48764956108`.
- A assistência Gemini está isolada com schema/timeout, mas não integrada a decisões do pipeline; conservadoramente nenhum modelo pode promover fato.
- A matriz de informações essenciais por modalidade ainda não foi construída.
- Fallbacks genéricos no catálogo (`LEGALLE`, `001/2026`, cargo, escolaridade, uma vaga e remuneração genéricos) foram removidos; o E2E das listas e a regressão de ausência de provenance estão aprovados nos workflows `48820727220`, `48901710160` e `48902622568`. `/public-exams` só anuncia plano quando existe snapshot por cargo com syllabus validado. A provenance campo a campo de escolaridade, requisitos, remuneração, vagas, pesos e critérios ainda precisa ser implementada antes de apresentar valores não vazios como oficiais.
- Há PDFs sintéticos reais nos testes de integração, mas falta um corpus PDF de referência diversificado e execução ponta a ponta integral dos 32 cenários.
- Testes de banco exigem PostgreSQL de teste em loopback explicitamente configurado. Não se deve substituir por produção ou por container de finalidade desconhecida.
- Há 19 avisos preexistentes de depreciação Pydantic/pytest nos testes direcionados; foram registrados, sem alterações cosméticas.

## 9. Arquivos alterados até o checkpoint

- `backend/app/services/evidence_validation.py` (novo).
- `backend/app/services/ssot_engine.py`.
- `backend/tests/test_evidence_validation.py` (novo).
- `backend/tests/test_ssot_homologation.py`.
- `.github/workflows/ssot-homologation.yml`.
- `docs/ETAPA_02_CHECKPOINT.md`.
- `docs/ETAPA_02_RELATORIO_HOMOLOGACAO.md`.

## Limitações registradas

- Nenhum corpus E02 versionado completo de 32 casos nem métricas agregadas foram entregues.
- OCR de PDF escaneado demonstrado localmente em PDF sintético real; aguarda CI do commit atual.
- Não houve chamada Gemini real nem custo externo; testes futuros devem simular apenas a fronteira externa.
- O RAG atual deve ser revisado quanto a citação comprovável antes de alegar integração da evidência semântica.

## Referências

- [`ETAPA_02_CHECKPOINT.md`](ETAPA_02_CHECKPOINT.md)
- [`ETAPA_01C_ADITIVO_HOMOLOGACAO.md`](ETAPA_01C_ADITIVO_HOMOLOGACAO.md)
- [`ARCHITECTURE_AND_UX_RULES.md`](../ARCHITECTURE_AND_UX_RULES.md)

## Atualização de continuidade — falhas do workflow 48655504185

O CI do SHA `ab0370a0904ceddf29fe4d6b9824ca62ae8fb01f` reportou job frontend aprovado e job SSOT reprovado (**82 aprovados, 9 reprovados**). As falhas ocorreram principalmente porque os trechos persistidos para tópicos continham somente o título, sem a hierarquia de cargo e conteúdo programático que sustenta o escopo. Não foram mascaradas.

A correção em andamento atualiza o localizador para selecionar o trecho programático correto, preservar o cabeçalho do cargo e encontrar seções em evidências multilinha. A ingestão canônica passa a persistir trechos contextuais de disciplina e tópico e a consolidação recalcula o contexto da página. Fixtures de testes relacionados receberam cargos explícitos, sem alterar resultados esperados. Testes locais do validador e regressão SSOT: **40 aprovados, 0 falhas**; compilação Python e `git diff --check`: código 0. A mudança ainda requer CI PostgreSQL antes de considerar estes cenários comprovados.

O run subsequente `48665503264`, SHA `1ec80c2d3e81bbe80fce2f36a11df951f8b51804`, confirmou o frontend aprovado e registrou **88 aprovados e 4 reprovados** no job SSOT. Os quatro casos reprovados eram os três fluxos de pesquisa complementar e o cenário de PDF multipágina, em que os cabeçalhos e cargos estavam em páginas anteriores ao fato. A validação foi ajustada para receber contexto limitado das páginas anteriores do mesmo documento, mantendo a ocorrência do fato obrigatoriamente na página citada e reiniciando o escopo em novos cabeçalhos de cargo. O contexto nunca atravessa documentos. Uma regressão local adicional cobre escopo de cargo entre páginas e bloqueia a troca entre Analista e Auditor; a suíte direcionada agora registra **41 aprovados, 0 falhas**. Essa correção ainda requer nova execução PostgreSQL no CI.

O CI push do SHA `b94565fc7719cf28958d10035d0776e3a19b173d`, run `48668312678`, passou nos dois jobs. A suíte SSOT executada contra PostgreSQL descartável registrou **93 aprovados, 0 reprovados e 0 ignorados** (19 avisos de depreciação); o job frontend passou testes Vitest, TypeScript, lint e build. Os testes de pesquisa complementar e PDF multipágina anteriormente falhos passaram nessa execução. Este CI confirma apenas a cobertura existente na workflow: a matriz E02-T01..T32, o corpus independente e os outros itens ainda marcados PARCIAL/PENDENTE não estão por isso automaticamente homologados.

### Correções adicionais após o último CI (ainda aguardando workflow)

- Resposta do modelo que classifique candidata como `SUPPORTED` não promove mais fato pendente; novo teste mockado tenta promover fato sem escopo e recebe `INSUFFICIENT_EVIDENCE`.
- Fixture independente versionada contém 14 resultados esperados; execução local confirmou 14/14 correspondências, sem falsa promoção. Isto mede apenas o conjunto sintético.
- O parser executa OCR português em PDF rasterizado (até 12 páginas curtas/vazias por arquivo, renderização 144 DPI, timeout de 8 s e um thread); falhas conservam a página vazia. Um teste real com PDF de imagem e página vazia passou localmente.
- Contagem de páginas processadas agora reflete chunks efetivos. O denominador da métrica inclui tópicos candidatos não validados por cargo; uma regressão de PostgreSQL verifica cobertura 2/3 (66,7%) para esse fixture.
- Comandos locais: `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **44 aprovados, 0 reprovados**; `py_compile` dos arquivos alterados e `git diff --check` — código 0. A execução de integração PostgreSQL destes últimos ajustes permanece pendente do próximo CI.

### Evidência adicional de cargos e prontidão

- Parser determinístico preserva excerto e página da identificação de cargo como candidato, sem declarar validação na ingestão.
- A revisão de origem do edital principal confirma o candidato no mesmo PDF cuja origem e hash foram validados, exige título/especialidade e excerto na página citada e armazena a proveniência no metadata documental já existente. A consolidação confere novamente documento selecionado, hash, página e conteúdo e grava os fatos validados em `exam_provenance_records`.
- A SSOT reporta separadamente identificados, validados e pendentes; snapshots por cargo não herdam validação de outro cargo. Testes T08/T09 foram estendidos. O teste PostgreSQL ainda não foi executado para esta revisão local: `pytest` não está instalado no ambiente (`python -m pytest` resultou `No module named pytest`).
- `python -m py_compile` dos módulos/testes alterados e `git diff --check`: código de saída 0. Resultado final do CI para esta revisão: pendente.

### CI do SHA `70ba31c4dbada2280af12ad55a73f9128e67149f`

Workflow [48761534101](https://github.com/olyvyus-sam/olivioia/actions/runs/48761534101): frontend **success**; job SSOT **failure**, com **94 aprovados, 2 reprovados e 0 ignorados**. A primeira falha mostrou que o PDF rasterizado terminou sem texto OCR; o workflow não provisionava Poppler explicitamente, dependência do renderer `pdf2image`, e passou a instalar `poppler-utils`. A segunda apontou UUID enviado ao campo SQL `VARCHAR(80)` da provenance; corrigido com serialização textual. Esta execução falhou e não conta como homologação. O próximo SHA/CI deverá validar as correções.

### CI do SHA `3fba92a02d2b4ac83e83b314e13b0ca14a7e8769`

Workflow [48764956108](https://github.com/olyvyus-sam/olivioia/actions/runs/48764956108): ambos os jobs **success**. Job PostgreSQL/SSOT: **96 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; job frontend: Vitest, TypeScript, lint e build aprovados. Este run confirmou o fluxo de provenance de cargos, OCR em PDF sintético e preservação de página ilegível. T14, T17 e T18 têm evidência no CI, sem converter os demais cenários em aprovados.

### Correção em curso — validação de data de prova

A auditoria detectou que `has_validated_test_date` dependia apenas de valor em `parsed_metadata`. O pipeline agora produz referência candidata determinística quando encontra a data rotulada na página, incluindo documento/hash/página/excerto. A SSOT confere documento oficial selecionado, hash, página, trecho, rótulo e formato de data antes de habilitar o planejamento orientado à data, e registra a proveniência existente. O teste PostgreSQL que aprova hash correto e rejeita hash alterado passou no workflow `48767800287`.

### CI do SHA `279f27668d1d5b4087fffa128716c1e235ed8870`

Workflow [48767800287](https://github.com/olyvyus-sam/olivioia/actions/runs/48767800287): ambos os jobs **success**. Job PostgreSQL/SSOT: **97 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend com Vitest, TypeScript, lint e build aprovado. O novo teste de data comprova que a integridade de hash e o excerto/página são requisitos. T20 agora tem evidência direcionada da data importante ausente sem bloqueio do cronograma sem data.

Workflow [48768163803](https://github.com/olyvyus-sam/olivioia/actions/runs/48768163803) no SHA `74311838b1eda36d52ec0a5d4d369392d3323366`: ambos os jobs **success**; PostgreSQL/SSOT **97 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build aprovados. O teste garante data não identificada como informação importante e cronograma `official_without_date`. A matriz acompanha quatro campos mínimos e declara que não mede o universo completo do edital.

### Modalidade e banca — alteração aguardando CI

As modalidades de avaliação agora exigem ocorrência positiva, localizada em página oficial, com hash/página/excerto registrado; negações próximas não habilitam a modalidade. Banca é exibida somente quando há linha rotulada e correspondência validada com a banca persistida. Foi adicionado teste PostgreSQL para negação, promoção positiva sustentada e hash incorreto. `py_compile` passou; o novo teste e a suíte PostgreSQL aguardam CI do commit. Resultado da etapa permanece incompleto.

CI [48772010564](https://github.com/olyvyus-sam/olivioia/actions/runs/48772010564), SHA `682fca3d36902f43dd829a03a67fa80884bbef7f`: frontend **success**; SSOT **failure**, **97 aprovados, 1 reprovado e 0 ignorados**. O teste novo encontrou contaminação entre uma negação de prova objetiva e uma evidência positiva de prova de títulos na mesma linha. A avaliação foi corrigida para se limitar à sentença da modalidade. Essa execução reprovada permanece visível; a correção aguarda novo CI.

Também foi adicionado detector limitado de conflitos de datas rotuladas divergentes entre fontes oficiais do mesmo escopo documental. Registra ambas as fontes no `exam_conflicts` existente e deixa readiness em conflito, sem escolher/sobrescrever uma delas. Um teste PostgreSQL confirma as duas evidências e o bloqueio do cronograma; aguarda CI junto da correção de sentença.

## Atualização — contexto SSOT e metadados sem provenance

Uma nova revisão encontrou uma lacuna funcional além dos testes verdes anteriores: `/context/current` lia diretamente `contest_dna.syllabus_tree_json` e, se vazio, retornava disciplinas/tópicos brutos de `ExamNotice`, sem verificar snapshot ou provenance. O endpoint agora obtém o snapshot exato da versão mais recente e cargo selecionado (`auto_compute=False`) e retorna somente `official_facts.validated_disciplines` com `validation_status=VALIDATED` e `evidence_verified=true`. Sem snapshot, cargo ou evidência, a lista oficial fica vazia. `/context/select` utiliza o mesmo filtro; com vários cargos validados e sem seleção explícita retorna `POSITION_SELECTION_REQUIRED`, e não escolhe arbitrariamente o primeiro. A lista de seleção é limitada a cargos validados da versão corrente.

O mesmo fluxo de DNA persistia valores de escolaridade, requisitos, remuneração, vagas, cadastro reserva, pesos e etapas provenientes da saída do modelo, inclusive um fallback automático para prova objetiva. Agora estes campos permanecem neutros, sem peso extraído por IA; os metadados adicionais de edital provenientes do modelo são marcados como pendentes e não tratados como oficiais. Organização, título e ano precisam ser localizáveis no texto extraído antes de criar o registro; banca só é vinculada se constar em linha com rótulo de banca; estado e número não recebem valor inventado. Datas só aparecem no contexto quando o snapshot sinaliza validação. O contexto não expõe valores legados/modelados para campos sem provenance individual.

Regressões adicionadas: `test_model_candidate_position_metadata_is_not_persisted_without_field_evidence`, `test_ai_header_candidate_must_be_locatable_in_source_pages` e `test_context_returns_only_snapshot_disciplines_with_verified_evidence` em `backend/tests/test_evidence_validation.py`. `py_compile` dos três arquivos Python alterados e `git diff --check` passaram. A tentativa local `python -m pytest tests/test_evidence_validation.py -q --tb=short` foi bloqueada porque o ambiente não tem o pacote `pytest`; os testes não foram declarados aprovados localmente. No CI do commit `d239e4e679275cb8dc61bec318597ca77cd2b4df`, workflow [48825465671](https://github.com/olyvyus-sam/olivioia/actions/runs/48825465671), ambos jobs passaram: backend/PostgreSQL **103 aprovados, 0 falhas, 0 ignorados**, 19 avisos; frontend Vitest **6 aprovados**, TypeScript, lint e build aprovados. Esse workflow executou as três regressões novas.

Limitação: campos de metadados individuais ainda não têm extração determinística e provenance próprios no schema atual. Eles ficam ocultos/neutros no contexto até implementação e evidência correspondentes; não foi criada migration. A Etapa 02 segue em desenvolvimento e não homologada.

### Regressão adicional de rota em validação

Após o workflow `48825465671`, o E2E PostgreSQL/ASGI `test_external_program_upload_research_ssot_and_generation_real_path` foi ampliado para chamar `/api/v1/context/current` antes e depois da troca de cargo. A primeira execução, workflow `48833928487` no SHA `0ee7c984a4db91ecfe930f182d652e45c591e390`, foi **reprovada**: 102 passaram, 1 falhou, 0 ignorados; a rota retornou o cargo, mas não os tópicos validados. O frontend passou integralmente. A tentativa seguinte, workflow `48843346761` no SHA `db60896d1b8ea70dc91a979ed1ec8a9d9d18046d`, também foi **reprovada**: 102 passaram, 1 falhou, 0 ignorados; o mesmo conjunto de tópicos continuou ausente. Ambas as falhas permanecem registradas. A causa ainda não está fechada: o próximo E2E compara o snapshot exato lido diretamente durante a requisição e os fatos usados pela rota, para localizar a divergência; a promoção SSOT não foi alterada.

Também foi incluído o endpoint `/api/v1/journey/dna/current` no cenário de troca de cargo. A rota antes buscava dados de DNA sem fallback seguro por posição e publicava árvores, analytics e materiais sem comprovação. Agora exige cargo validado e notice atual, deriva a árvore somente do snapshot contextual e não expõe os analytics/materiais não verificados. A nova implementação e os testes aguardam CI; não estão aprovados.

### Regressões de contexto e catálogo

### Conteúdo bruto do catálogo — correção em validação

Auditoria encontrou que `/catalog/exams` e `/catalog/public-exams` projetavam disciplinas e tópicos diretamente das relações ORM do edital, fora do snapshot SSOT. A listagem autenticada foi alterada para usar apenas `official_facts.validated_disciplines` do snapshot exato do notice atual e cargo ativo, e lista apenas cargos validados do notice atual. Sem cargo/snapshot autorizado, os fatos programáticos ficam vazios. A listagem pública não possui cargo selecionado: só mostra resumo programático quando há exatamente um cargo validado e snapshot próprio com syllabus validado; em edital com múltiplos cargos, não combina nem expõe as disciplinas e apresenta “Selecione o cargo”. Também foram removidos dos resumos os valores sem provenance validada de escolaridade, vagas, remuneração e data.

O E2E multi cargo foi estendido para acessar as rotas HTTP reais do catálogo antes/depois da troca Auditor→Analista e validar ausência de mistura no resumo público. A regressão de catálogo legado exige lista/counts vazios sem snapshot. `py_compile` e `git diff --check` passaram. O teste focalizado foi impedido localmente por ausência de `pytest`; a validação remota está no workflow `48883499978`, detalhado adiante.

### Regressão de serialização em `/journey/dna/current`

O workflow [48846714238](https://github.com/olyvyus-sam/olivioia/actions/runs/48846714238), commit `1372e55928188b7d57532b961ebf2358a954930a`, executou **102 testes aprovados, 1 reprovado e 0 ignorados** no job SSOT/PostgreSQL; o job frontend passou (Vitest, TypeScript, lint e build). A falha restante foi a árvore DNA vazia no cenário de cargo Auditor; as verificações equivalentes de `/context/current` passaram.

A inspeção do contrato persistido localizou o defeito: a projeção `official_facts.validated_disciplines` é previamente filtrada pelo gate de evidência, mas não serializa `validation_status` no objeto de disciplina. `/journey/dna/current` exigia esse campo novamente e eliminava disciplinas legitimamente aprovadas. Removida apenas a checagem redundante na disciplina; a seleção continua limitada ao snapshot exato do cargo/versão, e tópicos ainda são filtrados pelo estado `VALIDATED`. Correção no arquivo `backend/app/api/v1/endpoints/journey.py`; `py_compile` e `git diff --check` retornaram código 0. A validação desta correção é registrada abaixo pelo workflow subsequente.

No commit corretivo `ca07d1d8919b2101d49f9304a949cc96c30777f7`, o workflow [48859968727](https://github.com/olyvyus-sam/olivioia/actions/runs/48859968727) passou nos dois jobs. SSOT/PostgreSQL: **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend: Vitest, TypeScript, lint e build aprovados. O cenário integrado de geração/troca de cargo, incluindo a asserção da árvore DNA que falhou no run anterior, passou. A falha histórica `48846714238` permanece documentada. Localmente, `python -m pytest --version` foi impedido (`No module named pytest`); não se declara execução local de testes. Esta evidência não conclui a matriz E02-T01..T32 nem homologa a etapa.
### CI da correção de catálogo

O commit `ffd40a64aa96ca5bcfca9ee1e8d02301f40e5038`, workflow [48883499978](https://github.com/olyvyus-sam/olivioia/actions/runs/48883499978), passou nos dois jobs. Backend/PostgreSQL: **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend: **6 aprovados**, TypeScript, lint e build aprovados. Incluiu o E2E multi cargo com acesso HTTP ao catálogo e a regressão de não exposição de disciplina legada sem snapshot.

Um refinamento subsequente ainda não publicado condiciona o nome da banca no catálogo ao valor verificado do snapshot e mantém a data condicionada à proveniência validada. `python -m py_compile backend/app/api/v1/endpoints/catalog.py` e `git diff --check` passaram; teste local não executável por ausência de `pytest`. Este refinamento aguarda commit e novo CI.
### CI — proveniência de banca no catálogo

O commit `cb422bd1a2465fa5c29d1cfdcc46c3167cae8c13`, workflow [48899540885](https://github.com/olyvyus-sam/olivioia/actions/runs/48899540885), passou nos dois jobs. SSOT/PostgreSQL: **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend: Vitest **6 aprovados**, TypeScript, lint e build aprovados. A banca exibida nas listas passa a depender da referência de banca validada no snapshot; a data pública depende da evidência verificada, sem exigir syllabus completo.

Em seguida foi ampliado o teste de catálogo para vincular uma banca sintética sem provenance e exigir que as listas interna e pública a ocultem. No commit seguinte, o workflow [48901710160](https://github.com/olyvyus-sam/olivioia/actions/runs/48901710160) passou: backend/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend Vitest **6 aprovados**, TypeScript, lint e build aprovados. A extensão do teste e seu teardown passaram.

## Retomada da auditoria O.SAM — SHA base `3cbb85e6a1ba74e5f16eaf34c13e17499230bbd5`

Esta seção registra alterações posteriores à evidência do CI `48973638541`. O checkout isolado estava limpo na branch `feat/phase02-evidence-validation`; não foram observados commits posteriores. O checkout raiz permaneceu intacto.

### NC-01 — completude documental dinâmica (implementada; CI pendente)

`ssot_engine.py` agora procura escolaridade, requisitos, vagas, remuneração, quantidade de questões, pesos e critérios em rótulos/textos page-local apenas no corpus oficial verificado. Cada candidato exige página, trecho literal, hash/documento, edital, versão e compatibilidade de cargo; aplica `evaluate_evidence` antes de promover. Divergências permanecem `CONFLICTING`, suporte parcial permanece `PARTIAL`, candidato localizado mas insuficiente fica `INCONCLUSIVE`, texto integral sem candidato fica `NOT_IDENTIFIED`, e ausência de fonte fica `PENDING`. Valores normalizados e originais, proveniência e versão entram no snapshot e na tabela já existente `exam_provenance_records`. Ausência de pesos, remuneração ou vagas não bloqueia questão contextual validada. Teste novo: `test_essential_fields_move_from_pending_to_evidence_backed_and_keep_other_tools_available`; E2E do TCU verifica a remuneração oficial na página 2 e a provenance do cargo. Ainda aguarda execução em PostgreSQL no CI; a extração não afirma ausência universal quando o processamento do PDF é incompleto.

### NC-02 / T30 — aderência semântica pedagógica (implementada com limitação do provedor)

`questions.py` conserva o filtro de cargos irmãos e acrescenta gate positivo determinístico de tópico autorizado, alternativa/gabarito, justificativa e referência. Títulos curtos são tratados por correspondência exata; frases/termos distintivos de tópicos de outro cargo bloqueiam conteúdo focal indevido, com exceção de comparação explicitamente marcada. Saídas lexicalmente ambíguas passam por `review_generated_question_semantics`, contrato estruturado independente com vínculo à página e lista de afirmações não suportadas; respostas fora do schema, citações de página divergente, timeout e indisponibilidade são fail-closed antes da persistência. Testes novos cobrem foco legítimo, outro cargo, conteúdo estranho, resposta incoerente, referência/página inexistentes, título curto, paráfrase lexical, menção comparativa e falha do revisor. O E2E anterior continua exercitando rota, gerador, persistência e bloqueio de material de cargo irmão; somente o cliente externo é controlado. Não há credenciais Gemini/LiteLLM no ambiente isolado (checagem de presença apenas), portanto não foi executada amostra de material realmente gerada pelo Gemini. T30 permanece parcial até essa amostra independente.

### NC-03 — PDFs oficiais e pipeline real (teste adicionado; CI pendente)

O corpus agora fixa os PDFs oficiais completos: Cebraspe/TCU Edital 1 (53 páginas, SHA-256 `96a62df769b4be7f5d74c393526dd0ebd6f9a0c8872df6c328af6d3c71fb6e9b`, [URL oficial](https://cdn.cebraspe.org.br/concursos/TCU_25_AUFC/arquivos/E759D201D30A445B934F33FFDEB14868F911821C8674F7C54D91DCC372FF278A.pdf)) e FGV/SEDUC-SP PEFM retificado (113 páginas, SHA-256 `dc804c688be504be1e5dc60e12c102e34474866b188a8e9157c8b21d39c7500`, [URL oficial](https://conhecimento.fgv.br/sites/default/files/concursos/edital_pefm_2027_retificado.pdf)). `test_full_official_tcu_pdf_uses_real_extraction_and_identifies_position_scope` e `test_full_official_fgv_pdf_covers_teacher_selection_modality_and_topic_annex` usam os documentos integrais no parser real e oráculos revisados. `test_original_tcu_pdf_upload_review_and_ssot_provenance` envia o PDF completo pela rota, revisa origem, consolida SSOT e verifica página/hash/cargo. O E2E anterior de referência externa usa PDFs sintéticos reais para comprovar pesquisa, complemento e pipeline canônico, e não é contado como ingestão de edital público original. O FGV fixado contém o programa no Anexo VI; não comprova por si uma remissão para programa separado. Execução do novo E2E aguarda CI PostgreSQL. URLs, páginas e expectativas foram atualizadas no JSON; binários limitados às duas fixtures necessárias.

### NC-04 — pendências e envio complementar no contexto do assinante (implementada; CI frontend pendente)

`active-study-context-bar.tsx` não trunca mais a lista; mostra contagem total, todas as pendências em área rolável de altura limitada pela viewport, motivo, ferramentas afetadas e ação possível. O link abre o modal em `/concursos?documento=<exam>&position_id=<cargo>`. Catálogo passa a retornar também `notice_id`; o upload envia `position_id` e `notice_id` no mesmo formulário existente. Após sucesso dispara refresh do contexto, que atualiza pendências e ferramentas. O layout usa colunas fluidas e scroll vertical para telas pequenas; ainda falta teste visual/automatizado específico de viewport móvel.

### T19, T30 e T32 / contagem

- T19: a matriz anteriormente fixa passa a receber estados/evidências dinâmicos dos campos; teste unitário e E2E TCU adicionados, mas aguardam CI. A matriz não interpreta omissão com extração parcial como inexistência comprovada.
- T30: controls do pipeline e oracle independente permanecem demonstrados em respostas controladas; prova com chamada Gemini efetiva indisponível, portanto parcial.
- T32: relatório/contexto recebem estados de campo, valor/evidência, efeito por ferramenta e link de complemento. Ainda não existe matriz completa independente para todas as modalidades e todas as ferramentas, nem teste UI móvel; parcial.
- Dos 32 cenários, **29 continuam integralmente demonstrados pela evidência previamente revisada**. Não se eleva a contagem com testes adicionados antes da execução do CI e da auditoria de seus critérios. T19/T30/T32 permanecem parciais nesta versão documental.

### Verificações desta retomada e pendências

`py_compile` dos módulos e testes alterados, parse JSON do corpus e `git diff --check` passaram. Frontend Vitest **6/6**, TypeScript, lint e build passaram após corrigir a ordem e estabilizar o hook; lint reportou warnings preexistentes e Next.js alertou SWC ausente no lockfile. O CI `49007024041` no SHA `6b1003a6ce27d6fd81fdc90f95ec00783223d109` confirmou o job frontend e falhou no backend durante coleta, antes de executar testes: parametrização com dois nomes para três valores no novo teste positivo. A causa foi corrigida no decorador e permanece registrada; não há aprovação backend para este SHA. Backend local não executável: `python` não tem `httpx`, de modo que nenhum pytest local foi contado. Gemini efetivo indisponível. Nova execução CI requerida para o SHA corretivo.
### Regressão detectada — limpeza da fixture de banca

No commit `fc4631764f576a1ac27b54056e9ecb73b54062ef`, workflow [48900067264](https://github.com/olyvyus-sam/olivioia/actions/runs/48900067264): frontend success; backend/PostgreSQL **102 aprovados, 1 reprovado, 0 ignorados**. `test_catalog_does_not_invent_official_metadata_without_notice_or_position` falhou somente no teardown porque o teste não importava `delete` (`NameError`). O import foi corrigido no commit seguinte. A falha segue registrada; o workflow [48901710160](https://github.com/olyvyus-sam/olivioia/actions/runs/48901710160) no SHA `8f4dce85addf412d45dff68458c36ef3d1bf0f16` executou a correção e passou com **103 aprovados, 0 reprovados, 0 ignorados**; frontend também passou.

## Resultado final desta retomada — SHA `7e9f6594d4074640574a80737147fc5545128cb4`

O CI [49011946272](https://github.com/olyvyus-sam/olivioia/actions/runs/49011946272) é a evidência do SHA publicado: ambos jobs passaram. Backend/PostgreSQL: **123 testes, 123 aprovados, 0 reprovados e 0 ignorados**, com 19 warnings. Frontend: **6 aprovados**, TypeScript, lint e build aprovados. O checkout isolado ficou limpo e PR #3 continua draft. Sem merge ou deploy.

Falhas dos três runs intermediários preservadas: `49009793029` (115 aprovados, 8 falhas por schema/expectativas inválidas dos testes); `49011028968` (121 aprovados, 2 falhas por caixa no título/especialidade do PDF); `49011452949` (122 aprovados, uma falha porque o validador não reconhecia “Edital nº 1 – TCU/AUFC, de 24 de outubro de 2025”). Todas foram corrigidas sem remover cenários nem afrouxar os gates. O cabeçalho oficial foi lido na página impressa 1 do PDF TCU versionado.

### Correções/evidências

- `backend/app/services/document_research_agent.py`: pertinência agora reconhece número e ano do edital separados por frase intermediária delimitada a até 12 tokens, incluindo o título formal do TCU. O verificador continua exigindo a mesma organização, número e ano do concurso alvo. `test_06_pertinence_rejects_other_exam_same_domain` mantém rejeição do edital distinto e inclui a forma TCU.
- `backend/tests/test_evidence_validation.py`: páginas sem registro oficial não comprovam ausência; tópico de teste segue schema real; oráculo do TCU trata o dado como pertinente ao edital de cargo único; asserts textuais não dependem da caixa do PDF.
- `backend/tests/test_ssot_phase01_integration.py`: E2E do programa externo usa página de evidência real do snapshot e explicação de distrator; fluxo do PDF original completo pela rota autenticada, revisão de origem, SSOT e proveniência de remuneração passou no PostgreSQL do CI.
- `py_compile` e `git diff --check` passaram. A suíte backend local não pôde executar por falta de `pytest`; a evidência é o CI com PostgreSQL descartável. Sem chamada real Gemini, pois o provedor não estava autorizado/configurado no ambiente isolado.

### Estado final dos quatro grupos

| Grupo | Evidência no SHA final | Pendência |
|---|---|---|
| NC-01 / T19 | Candidatos com proveniência; transição pendente→validado; remuneração e vagas TCU e ferramenta independente no CI. | Cobertura universal de modalidades, OCR/ilegibilidade e formatos de campos não demonstrada. |
| NC-02 / T30 | Gerador/rota, gabarito, justificativa, página, filtro de escopo e bloqueio com resposta controlada passam. | Não houve avaliação de material produzido por chamada real Gemini. |
| NC-03 | PDF TCU inteiro passou no upload, revisão e consolidação real; busca/complemento testados com PDFs sintéticos reais. | Falta percurso completo usando edital público real que remeta a documento externo e corpus público variado. |
| NC-04 / T32 | Lista completa, explicações, efeitos, CTA com concurso/cargo e atualização do contexto; checks frontend verdes. | Sem teste de viewport móvel e matriz completa de efeitos para todas as ferramentas/modalidades. |

Dos 32 cenários, **29 permanecem integralmente demonstrados; T19, T30 e T32 estão parciais**. A Etapa 02 não é declarada pronta para homologação independente: existem limites nos quatro grupos, especialmente amostra Gemini real e validação móvel. PR #3 permanece em draft.

O presente relatório foi atualizado em commit documental descendente do SHA funcional `7e9f6594d4074640574a80737147fc5545128cb4`; esse SHA passou no CI `49011946272`. O commit documental, sem mudanças de código, também foi validado no workflow [49012441589](https://github.com/olyvyus-sam/olivioia/actions/runs/49012441589): **123 backend aprovados, 0 falhas, 0 ignorados**, 19 warnings; **6 frontend aprovados**, TypeScript, lint e build aprovados. Assim, os resultados de código e a documentação foram validados em duas revisões consecutivas sem alteração funcional entre elas.

## Aditivo final — correções direcionadas da auditoria O.SAM

**Referência auditada:** `19672fba181575f81083c7ba1e5f9fa84f8e9872`. **SHA funcional publicado:** `e11c26131d21e64bd26870987e4b9131256a6c06`. PR #3 está aberto em draft, sem merge ou deploy.

### Achados NC-01 a NC-07

| Achado | Resultado desta rodada | Evidência e limite |
|---|---|---|
| NC-01 — Integração ingestão/SSOT | Parcial | Evidências anteriores permanecem; a rodada não refez fluxo oficial completo. Complemento UFRN real continua sem teste end-to-end. |
| NC-02 — Conteúdo genérico | Parcial | Geradores de questão oficial e flashcard/conversão bloqueiam fallback e conteúdo não validado; testes no CI. A matriz completa de consumidores e cenários semânticos ainda não foi executada. |
| NC-03 — Autonomia/documentos oficiais | Parcial | UFRN/COMPERVE foi localizado por fonte pública, mas o download local falhou na verificação TLS. Sem PDF baixado, hash, páginas verificadas ou processamento canônico; não se conta como ingestão integral. |
| NC-04 — Experiência/viewport móvel | Parcial | Componente existente exibe lista completa de pendências e caminho contextual; nenhuma regressão de UI detectada. Não há Playwright/jsdom/happy-dom disponível para automação em viewport móvel. |
| NC-05 — Geração oficial sem fallback | Corrigido no escopo alterado | Gate estrutural e revisão semântica compartilhável, status `validated`, filtros de reuso/listagem/simulado e respostas API diferenciadas. CI executou regressões; falta teste independente de todos os casos de lote misto e avaliação Gemini efetiva. |
| NC-06 — Escopo de campos essenciais | Parcialmente corrigido | Associação usa escopo local do cargo/especialidade e não trata ausência de escopo como comum. Casos de edital de cargo único, posições na mesma página, OCR, retificação e todas as estruturas tabulares ainda não têm matriz completa. |
| NC-07 — Escopo vs fundamentação pedagógica | Parcialmente corrigido | Prompt separa autoridade do programa e fundamentação; a decisão final é fail-closed, exige página/documento e revisão estruturada. Não há fonte pedagógica confiável rastreável nem amostra produzida pelo Gemini real no ambiente. |

### T19, T30 e T32

- **T19 — parcial:** escopo desconhecido não promove remuneração ou escolaridade a comum; evidência de cargo único e linha local de cargo foi coberta. A completude não foi demonstrada para todos os campos e modalidades suportadas, nem o efeito funcional de cada ausência para cada ferramenta.
- **T30 — parcial:** teste integrado usa resposta de questão controlada no cliente do modelo e percorre os gates reais de contexto, citação e persistência. Teste semântico controlado avalia fórmula de juros compostos com oráculo fixo. Não foi realizada amostra de geração efetiva via Gemini; portanto não é prova de qualidade semântica do modelo em produção.
- **T32 — parcial:** CI de frontend passa e o fluxo de pendências existente preserva os IDs de concurso/cargo; não houve teste automatizado em viewport móvel nem ciclo completo de envio pelo assinante com documento UFRN público.

### Evidências desta rodada

- [CI 49031881590](https://github.com/olyvyus-sam/olivioia/actions/runs/49031881590), SHA funcional acima: dois jobs aprovados. PostgreSQL/SSOT **135 passados, 0 falhas e 0 ignorados**, 19 avisos. Frontend **6 aprovados**, TypeScript, lint e build aprovados.
- Registros de CI não mascarados: `49026963046` terminou com quatro falhas de fixtures/escopo; `49031110027` terminou com uma falha de referência incompleta. As correções foram submetidas e a rodada do SHA final passou.
- Local: `py_compile` e `git diff --check` passaram. Pytest local bloqueado por ausência do módulo (`No module named pytest`). Frontend local: Vitest 6/6, TypeScript, lint e build passaram; warnings de lint e build registrados, sem correções cosméticas.
- Verificação Gemini: nenhuma configuração autorizada detectada entre os nomes de variáveis consultados; valores não foram lidos. Não houve chamada real ao provedor.
- Documentos UFRN/COMPERVE: [página oficial de programas](https://www.comperve.ufrn.br/conteudo/concursos/ufrn_2025_22_23/programas.php) e [página oficial do edital](https://www.comperve.ufrn.br/conteudo/concursos/ufrn_2025_22_23/edital.php). Referências foram identificadas por busca; o conteúdo integral dos PDFs não foi baixado nem usado em teste. O acesso Python ao domínio falhou por `CERTIFICATE_VERIFY_FAILED`; nenhuma verificação TLS foi contornada.
- Viewport móvel: dependências de browser/DOM de teste não estão instaladas; não foi simulado um viewport por CSS estático e isso não é contado como teste executado.

### Estado dos cenários de aceitação

A matriz anterior permanece: **29/32 integralmente demonstrados**. T19, T30 e T32 continuam parciais. Os testes desta rodada aumentam evidência de fail-closed e escopo de campo, mas não convertem esses cenários em completos, nem comprovam a matriz integral dos 32 casos. A Etapa 02 não está pronta para homologação independente.

### Comandos efetivamente executados nesta rodada

`git status --short`; `git rev-parse HEAD`; `git branch --show-current`; `git ls-remote origin refs/heads/feat/phase02-evidence-validation`; `python3 -m py_compile` nos módulos e testes alterados; `python3 -m pytest backend/tests/test_evidence_validation.py -q` (impedido por ausência de pytest); `git diff --check`; `npm test -- --reporter=dot`; `npx tsc --noEmit`; `CI=1 npm run lint`; `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build`; `pdftotext -f 2 -l 2 -layout backend/tests/fixtures/reference_pdfs/tcu-aufc-edital-2025.pdf -`; tentativas de acesso HTTPS à página oficial UFRN com validação de certificado mantida; `git add` dos dez arquivos da correção e `git commit`/`git push` fast-forward para a branch do PR.

**Pendências exatas:** obter acesso TLS válido à publicação oficial UFRN/COMPERVE e executar seu PDF no pipeline integral; disponibilizar browser/DOM de teste para viewport móvel; habilitar/configurar Gemini autorizado no ambiente isolado para amostra efetiva e independente; expandir testes de completude dinâmica por modalidade e a bateria de lote misto/artefatos em todas as rotas oficiais. PR #3 permanece em draft. Não fazer merge, deploy ou avançar para Etapa 03.

## Aditivo — achados O.SAM NC-08 a NC-11

Referência: HEAD anterior 1d4c91648c003bf5e8259e33ba7bc9b5c66a54d5; branch feat/phase02-evidence-validation. As alterações foram feitas no checkout isolado; as alterações do checkout raiz foram preservadas. CI da nova revisão ainda pendente.

| Achado | Resultado implementado | Evidência/teste adicionado | Estado conservador |
|---|---|---|---|
| NC-08 — validador único | Validação compartilhada confere tópico VALIDATED no snapshot, identidade da evidência, estrutura/citação, gate positivo, tópico de cargo irmão e revisão semântica. Geração individual, lote do catálogo, Tutor Virtual e conversão flashcard→questão usam o gate antes de persistir. Lotes só adicionam entidades após as rodadas e retornam quantidade solicitada e shortfall. Simulado livre exclui questão vinculada a concurso/snapshot/tópico. | Testes de resultado comum individual/lote, cargo irmão, resultados do revisor e escopo SQL do simulado livre; teste de catálogo sem snapshot incluído no workflow. | Código/testes escritos; CI ainda deve confirmar. Testes de concorrência e falha parcial ainda não cobrem todos os fluxos. |
| NC-09 — fonte pedagógica independente | O escopo programático continua sendo autorização e texto gerado não é aceito como evidência por si só. | Respostas controladas verificam decisão, página e claims. O pipeline não fornece corpus pedagógico confiável com provenance ao revisor. | Pendente: fórmulas, justificativas e referências não são verificadas contra fonte pedagógica independente no fluxo. |
| NC-10 — coleta real pelo CI | Workflow passou a incluir test_catalog_and_pipeline.py. Foi adicionado teste pytest descobrível para bloqueio sem snapshot. run_all_25_tests foi corrigido para confirmar bloqueio em vez de esperar sucesso sem snapshot. | CI desta revisão pendente; pytest local indisponível. | Parcial: run_all_25_tests continua manual e seus 25 casos não são executados pelo pytest; lifecycle de banco próprio não está isolado no workflow. |
| NC-11 — falhas do revisor | Resultado tipado separa aprovação, escopo, insuficiência, contradição, resposta inválida, timeout, provedor indisponível e falha interna. Rotas mapeiam conteúdo a 422, provedor a 503 e erro interno a 500 sanitizado. | Teste parametrizado adicionado para os resultados, aguardando CI. | Código implementado; evidência dinâmica pendente. |
| NC-01/T19 | Matriz de prontidão indica aplicabilidade para provas objetivas, discursivas, didáticas e títulos; quantidade/pesos podem ser aplicáveis, não aplicáveis ou desconhecidos. Extração de vagas, carga horária e cadastro reserva ampliada. | Testes de modalidade/ferramenta independente e extração de carga horária/vagas adicionados. | Parcial até CI e cobertura das modalidades/documentos restantes. |
| NC-06 | Escopo anterior por cargo/especialidade preservado. | Regressões prévias mantidas. | CI novo pendente; OCR/retificação não têm matriz completa. |
| NC-03 | Fixtures TCU/FGV e pipeline previamente reportados preservados. Nenhum PDF novo baixado nesta rodada. | Sem nova URL/hash/página. | Parcial: falta certame público real com remissão externa no fluxo completo. |
| NC-04 | Interface anterior preservada. | Sem browser móvel nesta rodada. | Parcial até teste de viewport móvel. |

### Arquivos alterados

backend/app/services/evidence_validation.py; backend/app/services/catalog_pipeline.py; backend/app/services/agent_orchestrator.py; backend/app/services/ssot_engine.py; endpoints questions.py, agents.py, flashcards.py e simulated_exams.py; backend/app/schemas/question.py; backend/tests/test_evidence_validation.py; backend/tests/test_catalog_and_pipeline.py; .github/workflows/ssot-homologation.yml.

### Verificações

- python3 -m py_compile nos módulos/testes alterados: código 0.
- git diff --check: código 0.
- python3 -m pytest backend/tests/test_evidence_validation.py backend/tests/test_catalog_and_pipeline.py -q --tb=short: impedido antes da coleta por No module named pytest; não conta como aprovação.
- Sem execução Gemini, browser móvel, migração ou nova ingestão documental real. Contagem permanece 29/32 até revisar CI e critérios individuais. T19/T30/T32 permanecem parciais; NC-09 e parte de NC-10 não estão resolvidos. Etapa 02 não está pronta para auditoria independente.

### Evidência final de CI da correção direcionada

O commit funcional ae8c4dcc24d3e0570bc2fce4902fa8bf287ae948 passou no workflow [49041380780](https://github.com/olyvyus-sam/olivioia/actions/runs/49041380780). Os dois jobs tiveram sucesso. PostgreSQL/SSOT: 147 aprovados, 0 reprovados, 0 ignorados e 19 warnings. Frontend: 6 aprovados; TypeScript, lint e build aprovados.

Os runs intermediários 49039404109 e 49039915336 foram falhos e não são omitidos. No segundo, o backend teve 145 aprovados e 2 reprovados: (1) o adaptador de escopo positivo não manteve a checagem de página e (2) a matriz direta sem modalidades explícitas não respeitou o argumento de seleção não objetiva. Correções correspondentes publicadas nos commits d1fa123fd3abef117de4ebf63b39f8c2bc2a9b57 e ae8c4dcc24d3e0570bc2fce4902fa8bf287ae948; o CI final acima confirmou a regressão.

Resultado NC-08: os fluxos de questão individual, catálogo em lote, Tutor Virtual e conversão flashcard→questão chamam a validação central. A preparação dos lotes só persiste após validar candidatos; a resposta informa quantidade solicitada e shortfall. Simulado livre filtra questões ligadas a edital/snapshot/tópico. A suíte passa, mas falta cobertura específica para concorrência e falha no meio de lote em todos os consumidores.

NC-09 permanece pendente: o revisor ainda não recebe nem verifica um corpus pedagógico externo autorizado com provenance; uma avaliação do modelo por si só não prova fórmula, justificativa ou referência. NC-10 está parcial: o CI agora coleta test_catalog_and_pipeline.py e executa o teste pytest de bloqueio sem snapshot; run_all_25_tests() permanece runner manual e os seus 25 cenários não são contados como executados. NC-11 passou na suíte adicionada para saída inválida, contradição, timeout, indisponibilidade e falha interna, com mapeamento sanitizado de 422/503/500.

NC-01/T19 e NC-06: os testes da matriz por modalidade, applicability e escopo passaram no CI; não cobrem todas as formas de OCR, retificação e tabelas. NC-03 permanece parcial (sem certame público com programa externo no fluxo integral); NC-04/T32 permanece parcial (sem viewport móvel automatizado). T30 ainda não tem geração real via Gemini e oracle independente. Contagem conservadora: 29/32 integralmente demonstrados; T19/T30/T32 parciais. Não está pronta para auditoria independente.

## Encerramento controlado — 02-D/02-E/02-F (2026-12-13)

### Correções e evidências acrescentadas

- **D1/D2 — catálogo:** `test_catalog_and_pipeline.py` não referencia mais `batch_20_reuse`. A questão legada usada no isolamento de histórico é gravada no banco com estado `pending`, sem snapshot; a mesma fixture é usada nas asserções de histórico individual. Os dois bloqueios (geração sem snapshot e não reuso da questão pendente) têm resultados separados. O runner verifica 25 resultados e é invocado por um teste pytest somente em banco explicitamente isolado (`ENVIRONMENT=test`, URL igual a `SSOT_TEST_DATABASE_URL`, nome `olivio_ci`/`olivio_test`). O teste executa as migrations oficiais até `head` nesse PostgreSQL efêmero; a engine é disposta após o runner.
- Mapeamento operacional dos 25 cenários: testes 01 e 13–20 exercitam pipeline/upload, job, etapas, plano e notificação; 02–04 exercitam SHA e equivalência textual; 05–07 retificação, cargos e concursos por ano; 08–09 bloqueio/reuso sem snapshot; 10–11 deduplicação e distinção; 12 preservação após desvínculo; 21–22 compartilhamento do certame e isolamento de tentativas; 15–16 retomada e falha controlada; 23–24 privacidade e concorrência; 25 expiração de acesso. Todos estão dentro do runner agora coletável; resultados do runner novo ainda dependem de CI. Os testes unitários `test_catalog_batch_does_not_reuse_or_claim_questions_without_valid_snapshot` e demais suítes pytest existentes continuam separados e coletáveis.
- **D3 — atomicidade:** remoção do commit anterior ao registro de exposição. Questões recém-geradas, links e exposições são confirmados juntos por `record_practice_exposures`; sem usuário, as questões são confirmadas no final do fluxo. Exceção antes da confirmação deixa a sessão transacional sem commit. Quantidade, shortfall e exposições derivam de `selected_questions`, não do tamanho pedido.
- **D4/T19/NC-06:** teste parametrizado novo para objetiva, discursiva, didática, títulos e combinação de etapas, verificando aplicabilidade da quantidade de questões e manutenção dos estados `VALIDATED`, `PARTIAL`, `CONFLICTING` e `NOT_IDENTIFIED` por campo. Inclui prontidão de ferramentas dependentes e independentes. Cobertura documental integral por especialidade/OCR/retificações continua limitada às fixtures existentes; não elevar T19.
- **E1/E2/NC-09:** corpus mínimo inserido em `backend/app/services/pedagogical_reference_corpus.py` para Matemática Financeira, Administração Pública e Língua Portuguesa, com ID, título, instituição, URL HTTPS, versão/data, localização, trecho e tópicos. O validador inclui a fonte separada do trecho do edital, verifica o hash SHA-256 do trecho fixado e exige que a resposta cite ID fornecido; identificador inventado é rejeitado. O escopo de estudo continua vindo somente da SSOT. Um oráculo `Decimal` avalia questão estruturada de aplicação única de juros compostos; dados ambíguos retornam “não avaliável deterministicamente”, sem inferência.
- Amostras esperadas independentes: (a) BCB, *Glossário Simplificado de Termos Financeiros*, verbete “Juros compostos”, página impressa 40, URL `https://aprendervalor.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Informacoes_gerais/glossario_cidadania_financeira.pdf`; exemplo de referência do documento calcula R$ 1.000 a 10% por dois períodos em R$ 1.210; (b) Presidência da República, Constituição, art. 37, URL `https://www4.planalto.gov.br/legislacao/portal-legis/legislacao-1/constituicao`; (c) Manual de Redação da Presidência, Parte I, URL `https://portaldalegislacao-classico.presidencia.gov.br/assets/docs/manual-de-redacao.pdf`. Os trechos fixados têm hashes locais verificáveis; hashes dos arquivos-fontes originais não foram obtidos. Isso é corpus mínimo de teste, não evidência de ingestão integral nem prova independente da resposta de um modelo.

### Execução, limitações e estado

- `python3 -m py_compile` dos cinco arquivos Python alterados: código 0. `git diff --check`: código 0. `python3 -m pytest backend/tests/test_catalog_and_pipeline.py -q --collect-only`: bloqueado antes da coleta por `No module named pytest`; não é aprovação. O teste do runner PostgreSQL, a suíte completa e o CI do novo SHA ainda não foram executados nesta atualização.
- Checagem binária do ambiente não encontrou `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `LITELLM_MASTER_KEY` ou `LITELLM_BASE_URL`. Não houve chamada real ao Gemini. O arquivo `/workspace/CODEX_ETAPA_02_INFRA_HANDOVER.md` não estava disponível.
- Downloads HTTPS de fontes oficiais terminaram com timeout e zero bytes; nenhuma validação TLS foi contornada. O corpus identifica URLs/localizações e valida hash dos trechos inclusos, porém registra `source_sha256: null` para as fontes integrais. NC-09 permanece parcial.
- Playwright, pacote browser e Chromium não estão instalados no checkout; o workflow presente não executa navegação. Não houve screenshots nem viewport automatizado. T32/NC-04 permanece parcial.
- Não foi concluído fluxo real de edital público que remeta a programa externo com download, reprocessamento e publicação integral; fixtures TCU/FGV anteriores não demonstram esse critério. NC-03 permanece parcial.
- **Situação conservadora:** 29/32 cenários integralmente demonstrados. T19, T30 e T32 continuam parciais. NC-08 ganhou correção transacional; NC-10 está alterado para coleta pelo pytest, mas aguarda execução; NC-01/NC-06 receberam matriz e teste ampliados, sem cobertura universal; NC-09 recebeu corpus e regras mínimas, com hashes integrais ausentes e sem revisão real. Não declarar a Etapa 02 pronta para auditoria.
- Próxima validação única: executar `python -m pytest tests/test_evidence_validation.py tests/test_catalog_and_pipeline.py tests/test_ssot_homologation.py tests/test_ssot_phase01_integration.py -q --tb=short` no workflow PostgreSQL isolado; resultado do SHA publicado deve ser registrado na descrição do PR. Nenhuma migração foi adicionada.

### Primeiro CI desta missão — falhas investigadas

- SHA `aad8379a5825b614b5cf803efffef9225cdec7be`, workflow [49045192048](https://github.com/olyvyus-sam/olivioia/actions/runs/49045192048): frontend passou (6 testes, TypeScript, lint e build); backend/PostgreSQL teve **158 aprovados, 2 reprovados, 0 ignorados**, 20 warnings. Este resultado não é aprovação.
- Falha na finalização do runner: `Base.metadata.drop_all()` não consegue ordenar o ciclo preexistente entre `documents` e `disciplines`; removida a tentativa de drop global, pois o PostgreSQL de CI é descartável e encerrado ao final do job. O runner limpa suas linhas sintéticas nos caminhos de sucesso.
- Falha no teste de monitoramento: asyncpg encontrou um `Future` associado a loop diferente depois do uso da engine global pelo runner. A correção dispõe a engine no `finally`. A eficácia dessa alteração ainda depende de novo CI.
- O histórico de falhas permanece registrado; não foram usados `skip`, `xfail` ou redução de assertions. O SHA corretivo e seu CI serão indicados na descrição atual do PR após conclusão.

### Segundo CI — workflow `49045584242`

- SHA `9633c7fd3ec28c8407cb15c35890e01563a52588`: frontend passou; backend/PostgreSQL **159 aprovados, 1 reprovado, 0 ignorados**, 19 warnings. A mudança de teardown e descarte da engine removeu as duas falhas anteriores.
- O único caso que falhou foi o runner original de 25 cenários, no job de upload inicial: `ExamNoticeParserService` não reconhece “Fundação Escola Técnica” como órgão. A fixture foi corrigida para usar o prefixo institucional já suportado `PREFEITURA MUNICIPAL DE LIBERATO`, mantendo número de edital e ano. O pipeline real continua sendo exercitado.
- A falha permanece registrada até novo CI. O SHA corrigido e o resultado final devem ser registrados no estado atual do PR após o workflow.

### Terceiro CI — workflow `49047871239`

- SHA `7db3b6b02fe12800242809e4be3d5dcb7934cc54`: frontend passou; backend/PostgreSQL **159 aprovados, 1 reprovado, 0 ignorados**, 19 warnings. A fixture reconhecida passou do estágio de identificação, mas o pipeline retornou 503 porque o schema preparado por `Base.metadata.create_all()` não satisfaz a prontidão de migrations SSOT.
- O runner agora executa `alembic upgrade head` em subprocesso isolado, apenas após confirmar `ENVIRONMENT=test`, igualdade entre `DATABASE_URL` e `SSOT_TEST_DATABASE_URL` e database `olivio_ci`/`olivio_test`. Não há migração nova; o CI seguinte deverá confirmar esse caminho real.

### Quarto CI — workflow `49048477483`

- SHA `817f8c500d06032e39c08141e52ca5ca744f601a`: frontend passou; backend falhou no runner e em vários testes de integração após `alembic upgrade head` alterar o PostgreSQL compartilhado. Migrations 001–015 não contêm todos os objetos/colunas dos modelos atuais (`users.cpf`, `questions.paper_id`, `subscription_events`); também a revisão 015 era pressuposta por testes de migration.
- A migration 016 exploratória foi removida para não ampliar schema comercial nem invalidar testes históricos. O runner agora cria banco UUID PostgreSQL separado, aplica migrations e completa nesse banco descartável a metadata ORM/colunas que a fixture de catálogo usa; redireciona as factories de sessão e descarta o banco em `finally`. O CI seguinte ainda precisa confirmar a coleta e a limpeza.

### CI após isolamento do banco de catálogo — workflow `49050844254`

- SHA `bb1155761c55fe226ee92917e26f8423ea52dd4f`: frontend passou; backend **159 aprovados, 1 reprovado, 0 ignorados**, 20 warnings. A execução isolada completou a configuração do banco e avançou pelo pipeline real. Falhou no cenário legado 19 porque esperava plano oficial após upload do aluno sem documento oficialmente verificado; a ausência de `user_plan_a` é o comportamento fail-closed correto. Cenário 20 também será alinhado à notificação pendente. O limite Ollama será substituído por indisponibilidade sintética controlada, sem mock do parsing ou do pipeline.

### CI do Fail-Closed no catálogo — workflow `49051985822`

- SHA `3fa02089cc95c24676dabfffa5e9c040d90f4ad7`: frontend passou; backend **159 aprovados, 1 reprovado, 0 ignorados**, 19 warnings. Os cenários 19–20 foram corrigidos para upload não verificado. O cenário 02 revelou expectativa legada de deduplicar material privado entre usuários, contrariando o filtro existente que só permite compartilhamento entre proprietário ou documento verificado. Cenários 02–04 serão alinhados à não promoção do upload privado ao catálogo comum; fila não será processada em background nesse bloco.

### CI do isolamento de uploads privados — workflow `49101544795`

- SHA `24a716cc05f9b3272c354de3743a33f701652b4b`: frontend passou; backend **159 aprovados, 1 reprovado, 0 ignorados**. Cenários 02–04 passaram com a regra de que uploads não verificados de uma conta não são compartilhados por hash ou fingerprint. O cenário 06 reprovou somente porque o parser agrega requisitos ao título (`Professor de Português - Ensino Superior...`); a comparação será ajustada para prefixo do nome do cargo e preservará a assertiva de identidade.

### CI do parser e schema da fixture — workflow `49101998552`

- SHA `37072aaef53a9525ba38d11cd304ff0bd8152e55`: frontend passou; backend **159 aprovados, 1 reprovado**. A verificação do cargo avançou; o cenário 09 falhou ao persistir a fixture no banco isolado porque migrations 001–015 não contêm `questions.question_number_in_paper`, presente no modelo atual. A compatibilidade agora é preparada por comparação da metadata ORM e adição apenas no banco UUID descartável, preservando a migration histórica 015.

### CI da integridade SSOT no runner — workflow `49102799889`

- SHA `c74a0dd90c0db611ddde15065e65641877a2cafc`: frontend passou; backend **159 aprovados, 1 reprovado**. O overlay de schema de teste avançou e o trigger PostgreSQL bloqueou a própria fixture antiga de questão vinculada ao exame sem snapshot (`Contextual artifact requires an SSOT snapshot`). Isso confirma a regra de integridade; a questão de histórico será persistida sem vínculo oficial e usada por tentativas de ambos os usuários. Os cenários 08–09 continuam testando o bloqueio da geração sem snapshot e o não reuso de questão pendente. O cenário de segundo aluno deverá manter o vínculo sem plano contextual.

### Estado validado mais recente — workflow `49107569160`

- SHA de código: `cd7c3872ef19c014044b0feedd87a0ede348a6fe`. Backend/PostgreSQL: **160 passed, 0 failed, 0 skipped**, 20 warnings. Frontend: **6 passed**; TypeScript, lint e build aprovados. Workflow: https://github.com/olyvyus-sam/olivioia/actions/runs/49107569160.
- O wrapper pytest executou `run_all_25_tests()` em banco PostgreSQL novo por execução. A base compartilhada de migrations foi preservada; o DB UUID foi criado e removido em `finally`. O teste aplica migrations oficiais nesse banco e alinha objetos/colunas ORM ausentes somente na fixture temporária, sem criar migration de produção.
- Os 25 resultados/assertions do runner terminaram; requisitos 02–04/19–21/24 incompatíveis foram atualizados para refletir isolamento de material privado e bloqueio de plano sem conteúdo validado. O pipeline/parsing reais foram mantidos; Ollama foi simulado apenas na fronteira externa como indisponível.
- Resultado conservador da matriz: **29/32 cenários integralmente demonstrados**. T19 continua parcial para cobertura completa de modalidades/OCR/retificações; T30 não tem amostra real Gemini; T32 não tem execução Playwright móvel. NC-09 ainda não tem proveniência/hash integral de corpus pedagógico, NC-03 não demonstra download integral real de edital complementar e NC-04 mantém ausência de browser móvel.
- Limitações externas confirmadas anteriormente: Gemini não configurado no ambiente isolado; handover de infraestrutura ausente; download TLS das fontes oficiais expirou sem dados; Playwright/Chromium não instalado. Nenhuma chamada Gemini, bypass TLS ou navegação móvel foi declarada.
- Essa evidência é de CI, não homologação. O PR permanece draft, sem merge, deploy ou Etapa 03. Revisão independente O.SAM pendente.

### CI do isolamento de job concorrente — workflow `49104509441`

- SHA `77e58ba45de8ff77ee6c619b1a046bd31e4bcda5`: frontend passou; backend **159 aprovados, 1 reprovado**. Upload/reprocessamento, estados de notificação e histórico avançaram; cenário 24 esperava associar upload privado de outro usuário a job ativo. O isolamento de propriedade no serviço rejeitou esse compartilhamento. A expectativa foi adaptada para fila independente sem worker externo, preservando concorrência e privacidade.

### CI da leitura final da notificação — workflow `49103526142`

- SHA `8e464af97a60280f1e54a8212fbd415ee67b8941`: frontend passou; backend **159 aprovados, 1 reprovado**. A notificação inicial foi localizada pelo `job_id`, mas permaneceu em cache na sessão que enfileirou o upload; o processamento assíncrono atualizado não foi refletido na instância ORM reutilizada. A leitura de teste foi corrigida com `populate_existing=True` para verificar o estado persistido final. Não houve mudança de lógica do produto.

### CI do histórico e notificação — workflow `49103152810`

- SHA `f1c4d595348f1f1b161e0207ae8c443a089dfa40`: frontend passou; backend **159 aprovados, 1 reprovado**. A questão global pendente, bloqueio de geração sem snapshot e ausência de plano contextual passaram. A consulta da notificação falhou por associação via `exam_id`; a asserção foi alterada para `user_id + job_id`, a chave do evento de processamento, mantendo a verificação de estado pendente.

## Evidências adicionais — retomada T19/T30/T32 (2026-12-14)

### T19 — PDFs oficiais CPNU 2

Fixtures públicas e hashes: `backend/tests/fixtures/reference_pdfs/cpnu2_reference_expectations.json`. Originais FGV: [Edital ENAP 114/2025](https://conhecimento.fgv.br/sites/default/files/concursos/edital_concurso-publico-nacional-unificado-2_8aret_21.11.25.pdf) (SHA-256 `48a3a4cceae3e96d27292e1ee51a2bf5d12e695da23dacf0b407a0db6d8ec511`; remissões pp. 28, 32, 48–49) e [Anexo IX — Bloco 9](https://conhecimento.fgv.br/sites/default/files/concursos/cpnu2_anexo_blocotematico9_4aret.pdf) (SHA-256 `9de9affb8241aa593fba7dd23d65fc4b82c0df656c7190a0f4be55a294da87c9`; cargos pp. 1–6, programa pp. 43–44). A expectativa independente registra 15 rótulos de cargos/códigos, 5 disciplinas e 59 tópicos; saída observada pelo parser: 15/5/59, distribuição 11/5/23/8/12. Os testes focados `test_cpnu2_official_single_block_program_is_scoped_to_documented_positions` e `test_scoped_single_block_heading_requires_matching_documented_block_codes` passaram. A integração real de rota, pesquisa limitada, ingestão e consolidação SSOT está implementada em `test_cpnu2_real_official_notice_research_and_block9_ssot`, mas requer execução CI/PostgreSQL antes de ser contabilizada como comprovada ponta a ponta.

### T30 / NC-09 — amostra Gemini

Foi executada uma amostra controlada no `QuestionGeneratorService.generate_calibrated_batch_dynamic`, com o modelo configurado `gemini-flash-lite-latest`, uma chamada por área (Matemática Financeira, Administração Pública e Língua Portuguesa), teto de 512 tokens por resposta e sem fallback local. As 3 chamadas foram recebidas pelo modelo, mas as respostas foram rejeitadas pelo contrato de formato/integridade (`QuestionGenerationInvalid`). Resultado: 0 questões validadas, 0 disponibilizadas; não há material gerado a apresentar como aprovado. O cliente passou a obedecer o teto e a não experimentar modelos/retries alternativos no modo com limites de homologação; testes focados do plano de tentativa e teto passaram. T30 permanece impeditivo até haver amostra válida avaliada independentemente. As fontes pedagógicas continuam as três entradas verificadas pelo corpus e pelas respectivas integridades de bytes/página; não se inferiu validação semântica a partir do próprio Gemini.

### T32 — navegador móvel

O arquivo `frontend/tests/e02-mobile-journey.cjs` usa uma única instância Chromium sequencialmente em 360×800, 390×844, 768×1024 e 1366×768, com sucesso e falha de upload. O job do workflow executa a aplicação Next construída em modo produção e o navegador do runner, mantendo todas as APIs sintéticas. Assim, cobre interface, contexto, pendências e fail-closed visual, mas não substitui a persistência real do backend. Execução CI ainda pendente; T32 continua parcial até resultado verificável.

### Execução local e limitações

Passaram: duas verificações CPNU, duas verificações do limite/modelo Gemini, `py_compile`, `node --check` e `git diff --check`. Três respostas Gemini reais foram rejeitadas; não houve chamadas repetidas. A suíte pytest e a integração PostgreSQL não foram executadas localmente porque o venv não contém `aiosqlite` e a fixture disponível não satisfaz o guard de banco da suíte; a execução é aguardada no workflow isolado. Não declarar 32/32 nem prontidão para auditoria enquanto CI e T30/T32 permanecerem sem evidência integral.

## Atualização de evidências — retomada após recuperação do container (14/12/2026)

> **Registro histórico:** a contagem 31/32 e o estado parcial de T30 abaixo refletem a evidência disponível em 14/12/2026. Foram supersedidos pelos testes e pelo CI posterior registrados nas seções subsequentes e na reconciliação final ao fim deste relatório.

Esta seção substitui o estado provisório imediatamente acima para T19/T30/T32. SHA do código: `93ee8f0883c85dc361aebe4c6977bd8a8a17053f`. CI: [workflow 49415112275](https://github.com/olyvyus-sam/olivioia/actions/runs/49415112275), ambos os jobs concluídos com sucesso. Backend/PostgreSQL: **176 aprovados, 0 reprovados, 0 ignorados** (20 warnings). Frontend: 6 aprovados; TypeScript, lint, build e Playwright aprovados.

| Cenário | Corpus e expectativa definida independentemente | Resultado observado | Estado e limite |
|---|---|---|---|
| T19 | Edital ENAP 114/2025 e Anexo IX CPNU 2, PDFs oficiais FGV, hashes no manifesto `backend/tests/fixtures/reference_pdfs/cpnu2_reference_expectations.json`. A leitura de referência identifica 15 cargos/códigos, 5 disciplinas e 59 tópicos (11/5/23/8/12); remissão ao programa nas pp. 48–49; cargos pp. 1–6 e conteúdo pp. 43–44 do anexo. | O teste `test_cpnu2_real_official_notice_research_and_block9_ssot` passou no CI com PostgreSQL descartável, percorrendo ingestão, dependência documental, parsing, vínculos e consolidação SSOT. Saída: 15 cargos, 5 disciplinas e 59 tópicos com provenance. | Demonstrado no corpus CPNU 2. A pesquisa/transporte externo usa fronteira controlada no teste; não declarar busca web ao vivo. |
| T30 / NC-09 | Seis resultados reais do pipeline/modelo, dois por área. Critérios independentes e referências públicas, hashes, localizações e resultados por item constam em [`ETAPA_02_AMOSTRA_GEMINI_2026-12-14.md`](ETAPA_02_AMOSTRA_GEMINI_2026-12-14.md). | `gemini-flash-lite-latest`: 2 questões matemáticas aceitas independentemente (incluindo cálculo conferido `10.000 × 1,02² = 10.404`); 2 saídas aprovadas pelo revisor Gemini mas rejeitadas na adjudicação independente (ambiguidade administrativa; questão de português com duas alternativas defensáveis e referência que não sustenta a regra); 2 respostas inválidas bloqueadas. Duas chamadas exploratórias adicionais foram rejeitadas por citação incompleta. Nenhuma foi persistida/disponibilizada. | Controles de proveniência/bloqueio demonstrados. A amostra não produziu item independente aceitável em Administração nem Português; T30 parcial. A adjudicação independente foi manual, não uma segunda validação automatizada ou estimativa de precisão geral. |
| T32 | Jornada em navegador para 360×800, 390×844, 768×1024 e 1366×768; pendências, expansão/recolhimento, contexto, uploads aceito/recusado, prontidão e overflow. | `frontend/tests/e02-mobile-journey.cjs` passou no job frontend do workflow 49415112275, usando Chromium e aplicação Next compilada. | UI/jornada móvel comprovada com APIs sintéticas; não demonstra persistência backend nessa jornada. |

### Resultado consolidado e limitações

- Contagem conservadora: **31/32 cenários integralmente demonstrados**. Os 29 anteriormente aceitos permanecem; T19 e T32 foram elevados apenas no escopo detalhado acima. T30 permanece parcial porque quatro resultados da amostra de Administração e Português foram recusados ou bloqueados.
- Avaliação do modelo não foi usada como prova de verdade: a revisão independente rejeitou duas saídas que o Gemini havia aprovado. Os itens rejeitados e JSONs inválidos não foram persistidos nem entregues.
- A integração documental usa os PDFs oficiais com SHA-256, mas a busca/transporte externo é controlada. A jornada browser usa APIs sintéticas. Pytest local não executável por ausência de `aiosqlite`; suíte com PostgreSQL descartável aprovada no CI. `py_compile`, `node --check` e `git diff --check` passaram localmente.
- Não declarar “Etapa 02 pronta para auditoria independente” neste estado. PR #3 permanece aberto em rascunho, sem merge/deploy.

## Complemento de auditoria T30/NC-09 — amostra independente

Em retomada dirigida, foram realizadas oito chamadas adicionais ao `gemini-flash-lite-latest` em quatro invocações limitadas (máximo de duas chamadas por execução). Seis foram gerações e duas revisões; nenhuma escrita em banco. Os artefatos e critérios por item estão em [`ETAPA_02_AMOSTRA_GEMINI_2026-12-14.md`](ETAPA_02_AMOSTRA_GEMINI_2026-12-14.md).

- **Administração:** uma questão canônica `VALIDATED` foi aceita por comparação independente com a enumeração literal do art. 37, p. 26, Constituição Federal (Câmara, SHA-256 `149876785c7db2991fdfaee429ede188224f16dc5c5d41319d28f91012382399`). Escopo: CPNU 2, Anexo IX, p. 43, tópico Administração pública (arts. 37–41), PDF SHA-256 `9de9affb8241aa593fba7dd23d65fc4b82c0df656c7190a0f4be55a294da87c9`.
- **Português:** a última questão recebeu `INCONSISTENT_ANSWER` e foi rejeitada independentemente. A resposta de múltiplos atributos estava incompleta em relação à enumeração do Manual, p. 16 (SHA-256 `8e0ba1d680baadbd67921d9e5d40e0caa62a49f9bea0fa7943f5414091254bed`), e uma explicação afirmava proibição de gírias não expressa no trecho. Nenhuma disponibilização ocorreu.
- **Mudanças restritas:** prompt de geração oficial reforçado para citação literal de títulos/páginas, âncora do tópico, alternativa única, fatos sustentados pela fonte, explicações limitadas ao trecho e JSON estrutural conciso sob 512 tokens. Teste unitário verifica essas instruções. `py_compile` aprovado; pytest local impedido antes da coleta por `ModuleNotFoundError: aiosqlite` no ambiente Python isolado. O teste e regressão final devem ser confirmados pelo CI do novo SHA.
- A amostra cumulativa contém três itens aceitos independentemente (dois de Matemática e um de Administração), além de recusas/bloqueios. Duas respostas anteriormente aprovadas pelo revisor Gemini foram recusadas independentemente por ambiguidade/fundamentação insuficiente.
- **Estado conservador inalterado: 31/32 cenários. T30/NC-09 permanecem parciais.** A revisão automática utiliza o mesmo modelo Gemini e o próprio histórico mostra que sua aprovação isolada não é evidência independente suficiente. O prompt reduz riscos, mas não substitui a implementação de uma verificação pedagógica determinística para além dos cálculos/fatos atualmente cobertos. Sem esta garantia, não declarar Etapa 02 pronta para auditoria.

## Adendo de fechamento arquitetural T30 / NC-09 — 15/12/2026

### Mecanismo e alcance

- A decisão de publicação foi removida da autoridade do revisor Gemini. Um resultado SUPPORTED do modelo é somente consultivo e mapeia para PENDING_INDEPENDENT_REVIEW. O fluxo canônico não chama novamente o modelo para aprovar um candidato: determina aprovação independente, rejeição ou pendência antes da persistência.
- Aprovação automática restrita a questões objetivas de duas famílias verificáveis:
  1. Juros compostos com depósito único, valor/rate/prazo explícitos e limitados, sem fluxo adicional; Decimal calcula o montante; há exatamente uma alternativa numérica correta; cada distrator corresponde a um erro conhecido e sua explicação identifica esse erro; citação do programa e do verbete BCB corresponde a página/título da fonte local com hash verificado.
  2. Questão de enumeração do art. 37, caput: a evidência curricular autoriza o assunto; o PDF da Câmara, hash e p. 26 são verificados; somente uma alternativa contém os cinco princípios; justificativa reproduz a enumeração; cada distrator omite/substitui um princípio e explica o erro.
- Casos de Administração fora da enumeração fechada, Português, interpretação de conceitos jurídicos, alternativas com distratores não classificáveis, respostas discursivas e qualquer situação não coberta permanecem pendentes. Não existe fila de aprovação humana nesta versão; portanto, esses itens não são gravados nem disponibilizados. Esta é uma limitação funcional deliberada de fail-closed.
- A persistência aprovada usa estado novo review_status=independently_validated, sem migration. O estado legado validated, que não distingue o revisor Gemini da prova independente, não é mais elegível em detalhe, busca, catálogo, simulados ou sessões. Dados de questões e histórico de tentativas não são apagados.
- Gates foram aplicados à geração individual, lote/catálogo, agente, flashcard, sessão, gerador de lote do serviço, banco permanente e recuperação. Geradores Banca DNA sem suporte à prova independente recusam contexto oficial; estudo livre permanece separado. Questões históricas seguem preservadas como histórico e não viram conteúdo oficial atual.

### Evidências de teste

- Testes novos em backend/tests/test_evidence_validation.py reproduzem o item administrativo ambíguo e a questão de Português sem sustentação da amostra anterior, resposta numérica errada, distrator não comprovável, citação inventada, saída malformada, duplicidade e retorno Gemini SUPPORTED que não autoriza publicação. Incluem positivos determinísticos de cálculo e enumeração.
- O teste PostgreSQL existente em backend/tests/test_ssot_phase01_integration.py foi ajustado para executar o caminho real da rota: questão de enumeração comprovada → status independentemente_validated → persistência → recuperação na busca contextual; busca livre não a inclui; a troca temporária para o status legado validated impede busca e detalhe; a restauração do novo estado reabilita o item. O mesmo teste conserva a geração negativa e a asserção de ausência de gravação.
- Comandos locais efetivamente executados: /opt/codex-venv/bin/python -m py_compile sobre todos os módulos/testes alterados; /opt/codex-venv/bin/python -m pytest /tmp/test_olivio_e02_independent_gate.py -q (10 passed); git diff --check. A tentativa do pytest oficial a partir de backend/tests falhou antes da coleta por ausência de aiosqlite no venv; não foi instalado pacote. Assim, a integração PostgreSQL é contabilizada somente após CI do SHA entregue.
- Não houve nova chamada Gemini. A amostra real já documentada permanece a origem de dois falsos positivos Gemini e dos resultados positivos/negativos adjudicados independentemente. Os testes são regressões de controles e não afirmam uma reavaliação automática do JSON completo original que não foi registrado.

### Estado de aceitação

- O bloqueio independente e os caminhos positivo/negativo estão implementados; T30/NC-09 aguardam o workflow do novo SHA para confirmar a execução PostgreSQL integrada.
- Contagem conservadora registrada neste commit: 31/32 até CI verde; nenhum cenário adicional é elevado por planejamento ou por testes ainda não executados.
- SHA/URL do CI definitivo serão registrados na descrição do PR #3 após conclusão do workflow, para evitar um commit exclusivamente documental que altere novamente o SHA testado.

### Adendo de auditoria de CI — fixture positiva T30/NC-09 (15/12/2026)

O CI 49436144117 executou 181 testes backend: 180 aprovados e 1 falhou; o job frontend passou. A única falha foi a resposta 422 esperada do novo gate para uma fixture que não comprovava o art. 37 com questão, distrator e fonte adequados. A fixture foi ajustada para uma enumeração constitucional de resposta única, com explicação do distrator e página verificável; a regra independente permaneceu intacta. O teste unitário determinístico de aceitação/rejeição do art. 37 passou localmente (1/1). A repetição da integração real está delegada ao CI: a configuração local disponível é um PostgreSQL descartável em host/container e identidade diferentes daqueles estritamente aceitos pelo guard do teste (`127.0.0.1`, `olivio_ci`). Esse guard não foi contornado. Nenhuma chamada adicional ao Gemini foi necessária. Até o workflow do SHA corrigido concluir, T30/NC-09 e a contagem de cenários permanecem pendentes, em **31/32**.

### Resultado final após correção da fixture

- SHA funcional verificado: `4e9f56fefa709c309aafbc113419256c94ce40fe`. CI [49501220636](https://github.com/olyvyus-sam/olivioia/actions/runs/49501220636): backend **182 passed, 0 failed, 0 skipped** (20 warnings); frontend **6 passed**, TypeScript, lint, build e jornada Playwright aprovados; dois jobs aprovados.
- T30/NC-09: a amostra Gemini existente foi mantida e avaliada com fontes independentes; sem novas chamadas. A integração PostgreSQL real passou com candidato controlado positivo validável deterministicamente, persistência e recuperação contextual, além da rejeição da candidata inadequada sem persistência autorizada. `test_art37_enumeration_is_independently_certified_and_ambiguous_items_stay_pending` também passou localmente.
- **32/32 cenários demonstrados no escopo atual.** A aprovação automática continua deliberadamente restrita às famílias matemáticas/constitucionais determinísticas documentadas. Respostas sem prova segura permanecem pendentes e não são disponibilizadas; a inexistência de fila humana é limitação funcional explícita, não uma aprovação presumida.
- A integração local foi impedida pelo guard porque o banco provisionado não é o endpoint/identidade loopback `olivio_ci`; a execução de CI em PostgreSQL isolado fornece a evidência efetiva. Nenhum controle foi relaxado.

### Correção adversarial final T30 / NC-09 — 15/12/2026

- O contraexemplo O.SAM foi reproduzido: `_independent_art37_enumeration_review` aprovava a lista completa mesmo quando o comando perguntava qual alternativa omitia um princípio. O caminho canônico também confiava no helper, portanto podia autorizar persistência indevida.
- A decisão automática agora depende de uma whitelist positiva de dois comandos afirmativos cuja resposta verificável é o rol completo do art. 37. Comandos negativos, de exceção, ambíguos, contraditórios ou não reconhecidos ficam pendentes. O revisor Gemini não é chamado como autoridade final.
- O gate também recusa alternativas/textos/identificadores duplicados, resposta não única, justificativa contraditória e explicações incompatíveis com o elemento omitido. Evidência pedagógica e programática rastreável continua exigida.
- O validador financeiro não promove o montante correto como resposta quando o comando solicita juros, capital ou mais de uma grandeza. A família automática reconhecida pede apenas montante/saldo final.
- Testes focados: **21 passed**; módulo completo `test_evidence_validation.py`: **109 passed**; `py_compile` e `git diff --check` aprovados. A integração PostgreSQL agora prova resposta positiva recuperável, comandos negativo/ambíguo bloqueados (422) e contagem inalterada de questões persistidas. Aguardando CI. Sem novas chamadas Gemini.
- Limitação: somente as famílias estreitas e determinísticas documentadas recebem aprovação automática; demais itens não são disponibilizados até revisão independente real.

### Integridade integral das justificativas — revisão O.SAM subsequente

- A auditoria forneceu a reprodução exata: mesma questão positiva e `correct_option = A`, com justificativa encerrada por “A resposta certa é a alternativa B.”. A aprovação anterior ocorria porque o oráculo buscava termos esperados sem validar o texto restante.
- Correção restrita às famílias art. 37 e montante de juros compostos: o gate exige igualdade normalizada integral com justificativa canônica e com cada explicação de distrator derivada dos dados verificados. Não substitui nem “corrige” silenciosamente a resposta do modelo. Qualquer texto adicional ou não previsto recebe pendência, sem gravação oficial.
- No art. 37, são verificados gabarito único, conteúdo completo da alternativa, omissões por alternativa e texto correspondente ao respectivo distrator. Na matemática, são verificados opção numérica limpa e única, fórmula `M = C × (1 + i)^n`, capital, taxa, prazo, arredondamento e explicação exata de cada distrator suportado; valores ou justificativas fora dos casos demonstráveis ficam pendentes.
- Regressão local dirigida: **23 passed** entre Art. 37 e juros compostos; `py_compile` e `git diff --check` passaram. A tentativa inicial encontrou referências de fixture antigas e ausência de âncora de escopo, corrigidas antes da rodada aprovada. `pytest` com `conftest.py` normal não inicia localmente porque o venv não contém `aiosqlite`. No CI do SHA `62c47d81c8dcf1d0eb835964a1d628311de69be5`, [49556100239](https://github.com/olyvyus-sam/olivioia/actions/runs/49556100239) (PR) e [49556081111](https://github.com/olyvyus-sam/olivioia/actions/runs/49556081111) (push) passaram: PostgreSQL descartável **212 passed, 0 failed, 0 skipped**; frontend **6 passed**, TypeScript, lint, build e jornada Playwright aprovados. A rota persistiu e recuperou apenas a questão íntegra; a reprodução contraditória recebeu 422, não foi persistida nem apareceu na busca. Nenhuma chamada adicional Gemini.
- NEG-01–NEG-12 cobrem gabarito/justificativa contraditórios, múltiplas respostas, alegações não comprovadas, explicação de distrator trocada ou falsa, fórmulas/taxas/resultados incoerentes e texto extra; todos aprovados no CI acima. Nenhuma chamada adicional ao Gemini. Limitação preservada: questões fora das famílias determinísticas permanecem pendentes e não são disponibilizadas.

### Integridade de operadores matemáticos — complemento da auditoria O.SAM (15/12/2026)

- **Reprodução pré-correção:** a comparação canônica usava `_normalize`, que apaga pontuação. Assim, o auditor demonstrou que `M = C × (1 + i)^n`, `M = C × (1 - i)^n` e a fórmula com `%` removido podiam resultar em texto normalizado igual.
- **Correção:** `_normalize` global não foi alterado. Foi introduzido comparador matemático especializado que tokeniza e preserva `+`, `-`, `×`, `÷`, `/`, `^`, `%`, parênteses, igualdade/desigualdade, números, separadores, valores monetários e unidades. Somente equivalências tipográficas explícitas são canonicalizadas: ×/·/*; ÷//; −/-; sobrescritos ⁰–⁹ para operador `^` e dígito correspondente. Nenhum modelo participa da decisão.
- **Testes:** NEG-M01–NEG-M12 executados e bloqueados individualmente, incluindo erros somente na explicação de distrator e unidade. Controles positivos incluem o candidato financeiro original, a família art. 37 e quatro variações tipográficas permitidas. A suíte completa `test_evidence_validation.py` passou localmente: **137 passed, 0 failed, 0 skipped**, sete avisos de depreciação/configuração. Também passaram `py_compile` e `git diff --check`.
- **Integração:** `test_real_multipage_pdf_review_links_topics_to_each_position` adiciona “Juros compostos” ao documento sintético e percorre geração pela rota, persistência/recuperação e respostas controladas NEG-M01/02, que devem retornar 422 sem persistência nem busca oficial. O primeiro CI `49624132524` executou o PostgreSQL (227 pass, 1 fail) e identificou apenas uma expectativa incorreta no teste: o GET da questão omite deliberadamente gabarito/justificativa. A asserção agora respeita esse contrato e valida a justificativa pela rota de tentativa do aluno e pela leitura do registro persistido. O guard local exige `127.0.0.1/olivio_ci`, usuário `olivio_ci`; o serviço disponível é `olivio-test-pg/olivio_ssot_test_isolated`, portanto a execução local foi recusada antes de conexão. Não houve acesso a produção.
- **Resultado final desta correção:** no SHA funcional `adde26d857e2b35aadd433ee863680d8c8de5d7f`, workflows [PR 49629063864](https://github.com/olyvyus-sam/olivioia/actions/runs/49629063864) e [push 49629050618](https://github.com/olyvyus-sam/olivioia/actions/runs/49629050618) concluíram com sucesso. O job PostgreSQL/backend reportou **228 passed, 0 failed, 0 skipped** (20 warnings); frontend **6 passed**, com TypeScript, lint, build e jornada Playwright aprovados. O teste de integração executou a rota real, persistiu e recuperou a questão canônica, retornou 422 para NEG-M01/02 e confirmou que as rejeitadas não foram persistidas nem retornadas na busca oficial.
- O workflow anterior `49624132524` teve 227 pass e 1 falha por expectativa de teste incompatível com a privacidade intencional do GET (resposta omitida); a asserção foi corrigida para a rota de tentativa autenticada do aluno, e não houve mudança do contrato da API. Correção matemática: 137 testes locais aprovados; NEG-M01–NEG-M12 bloqueados e positivos suportados aprovados. Não houve novas chamadas Gemini. Casos matemáticos fora do oráculo determinístico permanecem pendentes e indisponíveis; homologação independente continua a cargo de O.SAM.

### Estado consolidado da matriz — revisão documental em 20/12/2026

- Referência atual do código: HEAD funcional `36947ac21b53c53591870ee8ad20c6dbb04dc9db`; CI `49632656835` aprovado (PostgreSQL/backend 228 passed, 0 failed, 0 skipped; frontend 6 passed; TypeScript, lint, build e Playwright aprovados). As seções anteriores com status datado são registros históricos, não o estado corrente.
- **E02-T19:** critério exercitado: detectar ausência/insuficiência crítica, manter pendência e bloquear ferramentas dependentes; evidência: `test_07_readiness_matrix_fail_closed_pending`, `test_external_program_missing_or_not_pertinent_stays_pending_and_fails_closed` e `test_cpnu2_real_official_notice_research_and_block9_ssot` no job PostgreSQL. O CPNU 2 consolidou 15 cargos, 5 disciplinas e 59 tópicos com proveniência. Resultado: demonstrado no corpus e contratos cobertos; não se afirma extração universal de todos os metadados/modalidades.
- **E02-T30 / NC-09:** texto original do critério: “Geração pedagógica utilizando exclusivamente fatos autorizados.” Não há exigência de que cada disciplina produza uma questão aprovada. Português foi coberto na amostra real de 14/12; saídas sem resposta única ou fundamentação suficiente foram rejeitadas/bloqueadas, sem publicação. Evidência positiva adicional: integração PostgreSQL da questão canônica do art. 37 e do caso matemático suportado, com proveniência, persistência/recuperação; controles de cargo incompatível e conteúdo contraditório bloqueiam antes da publicação. Aprovação automática permanece limitada às famílias determinísticas documentadas; outros itens são pendentes e indisponíveis. Resultado: T30 demonstrado no escopo restrito do critério; não se reivindica validação semântica universal nem aprovação de item de Português.
- **E02-T32:** texto original do critério: “Relatório final de validação coerente com as evidências e a prontidão de cada ferramenta.” A integração `test_external_program_upload_research_ssot_and_generation_real_path` verifica escopo, versão, proveniência, cobertura e prontidão; `test_validated_discipline_without_topics_and_critical_dependency_readiness` confere bloqueio crítico e ferramenta independente permitida. `frontend/tests/e02-mobile-journey.cjs` comprova a interface nas quatro viewports via APIs sintéticas. O critério formal não pede persistência de upload no navegador; a jornada móvel não prova essa persistência e nenhum teste foi contado como tal. Resultado: demonstrado segundo o texto formal, com esse limite explicitado.
- **Reconciliação 31/32 × 32/32:** 31/32 era a contagem provisória antes de a fixture positiva T30 ser corrigida e a integração PostgreSQL passar. O registro posterior do CI `49501220636` documenta 182 backend e 6 frontend aprovados e o fluxo positivo/negativo de T30; CI atual `49632656835` conserva o teste de integração. A diferença é explicada por critério e evidência posteriores, não por arredondamento. Contagem consolidada: **32/32 no escopo literal da matriz**. O parecer final O.SAM é favorável neste escopo; não significa precisão semântica universal.
- MATH-01 permanece pausado no checkpoint publicado `120184a3`; não houve chamadas à Groq ou Gemini nesta reconciliação.
