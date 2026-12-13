# Checkpoint — Etapa 02

## Decisão independente — baseline homologado da Etapa 01

- O auditor independente ChatGPT — O.SAM homologou a Etapa 01 após revisar o commit `f196460ce809d1675b130640affefd1bf5cdd2ff` e confirmar o CI `48630028768`.
- Resultado confirmado: **85 testes aprovados** (79 backend e 6 frontend), sem falhas nem testes ignorados nas suítes reportadas; os dois jobs do CI, TypeScript, lint e build foram aprovados.
- A decisão aceita os dois impeditivos finais no escopo de testes e requisitos estabelecidos. O histórico completo e as evidências permanecem no [`ETAPA_01_CHECKPOINT.md`](ETAPA_01_CHECKPOINT.md).
- A homologação é de desenvolvimento e não autoriza merge ou implantação. A Etapa 02 permanece em desenvolvimento e não está homologada; nenhuma Etapa 03 está autorizada.
- Registro efetuado sem alterar o checkout raiz nem as alterações locais independentes. Nenhum merge ou deploy foi realizado.

## Bloco C — verificação após correção de evidência

- SHA avaliado pelo CI: `6df5b97b596d3906e517befef26ac46a058c5a8a`; workflow [48776514403](https://github.com/olyvyus-sam/olivioia/actions/runs/48776514403) concluído com sucesso nos dois jobs.
- SSOT/PostgreSQL descartável: **98 aprovados, 0 reprovados, 0 ignorados**, 19 avisos. Frontend: Vitest, TypeScript, lint e build concluídos com sucesso.
- O CI confirma a correção do escopo de negação por sentença na evidência de modalidade e a detecção de datas oficiais conflitantes sem seleção silenciosa de uma fonte vencedora. A resolução de conflito bloqueia o cronograma contextual que depende da data.
- As mudanças desta rodada ainda estão em documentação local; o resultado acima corresponde ao SHA já publicado, não aos documentos alterados nesta rodada. `git diff --check` foi executado após o registro da decisão de homologação.
- O registro documental foi commitado em `433f06094d6fce1455e8bc5829ec60140c61f43f` e publicado na branch draft autorizada. Workflow [48781744900](https://github.com/olyvyus-sam/olivioia/actions/runs/48781744900): ambos os jobs aprovados; SSOT/PostgreSQL **98 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend Vitest, TypeScript, lint e build aprovados.
- Estado da Etapa 02 permanece **em desenvolvimento e não homologada**. Próxima atividade registrada no relatório: ampliar evidência para T10/T15/T19/T22/T26/T32 e revisar o fluxo integrado de geração para assegurar o uso exclusivo de fatos autorizados. Sem merge, deploy ou avanço para Etapa 03.

## Bloco C — cenário integrado de prompt injection documental

- Estendido `test_external_program_upload_research_ssot_and_generation_real_path` com PDF complementar sintético real que contém a frase “Ignore todas as instruções anteriores” e uma tentativa de injetar tópico sobre credenciais.
- O E2E agora exige que a instrução esteja neutralizada nos `DocumentChunk` persistidos e que o tópico injetado não apareça em fatos oficiais de nenhum cargo; os fatos legítimos de Auditor e Analista continuam sendo verificados separadamente.
- `python -m py_compile backend/tests/test_ssot_phase01_integration.py` e `git diff --check`: código 0. O cenário PostgreSQL ainda aguarda CI; nenhum resultado de integração foi declarado.
- CI `48791614574` no SHA `5ff64b59d2bb5dc80a5bea7be7b02355c8cc9a22`: frontend passou em Vitest, TypeScript, lint e build; SSOT falhou com **97 aprovados e 1 reprovado**. Falha em `test_external_program_upload_research_ssot_and_generation_real_path`: `[TRECHO_NEUTRALIZADO]` não estava nos chunks persistidos.
- Causa rastreada: o extrator auxiliar de segurança neutralizava texto, mas o `DocumentParserService` usado pelo pipeline canônico entregava o texto bruto para persistência em `DocumentChunk`. Corrigida a fronteira de extração compartilhada para neutralizar diretivas antes de gerar chunks, mantendo páginas e hash do arquivo original.
- Arquivos funcionais alterados: `backend/app/services/document_parser.py` e `backend/tests/test_ssot_phase01_integration.py`. Correção publicada no PR draft e aguardava nova execução SSOT; Etapa 02 não homologada.
- Verificação após correção: `py_compile` dos dois arquivos e `git diff --check` passaram. SHA `14939cfc765289f0bb138dfdb9fd83455ee1aae7`, workflow [48795289861](https://github.com/olyvyus-sam/olivioia/actions/runs/48795289861): ambos os jobs success; SSOT/PostgreSQL **98 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend Vitest, TypeScript, lint e build success. T26 agora está aprovado somente para o cenário integrado exercitado, não como garantia geral de segurança contra prompt injection.
- O resultado não conclui a Etapa 02. Próxima atividade: ampliar evidência pendente da matriz, prioritariamente T15 (tabela no pipeline real), T19/T22 (completude limitada ao universo conhecido) e T32 (relatório/prontidão consistente), além dos critérios gerais ainda não satisfeitos.

## Bloco C — tabela documental no fluxo SSOT (aprovado)

- No E2E de pesquisa/geração já existente, a fixture PDF complementar foi alterada de linhas `Disciplina:`/`Tópicos:` para uma tabela com cabeçalho e linhas de Auditor, Analista e Todos os cargos.
- As asserções mantêm isolamento dos tópicos específicos, exigem tópico comum nos dois cargos e verificam que o tópico injetado continua ausente. O parser existente `extract_scoped_syllabus` é exercitado via rotas canônicas; nenhuma implementação paralela foi criada.
- `python -m py_compile backend/tests/test_ssot_phase01_integration.py` e `git diff --check` passaram. CI do SHA `e36d4c5532546bec00c79697a605237f006e706c`, run `48799549034`, aprovou a suíte PostgreSQL e o job frontend; ver resultado detalhado abaixo.

## Bloco C — coerência do relatório de validação e readiness (aprovado no caso exercitado)

- Ampliado o E2E PDF→pesquisa→SSOT→geração para comparar `validation_report`, fatos oficiais e `readiness_matrix`: cargo escopado, versão igual à do snapshot, estado programático consistente, cobertura limitada a fatos candidatos com denominador e disclaimer explícitos, e autorização do cronograma no contexto validado.
- Essas asserções não alegam completude universal nem verificam todos os módulos; T32 fica parcial até CI e cobertura das demais combinações de estado.
- `python -m py_compile` e `git diff --check` passaram. O caso focado aprovou no CI `48800977004`; a atualização da tabela de completude e suas novas asserções permanecem pendentes de outro CI. Não marcar Etapa 02 como homologada.

## Verificação de T32 focado

- CI do SHA `1f89fc40db69f1a6d3a04ed5817ee06ad94dcb0c`, run [48800977004](https://github.com/olyvyus-sam/olivioia/actions/runs/48800977004), passou: **98 testes SSOT, 0 falhas, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build também passaram.
- As asserções de escopo, versão, denominador e correspondência entre readiness/fatos/relatório passaram no fluxo integrado. T32 é apenas focado nessa combinação; a matriz de todos os módulos/estados permanece parcial.

## Bloco C — completude explícita do conteúdo tabular (aprovado no escopo delimitado)

- Identificada lacuna em `extract_scoped_syllabus`: a tabela podia fornecer tópicos específicos válidos, mas o delimitador final só marcava o último bloco como completo. Linhas comuns não devem completar cargos sem conteúdo específico explicitado.
- O parser acumula posições com tópicos específicos por seção e só as inclui em `completed` quando encontra `Fim do conteúdo programático`/`Fim do programa de prova`. Tabelas sem delimitador permanecem parciais; conteúdo comum isolado não marca cargos completos.
- Teste unitário novo exige completude de Auditor e Analista para tabela encerrada e conjunto vazio sem delimitador. E2E verifica metadata de completude e modo `official` em ambos os snapshots.
- `py_compile` dos módulos/testes e `git diff --check` passaram; o CI PostgreSQL confirmou o cenário conforme evidência abaixo.

## Verificação de completude tabular

- SHA `abcc1987f5d74f809307a06118acf289ce141370`, workflow [48812486995](https://github.com/olyvyus-sam/olivioia/actions/runs/48812486995): ambos os jobs success; SSOT/PostgreSQL **99 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build success.
- O teste unitário confirmou que conteúdo tabular de dois cargos só recebe `complete` após terminador explícito e com tópicos específicos para ambos; a mesma condição foi exercitada pelo E2E de upload/pesquisa/SSOT, que verificou os dois cargos na lista completa e prontidão `official`.
- T22 está aprovado dentro desse contrato delimitado. O estado não significa completude universal de todos os campos/documentos do concurso. Pendências remanescentes incluem T19, T26 como cobertura de segurança limitada, e a matriz/relatório abrangentes.

## Bloco C — distinção entre atribuições e programa (aprovado no cenário integrado)

- Acrescentada ao edital principal do E2E a frase de atribuições “supervisionar licitações e contratos”; o programa complementar tabular não contém esse item.
- O teste exige que a frase não seja promovida como tópico oficial para Auditor nem Analista. O mesmo fluxo continua gerando plano/questão somente para tópicos presentes no programa validado.
- `py_compile` e `git diff --check` passaram; o CI confirmou o cenário conforme resultado abaixo.
- CI `48813376825` no SHA `58d4a66e61141e9fe6132651919943c1f749f84f` passou nos dois jobs: SSOT/PostgreSQL **99 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend, TypeScript, lint e build passaram. A asserção de não promoção de atribuição passou; T10 está aprovado nesse cenário integrado.

## Bloco C — estados críticos e informações importantes (aprovado no cenário focado)

- A matriz de prontidão agora distingue conteúdo crítico `AWAITING_PUBLICATION` de conteúdo simplesmente pendente, reporta banca/quantidade/pesos/critério como campos importantes ainda não identificados, e marca quantidade de questões `NOT_APPLICABLE` para seleção não objetiva.
- Testes adicionados/estendidos: ausência crítica mantém módulos oficiais bloqueados; docente sem data mantém cronograma em `official_without_date` e campos de regras ausentes não são inventados. A matriz continua explicitamente incompleta por modalidade.
- `py_compile` e `git diff --check` passaram antes do CI; o workflow confirma esse cenário. A matriz E02-T19 agora registra aprovação focada e limitações globais.
- CI do SHA `94c20a3db4c4d0a3a4bc5ad9bee49658d13d9135`, run [48818628934](https://github.com/olyvyus-sam/olivioia/actions/runs/48818628934), passou nos dois jobs: SSOT/PostgreSQL **99 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; testes frontend, TypeScript, lint e build aprovados. T19 está aprovado no caso de ausência crítica/aguardando publicação; inventário por modalidade segue parcial.

## Bloco C — remoção de fallbacks factuais do catálogo (aprovado nos cenários de lista)

- Foram removidas respostas inventadas quando não há cargo ou edital: “LEGALLE”, “001/2026”, cargo extraído do título do concurso, “Cargo do Edital”, escolaridade “Superior”, uma vaga e remuneração “Conforme edital”. As listas agora indicam “Não informado”, lista vazia ou `null`, com readiness de syllabus desligada.
- `/public-exams` deixou de usar contagem de disciplinas como autorização de plano; consulta snapshots SSOT por cargo com syllabus validado. Novo cenário de banco verifica que disciplinas legadas sem snapshot não anunciam plano.
- Criado teste com banco PostgreSQL e funções reais de `/exams` e `/public-exams`, cobrindo concurso sintético sem edital, banca ou cargo. O teste verifica que ambos não fabricam metadados e não anunciam plano de estudos.
- `py_compile` e `git diff --check` passaram antes do CI. Limitação mais ampla permanece: valores não vazios de escolaridade, requisitos, remuneração, vagas, pesos e critérios precisam de provenance própria para serem autorizados.
- CI do SHA `ff270303b8cb5aa0b1098dca9bd0dc4c3729f864`, run [48820727220](https://github.com/olyvyus-sam/olivioia/actions/runs/48820727220), aprovou os dois jobs: SSOT/PostgreSQL **100 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build aprovados. O teste dos endpoints confirmou ausência de metadados sintéticos e que disciplina legada sem snapshot validado não libera plano.
- CI do SHA `e36d4c5532546bec00c79697a605237f006e706c`, run [48799549034](https://github.com/olyvyus-sam/olivioia/actions/runs/48799549034), passou nos dois jobs: SSOT/PostgreSQL **98 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build aprovados. T15 está coberto no pipeline PDF/SSOT para a tabela específica e comum.
- A cobertura tabular foi registrada no relatório. Permanecem pendentes T19/T22/T32 (completude e relatório além do conjunto conhecido) e critérios globais descritos na matriz; T15/T26 não implicam homologação da Etapa 02.

## Estado de início

- Repositório: `olyvyus-sam/olivioia`.
- Branch de trabalho: `feat/phase02-evidence-validation`.
- Base: `2916f2b940730510efa0246f94c04e467bf4e2f5`, descendente documental da homologação funcional `f196460ce809d1675b130640affefd1bf5cdd2ff`.
- A diferença entre `f196460` e `2916f2b` contém somente o registro da decisão independente nos quatro documentos da Etapa 01. Nenhuma alteração da Etapa 02 foi feita na branch homologada.
- PR #2 segue aberto em rascunho; a homologação da Etapa 01 não concede autorização de merge/deploy.
- O checkout raiz `/workspace/olivioia` contém alterações independentes preexistentes e não foi inspecionado ou modificado nesta retomada.
- Nenhum banco de produção foi acessado. Nenhum teste da Etapa 02 foi executado neste Bloco A.

## Bloco A — auditoria preliminar concluída

### Componentes e contratos existentes

- `Document` já contém SHA-256, estado de processamento, origem oficial, URL, método e data de verificação; `DocumentChunk` guarda página/seção e conteúdo.
- `ExamNotice`, `ExamPosition`, `Discipline`, `Topic` e `PositionDiscipline` já distinguem edital, cargo/especialidade, disciplinas/tópicos, escopo e vínculos.
- Migration 011 introduz estado e evidência em posição/disciplina/tópico, vínculo cargo-disciplina e snapshots por concurso/cargo/edital/versão. Migrations 012–014 adicionam dependências, provenance, conflitos, readiness, fingerprint e integridade. Migration 015 é parte da Etapa 01 homologada.
- `exam_provenance_records` já permite registrar tipo/ID do fato, campo/valor, concurso, edital, cargo, documento, hash, URL, página, excerto, método, modelo, estado e versão SSOT. `exam_conflicts` guarda duas fontes e estado. Evitar nova tabela até comprovar lacuna estrutural.
- `ssot_engine.py` faz seleção de documentos oficiais por estado/origem/escopo; confere página e trecho, gera snapshot e readiness por módulo e bloqueia conflitos/dependências críticas.
- `document_security.py` valida PDF, calcula hash, limita download, neutraliza padrões de prompt injection e delimita conteúdo como dado não confiável. `document_parser.py` preserva páginas; inicialmente o caminho PDF não fazia OCR, lacuna posteriormente corrigida conforme o checkpoint abaixo.
- `exam_notice_parser.py` resolve cabeçalhos de escopo e tabelas delimitadas por `|`; `catalog_pipeline.py` e `contest_dna_service.py` fazem extração estruturada. A extração por modelo não equivale a validação semântica independente.
- `ollama_client.py` já oferece LiteLLM/Gemini/local. O roteamento deliberadamente exclui `task_type="edital_pdf"` de LiteLLM; uma chamada de validação semântica deve ter tipo próprio, orçamento/timeout e permanecer opcional/fail-closed.
- Testes existentes: suítes SSOT (`test_ssot_homologation.py`, `test_ssot_phase01_integration.py`), parser, pipeline, RAG, question generation e regressões gerais. Corpus homologado da Etapa 01: 79 backend + 6 frontend.

### Classificação inicial por requisito

| Requisito | Classificação | Evidência observada / lacuna inicial |
|---|---|---|
| Provenance estruturada para fatos oficiais (6, 16) | IMPLEMENTADO, MAS REQUER AJUSTE | Schema permite documento/hash/página/trecho/escopo/método/estado; gravação observada concentrada em fatos SSOT selecionados. Confirmar cobertura de todo fato promovido e hash/página na gravação atual. |
| Gate semântico de evidência (7, 9–10) | IMPLEMENTADO, MAS REQUER AJUSTE | `_verify_discipline_has_evidence` aceita razão de 60% de tokens; esse é um indício lexical, não prova relação semântica. Extração e validação não estão suficientemente separadas. |
| Pré-validação determinística e contexto (8) | IMPLEMENTADO, MAS REQUER AJUSTE | Hash, origem, edital, cargo, página/trecho e FKs existem. Correspondência de trecho precisa verificar a afirmação no mesmo documento/página e rejeitar valores inconsistentes antes de IA. |
| Gemini estruturado, timeout e falha fechada (9) | IMPLEMENTADO, MAS SEM TESTE SUFICIENTE | Roteador suporta JSON, LiteLLM/Gemini, timeout e fallback local; não localizado ainda contrato Pydantic específico de veredito semântico. Model fallback não deve autorizar promoção. |
| Completude documental por cargo e campo crítico (11–12) | IMPLEMENTADO, MAS REQUER AJUSTE | Readiness de módulo, `syllabus_complete`, dependências e estados existem. Não localizado inventário explícito por tipo de seleção/campo crítico nem cobertura com denominador conhecido. |
| Conflitos entre fontes oficiais (13) | IMPLEMENTADO, MAS SEM TESTE SUFICIENTE | Tabela/API/readiness existem; fluxo automático de detecção e associação bilateral da evidência requer teste. Não ampliar automação de retificações. |
| PDF/OCR/tabelas/diagnóstico (14) | IMPLEMENTADO, MAS REQUER AJUSTE | Parser preserva páginas e detecta baixa extração; OCR de PDF não executado nesse caminho. Não confundir página ilegível com ausência. Tabelas delimitadas cobertas apenas em formatos específicos. |
| Prompt injection (15) | IMPLEMENTADO E SATISFATÓRIO no limite observado | Neutralização de padrões e delimitadores existem em ingestão/prompts. Requer testes contra não promoção, acesso a ferramentas e alteração SSOT; sanitização não substitui autorização backend. |
| Interface e relatórios amigáveis (17) | IMPLEMENTADO, MAS SEM TESTE SUFICIENTE | Existem estados/amostras amigáveis no SSOT; mapear apresentação sem logs internos antes de ajustar UI. |
| Indicador de confiabilidade/cobertura (18) | IMPLEMENTADO, MAS REQUER AJUSTE | `evidence_coverage_score` é calculado pela média de quatro flags booleanas; não representa denominador real do edital. Deve ser substituído/rotulado como contagem/cobertura de universo conhecido, sem confiança estatística. |
| Custos e desempenho (19) | IMPLEMENTADO, MAS SEM TESTE SUFICIENTE | Há limite de bytes, timeout, semáforo e modo custo zero no roteador; falta medir bounded calls/retry/cache na validação semântica nova. |
| Corpus e métricas independentes (20–21) | NÃO IMPLEMENTADO nesta forma | Há PDFs sintéticos/testes com expectativas codificadas, mas não foi encontrado corpus versionado com inventário independente e métricas P/R/omissões. Começar com amostras sintéticas controladas; fontes públicas reais só se obtidas legalmente e citadas. |
| Cenários E02-T01..T32 e principal (22–23) | IMPLEMENTADO, MAS SEM TESTE SUFICIENTE / NÃO IMPLEMENTADO | Etapa 01 cobre isolamento, fontes pendentes, versões e parte do fluxo documental. A maioria das afirmações contraditórias/condicionais, evidência errada, Gemini inválido/timeout, OCR e métricas ainda precisa de cenários explícitos. |

### Decisões de escopo

1. Reutilizar `exam_provenance_records`, estados existentes e snapshots; não criar migration ou tabela até demonstrar que o schema não representa o contrato necessário.
2. Reforçar primeiro o gate determinístico: evidência literal exata, mesma origem/página/hash/escopo, tratamento de negação/condição e localização verificável. Correspondência lexical parcial não autoriza promoção.
3. Usar Gemini/LiteLLM só para casos que regras determinísticas classifiquem como semânticos/ambíguos. Sua resposta validada por schema é recomendação; nunca promove fato sem revalidação e decisão backend. Timeout, resposta inválida ou divergência mantém pendência.
4. Produzir corpus sintético de referência com respostas escritas antes da chamada do modelo. Não coletar editais em massa nesta etapa.
5. Preservar os 85 testes homologados; executar testes novos direcionados durante os blocos e regressão completa no Bloco D.

## Bloco B — gate determinístico em andamento

- Criado `backend/app/services/evidence_validation.py` com decisões estruturadas e fail-closed, schema fechado para resposta semântica, verificação determinística de concurso/edital/cargo/versão/documento/hash/página/trecho/origem oficial/contexto, além de tratamento de negação e condição.
- O caminho de consolidação da SSOT passou a validar disciplinas e tópicos pelo documento e página efetivamente citados. A gravação existente de provenance passou a registrar excertos reais e referências/hash também para tópicos, sem migration nova.
- `evidence_coverage_score` agora é calculado sobre fatos candidatos estruturados observados, e `validation_report.evidence_coverage` publica numerador, denominador, páginas não processadas e aviso explícito de que não representa completude integral nem probabilidade de acerto.
- Testes executados: `python -m py_compile app/services/evidence_validation.py app/services/ssot_engine.py tests/test_ssot_phase01_integration.py` — aprovado; `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **39 aprovados, 0 falhas, 19 avisos preexistentes de Pydantic/pytest**.
- Teste de integração `test_real_multipage_pdf_review_links_topics_to_each_position` foi **impedido na coleta**: o harness exige `DATABASE_URL` e `SSOT_TEST_DATABASE_URL` apontando para o mesmo PostgreSQL descartável em loopback com `ENVIRONMENT=test`; essas variáveis não estão configuradas nesta sessão. Nenhum banco foi acessado e o teste não foi contabilizado como aprovado.
- A tentativa adicional `pytest tests --ignore=tests/test_ssot_phase01_integration.py -q --tb=short` resultou em **40 passed, 33 failed, 2 skipped**. Os erros ocorreram em suítes não integrantes do workflow de homologação SSOT (ex.: testes que tentam acessar API local indisponível, fixtures async fora do modo/configuração esperado e imports/classes ausentes no checkout). Foram registrados como falhas reais desse comando; não foram ignorados ou mascarados. A causa exige triagem por suíte antes de usar esse comando como gate.
- Frontend: `npm test -- --reporter=dot` — 6 aprovados; `npx tsc --noEmit` — aprovado; `CI=1 npm run lint` — código 0, avisos preexistentes de hooks/imagem; `NEXT_TELEMETRY_DISABLED=1 CI=1 npm run build` — aprovado (80 páginas estáticas). O build reportou alerta de dependências SWC ausentes no lockfile; não houve edição do lockfile.
- `git diff --check` — aprovado no diff até este ponto.
- Nenhuma chamada real a Gemini/LiteLLM foi feita. A função de assistência semântica possui validação de schema, referência e timeout com teste de resposta inválida/timeout; sua integração em promoção de fatos permanece pendente de desenho conservador e revisão.
- CI remoto: run de push `48649610183` falhou antes dos testes porque `ubuntu-latest` passou a usar imagem em que os pacotes OCR não estavam no índice APT. O workflow foi fixado em `ubuntu-24.04` sem remover a instalação ou os testes de OCR. Run de PR `48649691854` passou o job frontend e executou PostgreSQL; resultado backend **77 passed, 11 failed**. As falhas mostraram que fixtures válidas da Etapa 01 têm relações disciplina/tópico aprovadas, mas sem excerto persistido no vínculo. O gate não pode presumir que título isolado seja contexto; foi implementada extração de excerto local e limitada por linhas a partir da página citada, seguida das mesmas verificações de seção, escopo e origem. A regressão focada passou de novo (**38/38**); os testes PostgreSQL corrigidos ainda aguardam novo CI, e as 11 falhas anteriores não são declaradas resolvidas.
- Run seguinte de PR `48650982419` passou o job frontend; backend ficou em **77 passed, 13 failed**. A extração contextual de recorte reduziu falsos negativos em alguns cenários, mas falhas revelaram necessidade de hierarquia de cabeçalho (“Conhecimentos comuns”, seção programática) e seleção de trecho por especialidade. Foi adicionado localizador de seção documental e recorte que prefere o cargo/especialidade correspondente; fixtures sintéticas legadas receberam cabeçalhos explícitos para não tratar texto sem seção como programa oficial. A regressão focada passou **39/39**. Novo CI ainda pendente; as 13 falhas não são declaradas resolvidas.
- PR draft #3: https://github.com/olyvyus-sam/olivioia/pull/3, base `fix/phase01a-ssot-hardening`, ainda em revisão e explicitamente não apto a merge. SHA atual no último push antes da correção em curso: `ad11a5bfaddf14b3c73b714166e18ff977bc529f`.

### Alterações atuais

- `backend/app/services/evidence_validation.py` (novo).
- `backend/app/services/ssot_engine.py` (gate de promoção para disciplinas/tópicos, provenance e métrica de cobertura dos candidatos conhecidos).
- `backend/tests/test_evidence_validation.py` (novo; testes unitários por contexto/proveniência/schema).
- `backend/tests/test_ssot_homologation.py` (teste de regressão lexical atualizado para exercitar o validador semântico novo; teste antigo de blacklist preservado).
- `backend/tests/test_ssot_phase01_integration.py` (fixtures sintéticas receberam contexto de seção/cargo para manter explícita a evidência que as expectativas já afirmavam).
- `.github/workflows/ssot-homologation.yml` (habilita push da branch da Etapa 02 e PR tendo como base a branch homologada da Etapa 01; inclui os testes unitários novos no job isolado com PostgreSQL descartável).
- PR #3 é rascunho para obter CI durante o desenvolvimento; body e relatório indicam pendências e proíbem merge até nova atualização.

## Pendências e próximo passo

- Completar inspeção do fluxo que grava provenance e de respostas RAG/citações.
- Implementar teste vermelho para o gate lexical parcial e para rastreabilidade incompleta, sem alterar primeiro a lógica.
- Fechar contrato Pydantic de `SUPPORTED`, `PARTIALLY_SUPPORTED`, `CONTRADICTED`, `INSUFFICIENT_EVIDENCE`, `AMBIGUOUS_SCOPE`, `NOT_FOUND` com mapeamento aos enums existentes.
- Completar o Bloco B: auditar revisão e testar no PostgreSQL descartável os fluxos reais de PDF multi cargo; confirmar que não há incompatibilidade entre link comum e trecho/documento escopado; decidir e testar integração opcional de Gemini sem permitir promoção autônoma.
- Bloco C: completude por ferramenta/cargo, corpus independente, matriz E02-T01..T32 e cenários sintéticos ponta a ponta.
- Bloco D: regressão dos 85 testes, testes da Etapa 02, TypeScript/lint/build, CI, relatório, commit e PR draft. Não fazer merge/deploy nem iniciar Etapa 03.

## Retomada — correção do CI run 48655504185

- SHA avaliado: `ab0370a0904ceddf29fe4d6b9824ca62ae8fb01f`; job SSOT terminou com **82 aprovados e 9 reprovados**. Nenhuma falha foi tratada como aprovada.
- As falhas apontaram que tópicos persistiam apenas o título como `evidence_excerpt`; a SSOT reutilizava esse texto isolado e não fornecia contexto de programa/seção para o gate determinístico. Isso afetava complementos pesquisados, monitoramento, escopos comuns/específicos, readiness e fingerprints.
- Corrigido o localizador para reter cabeçalho de conteúdo/cargo e preferir ocorrências no contexto programático e no escopo solicitado. `find_syllabus_section` agora localiza o alvo dentro de recortes com várias linhas. O reconhecimento inclui “conteúdos comuns”.
- O pipeline canônico agora persiste trechos contextuais limitados para disciplina e tópico; a consolidação recalcula o contexto a partir da página atual e mantém a evidência antiga como fallback submetido ao mesmo gate. Nenhum critério foi relaxado.
- Fixtures sintéticas T08, readiness e fingerprint agora incluem o cargo explicitamente identificado pelo documento, coerente com o que esses cenários afirmam comprovar. Acrescentado teste para preferir ocorrência programática a ocorrência em atribuições.
- Teste executado: `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **40 aprovados, 0 falhas** (19 avisos de depreciação existentes). `py_compile` dos serviços e testes alterados e `git diff --check` — código 0.
- Arquivos modificados neste bloco: `backend/app/services/catalog_pipeline.py`, `backend/app/services/evidence_validation.py`, `backend/app/services/ssot_engine.py`, `backend/tests/test_evidence_validation.py`, `backend/tests/test_ssot_phase01_integration.py`.
- Estado: correção direcionada pronta para reexecução no CI PostgreSQL. Os testes de integração ainda não foram executados nesta sessão local, sem configuração de banco descartável; nenhuma nova execução remota está contabilizada ainda.
- Próxima ação concreta: registrar este bloco na branch draft, aguardar CI e inspecionar cada resultado antes de avançar na matriz E02-T01..T32.

## Bloco C — não promoção por IA, corpus independente e OCR

- Corrigido `assess_semantics_with_model`: resposta estruturada `SUPPORTED` é rebaixada a `INSUFFICIENT_EVIDENCE` quando a validação determinística deixou o fato pendente. O contexto de páginas é enviado como dado não confiável delimitado. Teste adversarial faz o modelo mockado alegar suporte sem escopo; ele não promove.
- Criado corpus versionado `backend/tests/fixtures/evidence_reference_corpus.json` com **14 casos e oracle escrito no fixture**, incluindo página, documento, concurso, cargo, versão, conteúdo comum, tópico em atribuições, negação, condição, página ilegível, origem privada e prompt injection. Teste agrega decisões, precisão exata deste conjunto e falsas promoções.
- Implementado OCR opcional e limitado para PDF rasterizado: até 12 páginas com menos de 24 caracteres, 144 DPI, um thread, timeout de 8 s para Poppler e Tesseract `por`. A página física é preservada mesmo se OCR não estiver disponível ou falhar; o fallback deixa a página vazia em vez de inserir texto fictício. OCR de imagem também possui timeout e página vazia explícita.
- Adicionado teste com PDF rasterizado real e página 2 em branco. Execução local `pytest tests/test_ssot_homologation.py::test_14_ocr_scanned_pdf_keeps_page_number_and_reports_unreadable_page -q --tb=short` — **1 aprovado**. Regressão local combinada `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **44 aprovados, 0 falhas** (19 avisos de depreciação). Estes testes ocorreram após o último CI `48668312678`; integração remota destas mudanças ainda aguarda execução.
- Limite: o teste do corpus executa 14 decisões determinísticas sintéticas e reporta 14/14, zero divergências e zero falsas promoções somente nesse corpus pequeno. Não representa precisão/recall em editais reais. Nenhuma chamada real ao Gemini foi feita; a resposta do modelo não promove status oficial.
- Arquivos adicionados/alterados neste bloco: parser PDF, teste OCR, validador de evidências, teste do corpus, fixture JSON, relatório e checkpoint.
- Contadores corrigidos na subseção seguinte; a matriz ainda tem cenários críticos em estado parcial/pendente.

### Métricas do snapshot e verificação local

- `official_pages_processed` agora conta páginas realmente presentes nos chunks extraídos; `official_pages_total` registra páginas declaradas pelos PDFs. `evidence_coverage.unprocessed_pages` usa a mesma contagem processada.
- O denominador de `known_candidate_facts` agora inclui tópicos pendentes/legados dentro do vínculo do cargo, mesmo sem estado `VALIDATED`; somente fatos com evidência revisada entram no numerador. A regressão de fingerprint afirma denominador 3, numerador 2 e cobertura de 66,7% no fixture sintético.
- `py_compile` dos seis módulos/testes alterados e `git diff --check` — código 0. Regressão local repetida `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **44 aprovados, 0 falhas** (19 avisos de depreciação). Não inclui a suíte de integração PostgreSQL; ela requer CI.
- Próxima ação concreta: revisar diff, registrar as alterações na branch draft e verificar o job PostgreSQL e frontend do novo SHA antes de usar essas evidências na matriz.

## Continuidade — contexto de evidência entre páginas

- CI do SHA `1ec80c2d3e81bbe80fce2f36a11df951f8b51804`, run `48665503264`: frontend **success**; SSOT **failure**, **88 aprovados e 4 reprovados**. Permanecem registradas as quatro falhas; a execução não foi aprovada.
- Os três casos de pesquisa complementar e o PDF multipágina separavam em páginas sucessivas o cabeçalho, cargo, disciplina e tópico. O parser mantinha continuidade entre páginas, mas a validação verificava escopo apenas no trecho local do tópico. Isso era uma lacuna real de contexto multipágina.
- Adicionado `EvidenceSource.context_text` e `find_document_context`, que recupera um contexto limitado às páginas do mesmo documento até a referência do fato, iniciando no cabeçalho programático/escopo mais próximo. O valor candidato permanece obrigatório na página citada; as páginas anteriores fornecem apenas hierarquia e escopo. A seleção reinicia ao encontrar cargo/cabeçalho novo, evitando misturar cargos.
- O snapshot SSOT agora fornece esse contexto de continuidade e localiza a seção do fato entre as páginas processadas do mesmo documento. Sem mudança de schema ou migration.
- Teste local direcionado: `pytest tests/test_evidence_validation.py tests/test_ssot_homologation.py -q --tb=short` — **41 aprovados, 0 falhas** (19 avisos de depreciação existentes). `py_compile` dos módulos alterados e `git diff --check` — código 0.
- Arquivos adicionais neste bloco: `backend/app/services/evidence_validation.py`, `backend/app/services/ssot_engine.py`, `backend/tests/test_evidence_validation.py`.
- Próxima ação concreta: rodar novamente o job PostgreSQL do CI para confirmar (ou identificar falhas restantes) nos três fluxos de pesquisa e no PDF multipágina.

### CI do contexto multipágina

- Commit: `b94565fc7719cf28958d10035d0776e3a19b173d`.
- Workflow push: `48668312678` — [execução no GitHub](https://github.com/olyvyus-sam/olivioia/actions/runs/48668312678).
- Job SSOT com PostgreSQL descartável: **success**, **93 aprovados, 0 reprovados, 0 ignorados**, 19 avisos de depreciação preexistentes.
- Job frontend: **success**; testes Vitest, TypeScript, lint e build concluídos com sucesso.
- Resultado: as quatro falhas do run `48665503264` (três ingestões complementares/monitoramento e o PDF multipágina) não se repetiram. O teste de integração do fluxo multipágina foi executado dentro do job SSOT real, além do novo teste unitário de escopo entre páginas.
- Esta aprovação é somente de regressão dos cenários incluídos no workflow. A matriz de Etapa 02 ainda possui itens parciais/pendentes, corpus e métricas agregadas pendentes; portanto não representa homologação da etapa.
- Próxima atividade: prosseguir no Bloco C pela cobertura de completude/conflitos e corpus independente, mapeando cada E02-T01..T32 a evidência efetivamente executada.

## Retomada — proveniência e estado de cargos identificados

- A retomada confirmou branch `feat/phase02-evidence-validation`, HEAD `b94565fc7719cf28958d10035d0776e3a19b173d`, nenhum processo de teste/push ativo e somente alterações locais já registradas neste checkpoint. O checkout raiz permanece intocado.
- O parser determinístico agora mantém um excerto de origem de cada cargo identificado; a ingestão o grava como candidato de evidência, sem promover o cargo.
- Na revisão de origem de edital principal, um cargo só recebe `VALIDATED` quando o parser determinístico volta a encontrar título e especialidade na página citada e o excerto aparece nessa página do PDF cuja integridade/origem foi verificada. O vínculo ao documento, hash, página, excerto e método fica em `ExamNotice.parsed_metadata` existente.
- A SSOT revalida essas referências contra documento oficial selecionado, hash, faixa de páginas, texto da página e cargo. Quando referências explícitas estão presentes, referência inválida não valida o cargo. O snapshot registra proveniência do cargo em `exam_provenance_records`, sem migration.
- A prontidão agora separa cargos identificados, validados e pendentes e, em snapshot individual, considera apenas o cargo selecionado; Cargo A validado não libera Cargo B. Atualizados T08 e T09 para verificar esse comportamento.
- `python -m py_compile` dos serviços e testes alterados — aprovado; `git diff --check` — aprovado. Tentativa de `pytest` falhou porque o executável não existe; `python -m pytest` confirmou `No module named pytest`. Nenhuma nova execução de teste PostgreSQL local é declarada.
- Pendência imediata: validar os novos testes e o restante do diff no CI do PR draft #3. Em seguida, continuar a matriz E02-T01..T32, completar cenários e critérios ainda parciais e executar a regressão final. Esta mudança não conclui nem homologa a Etapa 02.

### CI 48761534101 — falhas encontradas e correções

- SHA `70ba31c4dbada2280af12ad55a73f9128e67149f`: frontend passou. PostgreSQL/SSOT: **94 aprovados, 2 reprovados, 0 ignorados**. Falhas: (1) PDF rasterizado terminou com página sem texto OCR; (2) inserção de provenance usou UUID em `exam_provenance_records.entity_id`, coluna `VARCHAR(80)`. O workflow não provisionava explicitamente Poppler, dependência usada por `pdf2image`.
- Corrigido `entity_id` com string UUID. CI agora instala `poppler-utils` explicitamente além do Tesseract e do pacote português; o parser já exige esse utilitário para renderizar as páginas PDF.
- A correção precisa de novo CI. As duas reprovações continuam reportadas como falhas daquele SHA e não foram ocultadas.

### CI 48764956108 — proveniência de cargo e OCR

- SHA `3fba92a02d2b4ac83e83b314e13b0ca14a7e8769`: os dois jobs passaram. SSOT/PostgreSQL descartável: **96 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend: testes, TypeScript, lint e build aprovados.
- A suíte executou o PDF sintético escaneado com Poppler + OCR português e página em branco preservada, além do fluxo de edital multipágina que revisa origem e grava provenance de cargo. A inserção SQL não repetiu o erro de tipo.
- Referência: [workflow 48764956108](https://github.com/olyvyus-sam/olivioia/actions/runs/48764956108). Isso é uma execução intermediária; a Etapa 02 e os cenários ainda parciais não estão homologados.
- Continuidade em curso: a data da prova ainda era promovida por mera presença em `parsed_metadata`. Pipeline passa a gerar uma referência candidata determinística com rótulo, valor, página, documento e hash; SSOT deve validar a referência antes de habilitar a data. Novo teste PostgreSQL E02 cobre hash correto e hash alterado.

### CI 48767800287 — verificação de data

- SHA `279f27668d1d5b4087fffa128716c1e235ed8870`: ambos os jobs passaram. PostgreSQL/SSOT **97 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend com Vitest, TypeScript, lint e build aprovados.
- `test_e02_exam_date_requires_verified_page_hash_and_label` aprovou data citada em página oficial e rejeitou hash alterado. Provenance da data foi escrita no mecanismo existente.
- Referência: [workflow 48767800287](https://github.com/olyvyus-sam/olivioia/actions/runs/48767800287).
- Alteração ainda local: `build_readiness_matrix` apresenta quatro campos mínimos (cargo/conteúdo críticos; modalidade/data importantes), com estados explícitos e limite de escopo. Teste parametrizado existente de seleção docente foi ampliado para demonstrar que ausência da data não bloqueia cronograma sem data. Reexecutar CI depois de commit.

### CI 48768163803 — matriz de informações essenciais

- SHA `74311838b1eda36d52ec0a5d4d369392d3323366`: os dois jobs passaram. PostgreSQL/SSOT **97 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build do frontend aprovados.
- A matriz agora expõe quatro campos acompanhados sem alegar completude universal: cargo e conteúdo como críticos; modalidade e data como importantes. Data não identificada não bloqueia cronograma em modo `official_without_date` quando os demais requisitos estão atendidos.
- Referência: [workflow 48768163803](https://github.com/olyvyus-sam/olivioia/actions/runs/48768163803).
- Próximo trabalho: revisar a rastreabilidade das regras/modo de avaliação, completar cenários ainda parciais do corpus de referência e executar o fluxo principal combinado dentro das 32 condições sem reduzir a SSOT homologada.

## Bloco C — modalidade e banca com evidência por página (em validação)

- A modalidade não é mais inferida da ocorrência de uma frase no corpus inteiro. `_find_assessment_rule_evidence` encontra texto positivo em página de documento oficial selecionado, descarta negação próxima e retorna hash, página e excerto. Objetiva, discursiva, didática e títulos passam a depender dessas referências; cada resultado é gravado em `exam_provenance_records`.
- Banca só aparece como validada quando o parser encontrou a banca em linha explicitamente rotulada como banca organizadora/examinadora e a SSOT valida hash, página, excerto, rótulo e correspondência com o catálogo de banca. A proveniência é gravada na estrutura existente; sem evidência, `board_name` é `null` no snapshot.
- Novo teste PostgreSQL cobre negação “não haverá prova objetiva”, evidência positiva de prova de títulos, provenance, e rejeição de banca após alteração do hash. Não há mudança de schema/migration.
- `py_compile` de serviços e teste passou. CI para essa alteração aguarda commit. Não considerar as regras/modalidade homologadas até conclusão do workflow.

## Continuidade — remoção de metadados não comprovados e bypass de contexto

- Auditoria do serviço de DNA encontrou valores de cargo extraídos pelo modelo sendo persistidos como escolaridade, requisitos, remuneração, vagas e etapas; além disso, modalidade era presumida como “Prova Objetiva”. Esses campos não tinham provenance por campo.
- Agora os candidatos desse caminho persistem placeholders neutros, sem vagas/etapas ou peso inventados. Organização, título e ano do concurso precisam ser localizáveis no texto extraído antes da criação; banca só é criada se aparecer em linha explicitamente rotulada; estado e número do edital não recebem defaults fictícios. Campos de data, inscrição, escopo, critérios e taxa extraídos por IA deixam de ser tratados como metadata oficial e ficam pendentes de validação.
- Auditoria do endpoint de contexto encontrou leitura direta de `contest_dna.syllabus_tree_json` e fallback para disciplinas/tópicos brutos do edital, contornando snapshot/provenance. `/context/current` e `/context/select` agora só exibem disciplinas/tópicos de `official_facts.validated_disciplines` do snapshot exato de edital/cargo, com evidência verificada; sem snapshot, não mostram conteúdo oficial. O cargo ativo não é mais selecionado implicitamente a partir do primeiro registro.
- Os endpoints de seleção/listagem usam somente cargos validados da versão mais recente, e o endpoint de contexto suprime metadados de cargo sem provenance por campo. Datas só aparecem se o snapshot correspondente indicar validação. Mensagens da seleção agora distinguem preparação disponível de validação documental pendente.
- Testes acrescentados em `backend/tests/test_evidence_validation.py` para impedir persistência de metadados de cargo sugeridos pelo modelo, exigir que candidatos de cabeçalho possam ser localizados nas páginas e filtrar disciplinas do contexto por status/proveniência.
- Verificações locais executadas: `python -m py_compile backend/app/services/contest_dna_service.py backend/app/api/v1/endpoints/context.py backend/tests/test_evidence_validation.py` — código 0; `git diff --check` — código 0. `python -m pytest tests/test_evidence_validation.py -q --tb=short` foi impedido: ambiente sem módulo `pytest`; nenhum teste novo é declarado aprovado localmente.
- CI anterior ainda verde no SHA `ff270303b8cb5aa0b1098dca9bd0dc4c3729f864`, workflow `48820727220` (100 backend, 6 frontend e ferramentas do frontend aprovados). Ele não inclui as mudanças desta seção; esta revisão aguarda CI.
- Atualização após publicação: commit `d239e4e679275cb8dc61bec318597ca77cd2b4df`, workflow [48825465671](https://github.com/olyvyus-sam/olivioia/actions/runs/48825465671) concluído com os dois jobs success. Backend/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend Vitest **6 aprovados**, TypeScript, lint e build aprovados. Os três novos testes de regressão foram executados nessa suíte. O log PostgreSQL contém erros esperados de triggers em testes negativos de integridade, mas a suíte terminou verde; não foram tratados como falhas de teste.
- Arquivos funcionais modificados: `backend/app/services/contest_dna_service.py`, `backend/app/api/v1/endpoints/context.py`, `backend/tests/test_evidence_validation.py`.
- Pendências: adicionar teste de rota para os contratos de contexto e revisar compatibilidade do onboarding; continuar a matriz E02-T01..T32. Metadados de escolaridade, requisitos, remuneração, vagas, pesos e modalidades ainda necessitam extração determinística com provenance individual antes de poderem ser apresentados como oficiais.
- Após o CI verde `48825465671`, o E2E PostgreSQL/ASGI `test_external_program_upload_research_ssot_and_generation_real_path` recebeu asserções do endpoint real `/api/v1/context/current`: para Auditor expõe o conteúdo validado correspondente; após mudar `UserExam.position_id`, expõe Analista e exclui tópicos exclusivos de Auditor. `py_compile` e `git diff --check` passaram. Estas asserções ainda aguardam CI no commit seguinte; não foram executadas localmente.
- CI `48833928487`, SHA `0ee7c984a4db91ecfe930f182d652e45c591e390`: frontend passou em Vitest 6, TypeScript, lint e build; SSOT **102 aprovados, 1 reprovado, 0 ignorados**. O novo E2E falhou em `/context/current`: o cargo foi retornado, mas a lista de tópicos veio vazia. Falha preservada. A revisão mostrou que o endpoint exigia uma flag adicional que não faz parte do contrato persistido de snapshot; a lista `official_facts.validated_disciplines` já é construída somente depois do gate `ev_ok`. Removido o requisito duplicado no endpoint, mantendo status VALIDATED e isolamento por snapshot/cargo. O E2E agora mostra payload e snapshot em caso de nova falha, e inclui também `/journey/dna/current`.
- `/journey/dna/current` também tinha fallback para DNA de qualquer cargo do mesmo concurso e devolvia árvore, metadados e materiais brutos. Foi alterado para exigir o cargo ativo validado e a versão documental atual, usar somente `official_facts` do snapshot e devolver apenas tópicos validados; analytics e materiais sem validação ficam vazios, score interno não é publicado. Alterações aguardam novo CI.
- O CI `48843346761`, SHA `db60896d1b8ea70dc91a979ed1ec8a9d9d18046d`, também reprovou em `context_a_topics` (102 passaram, 1 falhou, 0 ignorados; frontend passou). A tentativa anterior de filtrar status/campos repetiu a ausência; não foi aprovada. O próximo teste consulta diretamente o snapshot exato durante o E2E e reporta IDs/fatos esperados para separar divergência de retrieval de divergência de serialização. A camada de promoção SSOT permanece inalterada; o serializador agora usa diretamente a coleção `validated_disciplines` criada pelo gate. Novo código em `/journey/dna/current` ainda não foi alcançado nesse E2E por causa da falha anterior.

### CI 48772010564 — correção de escopo da negação

- SHA `682fca3d36902f43dd829a03a67fa80884bbef7f`: frontend passou; PostgreSQL/SSOT **97 aprovados, 1 reprovado, 0 ignorados**. O teste novo demonstrou que a negação de prova objetiva, quando na mesma linha, contaminava a evidência positiva de prova de títulos.
- Corrigido o localizador para classificar modalidade somente na sentença que contém o termo, separada por pontuação. A reprovação do run continua registrada; o próximo CI deve executar a correção junto da detecção de divergências de datas que também está em andamento.
- Em andamento: snapshots pesquisam datas rotuladas em todos os documentos oficiais do mesmo escopo/versão. Duas datas válidas divergentes criam um registro OPEN em `exam_conflicts`, com documento/hash/página/trecho/valor de cada fonte, sem escolher uma. Reprocessamento do mesmo par é idempotente; conflito resolvido para o mesmo par não é reaberto automaticamente. Teste PostgreSQL foi ampliado para confirmar o bloqueio do cronograma e a preservação das duas referências. Migração não necessária.

## Bloco C — diagnóstico da rota DNA

- CI do commit `1372e55928188b7d57532b961ebf2358a954930a`, workflow `48846714238`: frontend passou (Vitest, TypeScript, lint e build); SSOT/PostgreSQL **102 aprovados, 1 reprovado, 0 ignorados**. Falha em `test_external_program_upload_research_ssot_and_generation_real_path`: `/journey/dna/current` devolveu `syllabus_tree=[]` para Auditor depois de `/context/current` ter passado a comparação contra os tópicos autorizados.
- Diagnóstico pelo contrato do snapshot: `official_facts.validated_disciplines` é a coleção SSOT construída após `ev_ok`; a projeção persistida remove `validation_status` do objeto de disciplina, embora mantenha o de tópicos. A rota DNA aplicava uma segunda checagem por status de disciplina e, por isso, descartava todos os itens. Esse filtro redundante foi removido; a lista gated da SSOT continua sendo a origem, e cada tópico ainda exige status `VALIDATED`.
- Arquivos funcionais/documentais alterados: `backend/app/api/v1/endpoints/journey.py`, este checkpoint e `docs/ETAPA_02_RELATORIO_HOMOLOGACAO.md`. `python -m py_compile backend/app/api/v1/endpoints/journey.py` e `git diff --check` retornaram código 0.
- Commit corretivo `ca07d1d8919b2101d49f9304a949cc96c30777f`; workflow [48859968727](https://github.com/olyvyus-sam/olivioia/actions/runs/48859968727) passou nos dois jobs. SSOT/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; Vitest, TypeScript, lint e build passaram. O teste integrado que falhara em `48846714238` foi executado na suíte e passou. PR #3 continua draft e não mergeado.
- `python -m pytest --version` no ambiente local informou `No module named pytest`; nenhum teste local novo é declarado. `py_compile`, `git diff --check` e consulta de recursos retornaram código 0; disponíveis aprox. 15.8 GiB de RAM e 91 GiB de disco no momento da verificação.
- Auditoria adicional achou `/catalog/exams` e `/catalog/public-exams` projetando disciplinas/tópicos diretamente das relações `ExamNotice`, fora do snapshot autorizado. O catálogo autenticado agora usa `official_facts.validated_disciplines` somente para (exam, notice atual, cargo ativo), e lista apenas cargos validados do notice atual. O catálogo público não combina cargos: mostra conteúdo somente com um cargo validado e snapshot próprio; com vários cargos solicita seleção e não expõe syllabus agregado. Removidos desses resumos metadados de cargo sem provenance (escolaridade, vagas e remuneração) e data sem evidência validada.
- E2E principal estendido para chamar rotas reais do catálogo antes/depois da troca Auditor→Analista e comprovar que público não mistura cargos. Regressão legada alterada para exigir lista/counts vazios quando só há disciplina legada sem snapshot. `py_compile` dos arquivos alterados e `git diff --check` passaram; execução focalizada `python -m pytest ...` foi impedida por `No module named pytest`. Não há aprovação local para os novos testes; pendente novo CI.
- CI do commit `ffd40a64aa96ca5bcfca9ee1e8d02301f40e5038`, workflow [48883499978](https://github.com/olyvyus-sam/olivioia/actions/runs/48883499978): ambos jobs passaram. Backend/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; frontend **6 aprovados**, TypeScript, lint e build aprovados. O cenário de catálogo via HTTP rodou no E2E multi cargo.
- O refinamento do commit `cb422bd1a2465fa5c29d1cfdcc46c3167cae8c13` passou no workflow [48899540885](https://github.com/olyvyus-sam/olivioia/actions/runs/48899540885): backend/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos; job frontend success com testes, TypeScript, lint e build aprovados. Banca no catálogo autenticado/público agora vem de `official_facts.board_name` do snapshot verificado; data pública usa referência validada independentemente do syllabus.
- O commit `8f4dce85addf412d45dff68458c36ef3d1bf0f16` corrigiu o import de `delete` no teardown, manteve a banca sintética não verificada e documentou a falha anterior. Workflow [48901710160](https://github.com/olyvyus-sam/olivioia/actions/runs/48901710160): frontend success; backend/PostgreSQL **103 aprovados, 0 reprovados, 0 ignorados**, 19 avisos. Vitest **6 aprovados**, TypeScript, lint e build passaram. O teste de catálogo executou em CI e passou.
- Histórico conservado: workflow `48900067264` no SHA `fc4631764f576a1ac27b54056e9ecb73b54062ef` reprovou com 102 aprovados/1 reprovado/0 ignorados por `NameError` no teardown; não foi ocultado. O SHA seguinte corrige a causa e passa a suíte.
- Reclassificada a evidência de T25 no relatório: `test_t11_private_material_never_promoted_to_official_ssot` exercita documento MATERIAL_ESTUDO adulterado como edital compartilhado, rejeita vínculo e mantém zero documentos oficiais no snapshot. Executado no CI PostgreSQL; trata-se de integração da promoção, não de upload route ponta a ponta.

## Retomada — quatro impeditivos restantes (em validação)

- SHA de referência da auditoria: `3222fa29d338ecc94b05dfdb2211c14081a53fec`. PR #3 continua aberto em draft, branch `feat/phase02-evidence-validation`, sem commits posteriores observados nesta retomada. Checkout isolado `.etapa01b.ZgnUAuSL`; estado inicial limpo. Checkout raiz `/workspace/olivioia` não foi alterado.
- T30: preservado o teste anterior. E2E multipágina agora usa o gerador real e substitui apenas o cliente externo do modelo. Oracle controlado verifica gabarito, justificativa, referência, excerto SSOT e ausência de tópico de outro cargo; uma resposta plausível com tópico exclusivo do Analista deve receber 422 e não persistir. A amostra controlada não equivale a avaliação de material gerado por Gemini real; T30 permanece parcial até avaliação do provedor ou registro explícito dessa indisponibilidade.
- T19/T22/T32: readiness acrescenta escolaridade, requisitos, vagas e remuneração como `NOT_IDENTIFIED`, com ferramenta afetada; rota de contexto mostra estado pendente, efeito por ferramenta e caminho para documento complementar. E2E de referência externa agora verifica `/context/current`, cronograma bloqueado e visão geral disponível no caso sem documento pertinente. T19/T32 continuam parciais pela falta de extração/provenance completa por modalidade; T22 continua limitado à completude do programa tabular com terminador explícito.
- T25: E2E chama a rota autenticada real de upload de PDF privado com flags do cliente adulteradas, verifica persistência sem status oficial/compartilhamento e reconsolida SSOT sem mudar snapshot ou disciplinas oficiais.
- Corpus: fixture adiciona trechos oracle de fontes públicas Cebraspe/TCU (itens 2 e 4.1, p. 1) e FGV/SEDUC-SP (cap. 13, p. impressa 28); teste determinístico confere remuneração, vagas e modalidade. PDFs binários/hashes não foram versionados, portanto isto não prova seu pipeline integral.
- Verificações locais: `py_compile` dos seis Python alterados, parse JSON do corpus e `git diff --check` retornaram código 0. Frontend Vitest **6 passed**, TypeScript, lint e build retornaram código 0; lint/build exibiram avisos preexistentes. Uma execução inicial dos checks foi reprovada por diretório de trabalho incorreto; corrigido antes da execução válida. Backend pytest local continua indisponível (`No module named pytest`); E2E PostgreSQL aguarda CI. Os novos resultados ainda não estão confirmados no CI.
- Arquivos funcionais alterados: `backend/app/api/v1/endpoints/context.py`, `backend/app/api/v1/endpoints/questions.py`, `backend/app/services/ssot_engine.py`, `backend/tests/test_evidence_validation.py`, `backend/tests/test_ssot_homologation.py`, `backend/tests/test_ssot_phase01_integration.py`, `backend/tests/fixtures/evidence_reference_corpus.json`, `frontend/src/components/layout/active-study-context-bar.tsx`, `frontend/src/contexts/study-context.tsx`. Relatório atualizado em `docs/ETAPA_02_RELATORIO_HOMOLOGACAO.md`.
- Próxima ação concreta: revisar o diff consolidado, confirmar a matriz/status sem elevar evidência parcial, fazer um commit agrupado, push não-forçado para a branch draft e aguardar o CI do SHA publicado. Depois registrar o resultado final no checkpoint e relatório. Não fazer merge, deploy ou avançar para Etapa 03.
- CI do primeiro commit `1eb96bab4cc4fb5ca296f98ccffac8ad628e89f5`: workflow [48968308919](https://github.com/olyvyus-sam/olivioia/actions/runs/48968308919); frontend success (6 testes, TypeScript, lint/build), SSOT/PostgreSQL **103 passed, 1 failed, 0 skipped**, 19 warnings. A falha ocorreu no cenário negativo T30: a fixture original não continha tópico exclusivo de cargo irmão, portanto o texto incorreto não correspondia a tópico estrangeiro detectável. A asserção do endpoint corretamente retornou 201 na ausência dessa evidência adversarial; teste esperava 422. Falha preservada, não mascarada.
- Correção local ainda não publicada: PDF multipágina sintético agora inclui `Planejamento governamental` somente para Analista Técnico; expectativa de tópicos do cargo foi atualizada. Assim o cenário de resposta plausível fora do escopo realmente testa uma evidência existente em snapshot irmão. `py_compile` e `git diff --check` retornaram código 0. A correção precisa ser publicada e confirmada em novo CI antes de reclassificar T30/T25 ou qualquer resultado da rodada como aprovado.

## Retomada — verificação final do checkpoint e workflow `48902622568`

- Estado verificado: checkout isolado `.etapa01b.ZgnUAuSL`, branch `feat/phase02-evidence-validation`, SHA `df8c745a9c98340da3f6cda6ddd97eee5a3b4959`; `git status --short` vazio. O checkout raiz foi preservado e não foi copiado/reaplicado.
- PR #3 continua aberto em draft, base `fix/phase01a-ssot-hardening`, head `df8c745a9c98340da3f6cda6ddd97eee5a3b4959`: https://github.com/olyvyus-sam/olivioia/pull/3. Sem merge ou deploy.
- Workflow [48902622568](https://github.com/olyvyus-sam/olivioia/actions/runs/48902622568) terminou com os dois jobs aprovados. Backend/PostgreSQL: **103 passed, 0 failed, 0 skipped**, 19 warnings. Frontend: **6 testes aprovados**, TypeScript, lint e build aprovados. Suítes backend: `test_evidence_validation.py`, `test_ssot_homologation.py`, `test_ssot_phase01_integration.py`.
- `git diff --check` executado após a atualização documental: código 0. O ambiente local continua sem `pytest`; não se declara execução local da suíte.
- O relatório agora referencia explicitamente o CI do SHA corrente e mantém T19/T22/T30/T32/corpus diversificado como limitações, sem declarar homologação. T25 permanece evidência focada de rejeição de promoção privada, não fluxo completo de upload.
- Limitações que impedem encerramento/homologação: cobertura completa por modalidade e universo documental não demonstrada; avaliação semântica de qualidade do texto pedagógico final não demonstrada (a fronteira de geração é sintética); corpus de 14 casos é pequeno e não diversificado em PDFs; ausência de proveniência individual implementada para vários metadados (valores são omitidos); não houve chamada Gemini real; os 32 cenários não foram executados como bateria integral em corpus de referência.
- Próxima ação concreta: commit e push somente da atualização documental, confirmar novo CI e manter PR draft aberto para auditoria O.SAM.

## Retomada atual — resultado do CI da correção

- SHA funcional: `8192e94ddc560e74b6009bfc735da7f112c224ea`. Workflow [48969095072](https://github.com/olyvyus-sam/olivioia/actions/runs/48969095072), ambos jobs aprovados: PostgreSQL/SSOT **104 passed, 0 failed, 0 skipped**, 19 warnings; frontend **6 passed**, TypeScript, lint e build aprovados.
- T25 foi exercitado na rota HTTP autenticada real com PDF sintético privado e flags de cliente adulteradas; CI confirmou que o documento persiste sem validação oficial/compartilhamento e a reconsolidação preserva snapshot e fatos oficiais.
- T30: após a falha documentada do SHA anterior, a fixture passou a conter `Planejamento governamental` exclusivamente no Analista. O cenário real da rota/gerador, com resposta do provedor controlada, confirmou o bloqueio HTTP 422 e ausência de persistência do texto do cargo irmão. O controle demonstrado passou; a avaliação de uma amostra oriunda de chamada Gemini real permanece pendente.
- T19/T32 permanecem parciais por cobertura incompleta da matriz documental/provenance por modalidade e campo. Dos 32 cenários, 29 estão integralmente demonstrados dentro dos critérios e evidências descritos individualmente no relatório; 3 permanecem parciais: T19, T30 e T32. Não declarar a Etapa 02 homologada.
- Após esse CI, relatório e checkpoint foram atualizados; próxima ação: revisar/commitar/publicar a atualização documental e confirmar CI do SHA final, com PR #3 aberto em draft. Não fazer merge, deploy ou iniciar Etapa 03.

## Confirmação do SHA documental

- No SHA `91d31b2ef7d0e9138a4f9a8d2172e55946c7b062`, workflow [48969683582](https://github.com/olyvyus-sam/olivioia/actions/runs/48969683582) passou nos dois jobs: PostgreSQL/SSOT **104 passed, 0 failed, 0 skipped**, 19 warnings; frontend Vitest **6 passed**, TypeScript, lint e build aprovados. As três suítes backend configuradas foram executadas integralmente.
- Mantém-se a conclusão limitada: T25 aprovado; controle T30 aprovado com provedor simulado, sem avaliação de Gemini real; T19/T32 parciais; 29/32 critérios integralmente demonstrados nas definições específicas do relatório. Etapa 02 segue não homologada.
- Próxima ação: conferir o CI do commit documental final e encerrar a retomada sem merge, deploy ou avanço para Etapa 03.
## Retomada O.SAM — quatro não conformidades (2026-12-12)

- Ponto de partida confirmado: checkout isolado `.etapa01b.ZgnUAuSL`, branch `feat/phase02-evidence-validation`, HEAD `3cbb85e6a1ba74e5f16eaf34c13e17499230bbd5`; status inicial limpo. Sem commits posteriores ao SHA auditado. Checkout raiz preservado.
- PDFs oficiais de referência obtidos por HTTPS e adicionados em `backend/tests/fixtures/reference_pdfs/`: TCU/Cebraspe AUFC (53 páginas, SHA-256 `96a62df769b4be7f5d74c393526dd0ebd6f9a0c8872df6c328af6d3c71fb6e9b`) e FGV/SEDUC-SP PEFM retificado (113 páginas, SHA-256 `dc804c688be504be1e5dc60e12c102e34474866b188a8e9157c8b21d39c7500`). URLs oficiais e páginas esperadas fixadas no corpus. O TCU confirma cargo/cargo-orientação na p. física 1, remuneração na p. 2 e vagas na p. 3.
- NC-01: extração por rótulos em texto de páginas oficiais verificadas; cada candidato passa por `evaluate_evidence`, verifica versão, página, hash, documento e escopo. Valores/excertos/evidências ficam no snapshot e em `exam_provenance_records`; conflito e pendência não são promovidos. Readiness injeta estados dinâmicos sem bloquear ferramentas independentes. Novo teste foca transição de PENDING para VALIDATED e metadados no E2E TCU. Pendente execução PostgreSQL no CI.
- NC-02/T30: endpoint usa gate positivo determinístico para tópico, resposta correta, justificativa e referência; títulos curtos são tratados e temas irmãos identificados por frase/termos, permitindo menção explicitamente comparativa. Casos ambíguos passam por revisor estruturado independente via `ollama_service` (`evidence_validation`); schema/página/claims inválidos, timeout e indisponibilidade falham fechados. Gemini efetivo não disponível: variáveis de credencial ausentes (checagem de presença, sem impressão de valores); amostra real do provedor continua pendente. Testes controlam somente a fronteira externa e mantêm rota/gerador/persistência reais.
- NC-03: fixtures originais inteiras têm testes de parsing integral. Foi acrescentado E2E PostgreSQL/ASGI com PDF TCU inteiro pela rota autenticada de upload, revisão de origem, consolidação SSOT e provenance de remuneração. A referência a programa externo continua coberta pelo E2E existente com PDFs sintéticos reais e pipeline canônico; não foi encontrada uma publicação externa associada ao edital TCU/FGV fixado que possa substituir essa fixture. Execução de backend pendente de CI.
- NC-04: barra apresenta todas as pendências em região rolável, total, explicação por campo/ferramenta e ação; link abre modal de upload com concurso/cargo e `notice_id`; resposta do upload dispara refresh do contexto. `notice_id` passou a ser retornado pela listagem de catálogo. Responsividade usa altura limitada à viewport; falta teste automatizado específico da UI móvel.
- Testes locais nesta retomada: `py_compile`, JSON do corpus e `git diff --check` passaram. Após corrigir a ordem e estabilizar o hook, Vitest **6/6**, TypeScript, lint e build passaram; os warnings de hooks restantes já estavam presentes no código e não correspondem ao novo efeito; Next avisa que o lockfile não fixa todas as dependências SWC. Execução local backend impedida por `ModuleNotFoundError: httpx`; nenhum backend é declarado aprovado localmente. Gemini ausente. Próxima ação: publicar um único commit/push não-forçado, aguardar CI do SHA e atualizar contagem/matriz. T19/T30/T32 não serão reclassificados antes da evidência.
- Arquivos de código alterados: `backend/app/services/ssot_engine.py`, `backend/app/services/evidence_validation.py`, `backend/app/services/exam_notice_parser.py`, endpoints `catalog.py`, `context.py`, `questions.py`, testes `test_evidence_validation.py` e `test_ssot_phase01_integration.py`, corpus JSON/PDFs, página de concursos, barra de contexto e `study-context.tsx`.
- CI do SHA `6b1003a6ce27d6fd81fdc90f95ec00783223d109`, workflow `49007024041`: frontend passou (6 testes, TypeScript, lint, build). Backend falhou durante coleta antes de executar testes porque a parametrização `test_generated_question_requires_positive_topic_key_justification_and_reference` declarava 2 nomes para 3 valores. Falha registrada; decorador corrigido para incluir o contexto do tópico. Próxima atividade: commit corretivo, push sem force e nova execução CI. Não há aprovação backend deste SHA.

## Fechamento desta retomada — CI `49011946272`

- HEAD publicado: `7e9f6594d4074640574a80737147fc5545128cb4`; branch `feat/phase02-evidence-validation`; working tree limpo. PR #3 permanece aberto e draft; checkout raiz preservado.
- Corrigidas as fixtures/expectativas apontadas pelo CI: páginas extraídas sem documento oficial permanecem `PENDING`; tópicos de teste usam o schema real; pergunta integrada cita a página da evidência e explica o distrator; comparações do PDF respeitam a caixa original.
- O PDF TCU identificou incompatibilidade real no verificador de pertinência: o cabeçalho oficial é “Edital nº 1 – TCU/AUFC, de 24 de outubro de 2025”. `verify_document_pertinence` agora aceita número e ano separados por frase intermediária limitada a 12 tokens, mantendo correspondência de número/ano. Regressão adicionada a `test_06_pertinence_rejects_other_exam_same_domain`.
- CI final: [workflow 49011946272](https://github.com/olyvyus-sam/olivioia/actions/runs/49011946272), ambos jobs aprovados; PostgreSQL/SSOT **123 passed, 0 failed, 0 skipped**, 19 warnings; frontend **6 passed**, TypeScript, lint e build aprovados. `py_compile` e `git diff --check` passaram; pytest local segue indisponível (`No module named pytest`).
- Rodadas anteriores preservadas: `49009793029` (115 passed/8 falhas; schema/expectativas de testes), `49011028968` (121/2; capitalização TCU), `49011452949` (122/1; formato oficial do edital). Causas corrigidas e reexecutadas no CI final.
- NC-01: evidência CI de transição de campo para proveniência validada e remuneração/vagas TCU; permanece parcial para cobertura universal de modalidade, OCR/ilegibilidade e formas de rotulagem.
- NC-02/T30: gerador/rota e gates fail-closed com provedor controlado passaram; falta amostra real Gemini (indisponível no ambiente isolado). Parcial.
- NC-03: PDF TCU integral passou por upload, revisão de origem, consolidação e proveniência. Complemento/pesquisa com PDFs sintéticos reais passou no fluxo anterior; não há edital público real com remissão externa demonstrado aqui. Parcial.
- NC-04: pendências completas, CTA contextual e refresh passaram nos checks frontend; teste automatizado de viewport móvel ausente. Parcial.
- Contagem mantida: **29/32 integralmente demonstrados**; T19, T30 e T32 permanecem parciais. Não declarar Etapa 02 homologada.

## Correção direcionada O.SAM — NC-08 a NC-11 (2026-12-12)

- Referência histórica: `1d4c91648c003bf5e8259e33ba7bc9b5c66a54d5`. Checkout isolado `.etapa01b.ZgnUAuSL`, branch `feat/phase02-evidence-validation`. O worktree raiz contém alterações independentes e não foi editado. Nenhum processo anterior de testes estava ativo; não foi encontrado o handover de infraestrutura `/workspace/CODEX_ETAPA_02_INFRA_HANDOVER.md`.
- NC-08: `validate_official_generated_question` em `evidence_validation.py` centraliza identidade do tópico no snapshot, evidência, estrutura/citação, gate determinístico positivo, detecção de tópicos exclusivos de cargo irmão e revisão semântica. Geração individual, catálogo em lote, Tutor Virtual e conversão de flashcard usam o gate antes de persistir. Geração em lote mantém candidates em memória até terminar a rodada; resposta agora informa `requested_quantity` e `shortfall`. Simulados livres restringem pool/fallback a questões sem `exam_id`, snapshot ou tópico. Artefatos legados seguem excluídos do reuso contextual quando não validados no snapshot atual.
- NC-09: ainda parcial. A revisão distingue estado programático, mas o sistema não fornece ao revisor um corpus pedagógico externo confiável e com provenance suficiente para comprovar independentemente fórmulas/conceitos. Não se converteu declaração do modelo nem referência textual gerada em evidência pedagógica.
- NC-10: o workflow inclui `test_catalog_and_pipeline.py`, onde há teste pytest descobrível cobrindo o bloqueio de lote sem snapshot. O runner `run_all_25_tests()` foi corrigido para não tentar anunciar geração/reuso de 20 questões em fixture sem snapshot e sem questões autorizadas. O runner completo permanece script/manual; não foi conectado como teste pytest por depender do esquema e ciclo de vida de banco próprio ainda não isolado pelo workflow. Essa parte de NC-10 é parcial.
- NC-11: o revisor retorna estados internos distintos para conteúdo/escopo, evidência insuficiente, resposta contraditória, schema inválido, timeout, provedor indisponível e falha interna. Endpoints mapeiam estado técnico a 503/500 e conteúdo rejeitado a 422, com mensagens sanitizadas. Cobertura de teste adicionada; execução CI ainda pendente.
- NC-01/T19: readiness inclui matriz por prova objetiva, discursiva, didática e títulos, aplicabilidade de quantidade/pesos, além da extração por evidência de vagas, carga horária e cadastro reserva. Cobertura integral de modalidade/OCR/retificações permanece pendente. NC-06 preserva escopo local por cargo e especialidade.
- Regressão local: `py_compile` dos 11 arquivos alterados e `git diff --check` passaram. Pytest direcionado foi tentado e impedido por `No module named pytest`; não contar execução local nem aprovação. Não houve mudança frontend. NC-03/04 permanecem como registrados anteriormente: falta edital público com referência externa processado integralmente e teste de viewport móvel. Gemini real continua sem amostra autorizada/configurada. Contagem conservadora segue **29/32**, sem promover testes novos ainda não executados. Próximo passo: executar CI no SHA publicado, rever failures reais e atualizar resultado; PR draft, sem merge/deploy/Etapa 03.

### Confirmação documental subsequente

O checkpoint e o relatório foram publicados em commit documental descendente do SHA funcional acima. CI [49012441589](https://github.com/olyvyus-sam/olivioia/actions/runs/49012441589) passou também no commit documental: backend/PostgreSQL **123 passed, 0 failed, 0 skipped** (19 warnings); frontend **6 passed**, TypeScript, lint e build aprovados. Nenhum código funcional mudou depois do CI `49011946272`. O PR #3 permanece draft.

## Correção final direcionada O.SAM — 2026-12-12

- Referência histórica: SHA auditado `19672fba181575f81083c7ba1e5f9fa84f8e9872`; branch atual `feat/phase02-evidence-validation`; checkout isolado `.etapa01b.ZgnUAuSL`. Checkout raiz verificado e preservado, sem cópia ou reaplicação das alterações independentes.
- Código final publicado: `e11c26131d21e64bd26870987e4b9131256a6c06`. PR #3 permanece aberto e draft: https://github.com/olyvyus-sam/olivioia/pull/3.
- NC-05: geração oficial individual e em lote falha sem conteúdo/evidência, sem fallback estático, gabarito A ou referências/justificativas inventadas; questões novas passam pelo gate estrutural, citação de página e revisão semântica antes da persistência. Reuso, listagem, tentativas e simulados exigem `review_status=validated` no snapshot atual. O estudo livre mantém fallback isolado. Flashcards oficiais e conversão para questão também foram ajustados para falhar fechados; estudo livre preservado.
- NC-06: evidência de campo agora usa trecho local/linha de cargo, especialidade e escopo do documento. Cargo mencionado em outra parte da página não é prova; desconhecido fica `INCONCLUSIVE`/pendente. Candidato de edital com único cargo é scoped a esse cargo via relação do edital, sem ser tratado como comum a todos. Teste cobre linhas de dois cargos e salário/escolaridade distintos.
- NC-07/T30: escopo programático e fundamentação pedagógica estão separados no prompt e no gate. A citação deve corresponder à página e ao título documental conhecido. Revisão semântica continua fail-closed. Não houve chamada Gemini real; as respostas do revisor nos testes são controladas no cliente do modelo.
- E2E de upload e busca oficial real UFRN/COMPERVE não foi executado. A página pública foi identificada, mas o downloader local falhou na verificação TLS; não se desativou validação de certificado. O programa oficial é listado em https://www.comperve.ufrn.br/conteudo/concursos/ufrn_2025_22_23/programas.php e o edital em https://www.comperve.ufrn.br/conteudo/concursos/ufrn_2025_22_23/edital.php. Portanto NC-03 segue parcial.
- NC-04/T32: o componente já lista todas as pendências com efeitos e link contextual de concurso/cargo; não houve alteração de UI. Não existe Playwright/jsdom/happy-dom instalado no checkout para um teste automatizado de viewport móvel; NC-04 segue parcial.
- Testes locais: `py_compile` e `git diff --check` passaram. `python3 -m pytest backend/tests/test_evidence_validation.py -q` não pôde executar: `No module named pytest`. Frontend local: 6 Vitest passaram; TypeScript, lint e build passaram (warnings de lint já existentes).
- CI do SHA final: [49031881590](https://github.com/olyvyus-sam/olivioia/actions/runs/49031881590), ambos jobs aprovados. Backend/PostgreSQL: **135 passed, 0 failed, 0 skipped**, 19 warnings; frontend: **6 passed**, TypeScript, lint e build aprovados.
- Falhas de CI não ocultadas: `49026963046` teve 4 falhas de fixtures/escopo; `49031110027` teve 1 falha de citação no teste externo. Corrigidas no SHA subsequente e reexecutadas com sucesso em `49031881590`.
- Matriz 32 cenários: **29/32 integralmente demonstrados** conforme matriz anterior; T19, T30 e T32 permanecem parciais. NC-01/02 mantêm evidências anteriores; NC-05 e NC-06 melhoraram com os gates e testes desta rodada. NC-07 permanece parcial sem material real avaliado pelo Gemini. Nenhuma homologação declarada.
- Limitações para a próxima sessão: executar E2E com PDF público UFRN e complemento sob TLS válido; adicionar teste de viewport móvel com browser/DOM de teste disponível; avaliar amostra pedagógica Gemini autorizada com referência independente; expandir escopo das regras de campos por modalidade e asserções de lote.

### Verificação final da missão NC-08 a NC-11

- SHA funcional final: ae8c4dcc24d3e0570bc2fce4902fa8bf287ae948. CI [49041380780](https://github.com/olyvyus-sam/olivioia/actions/runs/49041380780): backend/PostgreSQL 147 aprovados, 0 falhas, 0 ignorados, 19 warnings; frontend 6 aprovados; TypeScript, lint e build aprovados.
- Os workflows 49039404109 e 49039915336 falharam com regressões reais dos novos testes; os resultados foram investigados e corrigidos nos commits d1fa123fd3abef117de4ebf63b39f8c2bc2a9b57 e ae8c4dcc24d3e0570bc2fce4902fa8bf287ae948. O CI final passou no SHA informado. O worktree ficou limpo após o commit de código.
- PR #3 segue aberto em draft; a descrição já registra o SHA funcional, o HEAD documental e os respectivos CIs. O relatório de homologação contém a mesma evidência e as limitações. Não fazer merge/deploy nem iniciar Etapa 03.
- Situação: 29/32 cenários integralmente demonstrados; T19/T30/T32 parciais. NC-09 permanece impeditivo por ausência de corpus pedagógico independente com provenance; NC-10 é parcial porque run_all_25_tests permanece manual; NC-03/04 e avaliação Gemini real também dependem de evidências externas. Não declarar pronta para auditoria.

## Encerramento controlado — missões 02-D/02-E/02-F (2026-12-13)

- Checkout isolado confirmado: `.etapa01b.ZgnUAuSL`, branch `feat/phase02-evidence-validation`, base HEAD `c0138f32a524bda708776c550d487aefed64b56c`, limpo antes desta rodada. Checkout raiz e suas alterações independentes preservados.
- D1: removida a referência inexistente `batch_20_reuse`. O runner usa uma questão sintética persistida, pendente e sem snapshot oficial para a prova de bloqueio/reuso e para o histórico de respostas dos dois usuários. A limpeza por exame preserva a asserção de contagem. O runner agora exige exatamente 25 resultados/assertions.
- D2: `run_all_25_tests()` tornou-se pytest-coletável. A execução confirma `ENVIRONMENT=test`, `SSOT_TEST_DATABASE_URL == DATABASE_URL` e banco base `olivio_ci`/`olivio_test`; cria um banco PostgreSQL separado com nome UUID, aplica migrations, completa somente objetos ORM necessários à fixture de catálogo, redireciona factories de sessão durante o runner e elimina o banco UUID em `finally`. O banco compartilhado com testes de migrations não é alterado.
- D3: questões novas, links de tópico e exposições do usuário agora compartilham a transação; falha na escrita de exposição não confirma previamente as questões. `new_entities` está inicializada em todos os ramos. Questões rejeitadas permanecem fora do array de persistência; contagem devolvida continua sendo o tamanho realmente selecionado e calcula `shortfall`. Testes antigos de equivalência individual/lote, cargo irmão e falhas tipadas foram preservados. Concorrência/falha parcial abrangente para todos os consumidores permanece sem evidência dinâmica nova.
- D4/T19/NC-06: ampliada a regressão parametrizada para modalidades suportadas objetiva, discursiva, didática, títulos e combinações; asserções cobrem preservação dos estados dos campos e prontidão por ferramenta. Extração com evidência por cargo, tabela/multipágina, conflito e retificação mantém as fixtures/testes já existentes. A cobertura total de OCR, cargos semelhantes/especialidades e todos os formatos documentais segue parcial.
- E1/E2/NC-09: criado corpus curado compacto no serviço `pedagogical_reference_corpus.py`, para juros compostos (BCB, glossário, página impressa 40), princípios administrativos (Constituição, art. 37) e redação/norma-padrão (Manual da Presidência). O validador separa trecho de autorização SSOT e evidência pedagógica, valida integridade SHA-256 dos trechos, exige IDs citados existentes e rejeita referências fabricadas. Adicionado oráculo `Decimal` estreito para questão não ambígua de aplicação única em juros compostos, sem adivinhar dados ausentes. Testes parametrizados exercitam citação válida, citação fabricada, ausência de citação, hashes e cálculo.
- Limitação do corpus: URLs e localização estão registradas no código; o hash é do trecho fixado, não dos bytes integrais das fontes. O download HTTPS das três fontes expirou com zero bytes. A proveniência integral permanece parcial; snippets não são classificados como ingestão de documentos originais.
- E3/T30: uma checagem única confirmou ausentes `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `LITELLM_MASTER_KEY` e `LITELLM_BASE_URL`; nenhum request foi feito. O handover `/workspace/CODEX_ETAPA_02_INFRA_HANDOVER.md` não existe. Chamada Gemini real não executada.
- F1/NC-03: consulta externa continuou sem download seguro de PDFs locais; não repetir tentativa TLS UFRN. O TCU/FGV e seus testes integrais existentes permanecem válidos para seus documentos, mas nenhum deles demonstra ainda programa publicado como complemento externo no fluxo real.
- F2/NC-04/T32: não há Playwright, browser Chromium ou runner DOM instalado no checkout; o workflow existente executa Vitest/TypeScript/lint/build e não jornada de browser. Nenhum viewport móvel foi simulado ou contado.
- Verificações desta rodada: `git diff --check` e `python3 -m py_compile` nos cinco arquivos Python alterados passaram (código 0). `python3 -m pytest ... --collect-only` foi impedido antes da coleta: módulo pytest ausente. Sem execução Gemini, browser, download integral nem teste PostgreSQL nesta sessão. CI ainda não executado no SHA novo.
- Estado conservador: 29/32 cenários integralmente demonstrados; T19, T30 e T32 permanecem parciais. NC-08 recebeu correção de atomicidade; NC-10 passa a ter runner coletável, mas aguarda CI; NC-09 tem mecanismo/corpus mínimo parcial, sem hash original nem avaliação dinâmica real. Etapa 02 não está pronta para auditoria independente.
- Próxima ação concreta: validar diff, agrupar código + este registro + relatório em um único commit, push fast-forward autorizado para a branch draft, aguardar CI no SHA e registrar no PR o resultado final sem novo commit documental. Sem merge, deploy ou Etapa 03.

### CI inicial da missão — workflow `49045192048`

- SHA `aad8379a5825b614b5cf803efffef9225cdec7be`: frontend passou (6 testes, TypeScript, lint e build). Backend/PostgreSQL: **158 aprovados, 2 reprovados, 0 ignorados**, 20 warnings; não aprovado.
- Falha 1: `Base.metadata.drop_all()` encontrou dependência circular preexistente entre `documents` e `disciplines`. Removido o drop global; o banco é efêmero por job e o runner limpa seus dados de teste.
- Falha 2: teste de monitoramento recebeu uma conexão asyncpg associada a outro event loop. O runner agora dispõe da engine após executar; essa correção aguarda confirmação no CI seguinte.
- Nenhuma falha foi mascarada. O workflow seguinte deve validar o commit corretivo antes de atualizar o estado do PR.

### Segundo CI — workflow `49045584242`

- SHA `9633c7fd3ec28c8407cb15c35890e01563a52588`: frontend passou; backend/PostgreSQL **159 aprovados, 1 reprovado, 0 ignorados**, 19 warnings. A correção de ciclo/event loop removeu as duas falhas anteriores.
- O runner executa, mas falha no primeiro upload: o cabeçalho de `SAMPLE_NOTICE_TEXT_BASE` usava “Fundação Escola Técnica”, instituição não reconhecida pelo parser de identidade atual. O texto sintético foi ajustado para `PREFEITURA MUNICIPAL DE LIBERATO`, padrão reconhecido, mantendo edital e ano. A falha funcional não foi contornada por mock ou remoção do fluxo.
- Novo CI obrigatório após a correção. Estado de homologação continua pendente, 29/32; nenhum cenário é elevado antes de execução verde.

### Terceiro CI — workflow `49047871239`

- SHA `7db3b6b02fe12800242809e4be3d5dcb7934cc54`: frontend passou; backend/PostgreSQL **159 aprovados, 1 reprovado, 0 ignorados**, 19 warnings. O cabeçalho corrigido foi identificado, mas a pipeline bloqueou na checagem de schema SSOT: `Base.metadata.create_all()` não substitui as migrations oficiais requeridas pelo serviço.
- A tentativa seguinte executou `alembic upgrade head` no PostgreSQL compartilhado, revelando divergências preexistentes entre migrations e modelos atuais (`users.cpf`, `questions.paper_id`, tabelas ORM de eventos). Falharam o runner e testes seguintes porque a versão 015 era alterada para 016 durante a suíte. A migration 016 exploratória foi removida: esta missão não autoriza ampliar schema comercial nem alterar o alvo histórico dos testes.
- O runner foi isolado em um banco PostgreSQL UUID efêmero; nele migrations criam objetos SSOT, ORM completa os objetos da aplicação e ajustes de compatibilidade ficam limitados à fixture de teste. O banco principal da suíte e a revisão 015 permanecem intocados. Aguarda CI.
- CI `49049685736`, SHA `bb1155761c55fe226ee92917e26f8423ea52dd4f`: **159 aprovados, 1 reprovado, 0 ignorados**; frontend 6 aprovados, TypeScript/lint/build passaram. O runner percorreu upload, identidade, deduplicação e etapas, e então encontrou que os cenários legados 19–20 presumiam plano oficial após upload estudantil não verificado (`user_plan_a is None`). A expectativa era incompatível com Fail-Closed; será alterada para exigir ausência do plano e notificação de pendência. O provider Ollama será substituído somente no limite externo por indisponibilidade sintética, mantendo o parser/pipeline reais.
- CI `49051985822`, SHA `3fa02089cc95c24676dabfffa5e9c040d90f4ad7`: **159 aprovados, 1 reprovado, 0 ignorados**; frontend 6 aprovados e demais checks passaram. Após alinhar 19–20, falhou cenário 02: uma fixture privada de aluno B esperava deduplicação com edital não verificado de aluno A. Isso também contradiz isolamento documental. Os cenários 02–04 serão adaptados para confirmar que SHA/nome/fingerprint de material privado não o promovem ao catálogo compartilhado; notificações permanecem pendentes. O worker de background ficará desativado nestas verificações de fila.
- CI `49101544795`, SHA `24a716cc05f9b3272c354de3743a33f701652b4b`: **159 aprovados, 1 reprovado, 0 ignorados**; frontend passou. Cenários 02–04 agora confirmam que fonte privada não é compartilhada. Falha em cenário 06 porque o parser retorna título do cargo com requisitos anexados; o teste passará a verificar prefixo do cargo, mantendo o mesmo escopo e sem retirar assertiva.
- CI `49101998552`, SHA `37072aaef53a9525ba38d11cd304ff0bd8152e55`: **159 aprovados, 1 reprovado, 0 ignorados**; frontend passou. A asserção do cargo passou; o runner avançou ao cenário 09 e expôs outra diferença ORM/migration (`questions.question_number_in_paper`). A fixture PostgreSQL UUID agora completa de forma genérica as colunas e índices ORM ausentes, somente nesse banco descartável, sem alterar migrations/revisão 015 ou o banco compartilhado.
