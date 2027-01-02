# MOY — Auditoria Independente Final de Segurança, Qualidade e Prontidão Operacional RIP-002 G/H

**NO-GO TÉCNICO.** CI verde e recuperação parcial reproduzida. A comprovação de jornada exclusivamente visual falhou na revisão do roteiro. Faltam provas de eliminação contratual, segregação no índice e recuperação de operações concorrentes. A decisão comercial cabe ao proprietário após ratificação.

## Escopo e cadeia

Misscat, fix/moy-rip-002-integrated-candidate em 0b3144f6fa84cfea67059182bff3102e4d27ab59, documentação d981c211f0e3032dcf2bb0b592404e7aa26babb3. Ambos conferidos em worktrees e ls-remote. Fechamento descendente altera somente MOY_RIP_002_ENCERRAMENTO_PENDENCIAS.md. Clone independente, fsck completo, diff e histórico em audit-final-0b3144f. Consultados relatórios de correção, reconciliação, encerramento e continuidade. Os manifestos anteriores validaram 22/22, 23/23 e 159/160. next.private é dinâmico. Preservar original e fechar logs antes de assinar novo lote. Os hashes autenticam os bytes comparados. Falta atestação conjunta de imagem, montagem, SHA e execução. A API AG tem imagem de base anterior com montagem /app. Exigir digest do conteúdo montado antes de atribuir E2E ao SHA.

O merge 513fe04 tem pais 713b8fb e 9c6657b. A diferença do segundo pai traz os 18 commits. A reconstrução remerge identificou contratos API e tela, pipeline e ferramentas de resumo. 5f3f7b7 ajustou catálogo, pipeline, contratos administrativos e testes. O teste jurídico mudou hash e adicionou verificações de foro e provedor. Exigir ratificação da versão documental contra o contrato aprovado.

|Revisões exclusivas em ordem inversa|Efeito a conferir no integrado|Risco residual|
|---|---|---|
|9c6657b, b91cb42, 752dcb8|flush, ligação e falha de anexo complementar|promoção indevida ou perda de escopo|
|20fd92e, ec31087, 4f45420|texto, contexto e extração IA|seleção de edital e origem|
|e35a91a, ab766b7, 38f052e|cargo, upload e busca por concurso|onboarding com mais de um edital|
|870b84c, 6582ce4, a93a319|cargo complementar e rotas por ID|fallback entre versões|
|006d384|ocultação por assinante|visibilidade para outros matriculados|
|32d7b86|CSRF em FormData e POST|validar também upload na UI|
|cb3006d, 53800d1, 4f1d533, 75313f7|texto, template e compatibilidade de gestão|aceites antigos e novos|

## Ratificação das declarações de aprovação

|Etapa|Declaração|Independente|Evidência, risco e ação|
|---|---|---|---|
|1|PASS|PARTIAL|Ancestralidade e workflows confirmados. Vincular execução às imagens, concluir verificação de material sensível e regressão dos conflitos|
|2|PASS|PARTIAL|Matriz abaixo. Validar os casos sem cobertura dedicada|
|3|PASS|PARTIAL|Restauro e delta sintético aprovados. Faltam atualizações concorrentes e restauração operacional|
|4|PASS|PARTIAL|Evidências de recuperação positivas e negativas em execuções distintas. Exigir ciclo vinculado à mesma coleção e revisão|
|5|PASS|FAIL de comprovação|Roteiro preenche respostas por PATCH programático com gabarito. Repetir visualmente em cópia exclusiva|
|6|PASS|PARTIAL|Testes do gateway aprovados. Falta operação de descarte comprovada|
|7|PASS|PASS nas suítes delimitadas|482 backend e 59 frontend. Ensaios de ambiente descritos abaixo|

## Regressão

Actions push Platform 53292405858 e SSOT 53292405948 com quatro jobs aprovados. A consulta por SHA retornou ambos. Os logs da plataforma registram 371, 56 e 55. SSOT paralelo com 160 sobrepostos. Na reprodução usei clone isolado, rede Docker interna, PostgreSQL 16 descartável, Redis e API de testes. run contém manifesto de seleção. Principal inclui test_moy_rip_001.py, integração exclusiva test_ssot_phase01_integration.py, comercial inclui test_commercial_access.py. A suíte principal exclui da primeira chamada essas últimas duas e quatro arquivos comerciais que entram nas outras chamadas.

- run.log 371 aprovados. Integração inicial falhou por ausência de Git. Retomada como dono da cópia teve nove erros de permissão de storage. ssot3.log 56 aprovados após storage exclusivo.
- comercial inicial 49 aprovados e seis falhas de documentos legais. Nome alternativo do banco recusado pela proteção em 34 casos, com nove falhas e 12 aprovados. Terceira tentativa repetiu seis falhas. commercial4.log 55 aprovados após banco novo e BRAND_NAME=MOY do CI. Variação conjunta impede atribuição causal exclusiva. A tentativa prévia fora de loopback havia acionado 16 erros da suíte principal. Proteções preservadas.
- Resultado válido 371 + 56 + 55 = 482 sem skips reportados, 21, 18 e 18 avisos por grupo. Vitest 59 em dez arquivos, tipos, lint e build concluídos usando dependências existentes com lock coincidente. Build registrou aviso de patch de lock. Testes de provedores e parte da proveniência usam doubles e monkeypatch. Nenhum consumo Pro adicional.
- Inventário privado em sec.list, blobs.tsv, sec.diff, run, run.log, ssot3.log, commercial4.log, front.log, build.log. O manifesto separado exclui credenciais, dump, identificadores e logs brutos.

## Segurança

Os 32 caminhos provêm do intervalo ecf027d^..e049dec em backend/app. blobs.tsv contém caminho, SEC, candidato e base produtiva por objeto. 22 iguais e dez evoluídos no integrado. Zero correspondências exatas na base produtiva. Isso exige revisão de equivalências. A referência de imagem anterior é 9c6657b. A auditoria comportamental utilizou exclusivamente dados de teste. Alto risco residual de privacidade até demonstração de todos os consumidores. Autorizações administrativas e MFA têm cobertura por test_admin_requires_mfa_and_scoped_session. CSRF por test_b1_6_missing_csrf_rejected_for_cookie_mutation e expiração por test_expired_entitlement_does_not_upgrade_trial. Exigir controles positivos e negativos no mesmo navegador para cada nova operação.

Cada linha segue caminhos de backend/app. E significa api/v1/endpoints e S services. Igual significa controle da referência preservado no blob. PASS limitado à regressão indicada. PARTIAL identifica falta de teste direto do consumidor. Produção requer comprovação comportamental separada nas 32 linhas. Risco A alto e M moderado. Evidências por nome em tests/test_moy_rip_001.py, test_commercial_access.py e test_ssot_phase01_integration.py.

- P private_material_and_derivatives. L private_pool_and_licensed_mirrors e mirror_requires_live_grant. T expired_question_preserves_attempt. O simulated_exam_retry_requires_questions_and_ownership. V external_research_resolution_is_limited_to_the_proven_position. Q sequential_dedup_reuse_admission_expiry_and_question_quota. G study_guide_uses_rip_evidence_and_exposes_provenance. R tutor_rag_uses_rip_cross_sources_and_returns_provenance. U study_session_simulado_consumes_rip_orchestrator. B private_questions_not_shared. Para testes indiretos, executar o mesmo cenário pelo consumidor indicado com dois titulares antes de fechar a linha.

|Arquivo|Referência e finalidade|Candidato e diferença|Risco|Teste|Parecer|
|---|---|---|---|---|---|
|E audio_summary|assinante autenticado|igual|M áudio privado|P indireto|PARTIAL|
|E board_intelligence|questão reutilizável|igual|M contagem|B indireto|PARTIAL|
|E catalog|escopo de questões|fallback por cargo e ocultação por vínculos|A versão cruzada|V indireto|PARTIAL|
|E documents|titular de upload|igual|A compartilhamento|P indireto|PARTIAL|
|E error_notebook|questão autoral e reuso|igual|M histórico|T indireto|PARTIAL|
|E flashcards|documentos privados e públicos|igual|A derivados|P indireto|PARTIAL|
|E intelligence_engine|escopo de prática|adiciona evidência RIP por tema de prova|A contexto de terceiro|U indireto|PARTIAL|
|E lei_seca|origem particular|igual|M vinculação|P indireto|PARTIAL|
|E question_gateway|identidade e validade|igual|A licença|Q indireto|PARTIAL|
|E questions|contexto e titular|igual|A leitura|B|PASS|
|E rag|usuário autenticado|expõe proveniência e fontes|A metadados privados|R indireto|PARTIAL|
|E simulated_exams|disponibilidade e dono|igual|A retomada|O|PASS|
|E study_sessions|origem e disponibilidade|orquestrador com concurso do plano|A artefatos cruzados|U|PARTIAL|
|S agent_orchestrator|origem privada|igual|M redistribuição|P indireto|PARTIAL|
|S autonomous_hack_pipeline|reuso|igual|M corpus|B indireto|PARTIAL|
|S banca_dna_engine|reuso|igual|M estatística|L indireto|PARTIAL|
|S board_statistical_engine|reuso|igual|M agregação|L indireto|PARTIAL|
|S catalog_pipeline|privacidade e documento compartilhado|integra anexo e validação de tópicos por cargo|A vínculo automático|V indireto|PARTIAL|
|S content_access|escopo por matrícula|auto_compute=False evita recomputar na leitura|A snapshot ausente|L e P mais teste de matrícula ausente|PARTIAL|
|S contest_dna_service|questão autorizada|igual|M contexto|B indireto|PARTIAL|
|S document_provenance|titular e vigência|igual|A autoria|unverified_authorial_document_links_remain_unverified_and_separate|PASS|
|S moy_intelligence_engine|snapshot autoral e prática|igual|A tentativa|O e T|PASS|
|S pedagogical_retrieval|snapshot do matriculado|consulta sem cálculo automático|A posição incorreta|G e R com substituições|PARTIAL|
|S qdrant_client|filtro por usuário|igual|A revogação|P indireto|PARTIAL|
|S question_dedup|contexto de usuário|igual|M duplicação|B indireto|PARTIAL|
|S question_gateway/gateway_service|admissão e cache vivo|revalida capacidade em acerto de 60 s|A licença e quota|Q e sequential_dedup_is_process_local_and_respects_global_quota|PASS de admissão|
|S question_gateway/selection_engine|prática e validade|igual|A expiração|L indireto|PARTIAL|
|S question_generator|origem privada|igual|A conteúdo derivado|B indireto|PARTIAL|
|S rag_engine|titular e trechos|combina RIP por usuário e disciplina e grava proveniência|A revogação posterior|R com substituições|PARTIAL|
|S student_strategy_engine|reuso|igual|M recomendação|L indireto|PARTIAL|
|S study_guide_generator|contexto do aluno|combina extratos oficiais e RIP|A atribuição|G com substituições|PARTIAL|
|S summary_generator|proveniência|igual|M referências|P indireto|PARTIAL|

## Dados e recuperação

Em rip002-closure-ag-evidence, ma_117_tables_diff.json relata 117 tabelas, 1680 colunas, 371 constraints, 504 índices e 12 triggers. Verificar hashes contra o manifesto original antes de usar. Ensaio independente em PostgreSQL 16 interno. Migração real até 027_contract_schema e teste de transição histórica com Git. Clone descartável do mesmo dump em rat_source e rat_copy, antes das inserções. delta.sql criou dez linhas sintéticas após o backup. A assinatura contém a referência de pagamento. O lote inclui webhook, evento, direito, plano, oferta, template, versão, contrato e aceite. recover3.py calculou diferenças por tabela e aplicou o lote em transação por chave primária duas vezes. replay3.log registra dois replays e igualdade nas 117 tabelas por conjuntos de linhas COPY. Schema completo normalizado por pg_dump -s idêntico, 198 FKs, zero índices inválidos, sequências equivalentes na consulta pg_sequences. O ensaio inicial com a base ainda usada pelas suítes divergiu em direitos. A repetição usou cópias congeladas. A tentativa intermediária com JSON falhou antes do commit. Guardar esses resultados.

O exercício depende de acesso à origem íntegra e cobre inserções com os mesmos IDs. Conjuntos ignoram multiplicidade em tabelas sem chave. A leitura de pg_sequences não abrange is_called. A prova de baixo nível ainda precisa de updates, estornos, cancelamentos, exclusões, duplicatas com mesmo evento e UUID distinto, ordem de commit, concorrência, reconciliação do PSP e contagem por titular. Nenhum webhook financeiro real foi enviado. Exigir restauração ponta a ponta com aceites por hash, MFA, assinaturas em atraso e direitos por período.

## RAG e jornada

mb_qdrant_part1.py usa upload por conta de teste. Preservar os primeiros zero hits e a recuperação positiva separadamente. O arquivo positivo registra quatro blocos, três acertos e página 2. O ensaio posterior registra três após reinício e zero após revogação com 204. A indisponibilidade sem fontes exige rotulagem de lacuna. Não há aqui repetição independente de Qdrant ou da geração. Para reproduzir, provisionar índice vazio exclusivo, gerar vetores locais com documento autorizado, repetir ingestão e comparar IDs e páginas. Consultar por dois titulares, dois concursos e dois cargos, reiniciar e repetir. Revogar e conferir banco, índice, derivados e histórico. Testar falha e recuperação sem material Pro. A rede moy-ag-net já atende ao agente implementador e o wrapper aponta por padrão para outro ambiente. A cópia de regressão possui apenas banco e serviços sintéticos. Falta preparar fixtures e navegador próprios com bridge e frontend da mesma revisão. Não atribuir ao candidato o Firefox do checkpoint anterior. Validar Guia e Tutor com referência por página, ausência de suporte, recarga e histórico. Separar recuperação da geração com IA.

mc_journey_firefox.cjs linhas 135–147 usa o gabarito para compor as 30 respostas e grava progresso via fetch. Há clique de finalização e alternativa programática nas linhas 182–198. O log indica 21 acertos, 70%, duplicata 409. A conta aritmética 21/30 confere. Para aceitar H independente, remover o caminho alternativo do ensaio novo, interagir com 30 controles, provar a retomada visual e comparar a mesma tentativa no histórico e na base. Incluir titular distinto. Preservar os originais. A evidência de sessão concluída e as capturas de didática e larguras são pontuais. Exigir cronômetro, pausa, salvamento, conclusão, histórico e correção após recarga. Falta ensaio próprio desta rodada. Risco de certificar uma interface que não completa o fluxo.

## Retenção e consumo

Plano Pro confirmado pelo dono. Sem novos pedidos externos. md_license_clock_and_cancel.json informa 21 requisições locais, 76 itens entregues, 17 acertos e saldo oficial 19946 de 20000. Métricas locais e oficiais têm bases diferentes. Conciliar por ciclo e data antes de usar saldo. QG-01 usa coalescência concorrente e janela local limitada de 60 s e 128 chaves. A chave é provedor e filtros. O acerto revalida capacidade e a saída filtra cache vigente. Verificar escopo no consumidor. Há persistência técnica por item com teto de 30 dias em license_guard.py. Distinguir expiração de eliminação. Os testes cobrem admissão e limite, com adaptador simulado. A evidência de relógio e cancelamento é do executor anterior.

O código revisado possui limpeza por endpoint administrativo. Falta provar agendamento ativo, descarte de memória de todos os processos, espelhos, índices, derivados, cópias de segurança, temporários e logs. Operações deve revogar novas leituras na origem, distribuir invalidação, eliminar cópias abrangidas, preservar apenas histórico próprio autorizado, impedir retorno por restauração e registrar recibos de expurgo com prazo contratual confirmado por Jurídico. Este é um impedimento de licença.

## Encaminhamento, release e ponto de retomada

- Engenharia de segurança deve fechar os controles PARTIAL com testes de consumidor, inclusive uploads, erro, revogação e recuperação de metadados privados. Prioridade alta. Sem prova de incidente.
- QA deve provisionar cópia assinada isolada, reproduzir primeiro H visualmente com uma única tentativa, em seguida F e D. Critério de saída inclui fonte oficial, duas contas e persistência. O dono da plataforma deve disponibilizar a referência de build das imagens quando ausente.
- Dados deve ensaiar captura contínua do delta com marca de corte, replay concorrente, restauração íntegra e comparação ORM. Operações deve registrar tempos de indisponibilidade, RTO, RPO e capacidade disponível.
- Antes de qualquer release autorizado, preservar digests anterior e novo, conferir configurações obrigatórias por presença, aprovações legais, sessão e MFA. Ensaiar em cópia o upgrade, fazer backup verificado, congelar escritas na janela autorizada, reconciliar eventos externos e conferir integridade antes de abrir tráfego. Monitorar disponibilidade, filas, erros, autenticação, latência e pagamentos por 72 horas reais. Reverter para o par anterior somente com schema compatível ou base separada restaurada com delta ratificado. Não usar downgrade destrutivo para restaurar dados.
- Riscos secundários incluem avisos do build, logs rotativos e desempenho da IA local. Riscos impeditivos incluem ausência de comprovação visual integral, política de expurgo operacional, privacidade em derivados e recuperação financeira integral.

Parecer por área. Segurança PARTIAL. Integridade PARTIAL. G/H FAIL quanto à comprovação exclusivamente visual. Prontidão técnica NO-GO. Comercial sujeito a revisão independente e decisão expressa. NVIDIA Parse descartado definitivamente pelo proprietário. Decisão de revisão em 30 dias revogada. Nenhuma ação sobre Parse.

Reprodução da matriz com matrix.py no clone. Hashes de pacote em SHA256SUMS no diretório privado irmão do clone. scan.log verificou padrões de chave privada, token GitHub, JWT e atribuições literais em 89 blobs das 25 alterações, zero correspondências. Escopo limitado aos padrões. git fsck e diff --check limpos. Nenhum arquivo privado deve ser publicado.

### Vínculos Git extraídos

- HEAD 0b3144f6fa84cfea67059182bff3102e4d27ab59
- e049dec e049dec75db30970fe0343ce00918df0f056f99d
- 9c6657b 9c6657be9f988bc4f05ebd023ecae809b14bad0a
- 19dc21b 19dc21bae6fa544bf80d12de676191d2d175996b

O exame funcional do Firefox e o ensaio independente do índice estão PENDENTES por execução. A classificação PARTIAL dessas áreas limita-se à revisão de artefatos.

## Adendo de ratificação independente após e9c03dd

Este adendo prevalece sobre o parecer anterior nas atividades retomadas. **NO-GO TÉCNICO.** Comercial sujeito ao proprietário. Plano Pro ativo por confirmação expressa. NVIDIA Parse definitivamente descartado da arquitetura futura. Revogada a reavaliação em 30 dias. Código preservado nesta auditoria. NVIDIA Nemotron preservado. MinerU e MOY Math Engine pertencem a operações posteriores.

### Integridade e repetição

O SHA da referência integrada e o da auditoria anterior coincidiram localmente e em ls-remote. A diferença é o relatório. O manifesto privado anterior passou integralmente em 28 entradas. Regressão 482/59, tipos, lint, build e dois workflows preservados. Novo lote privado resume em audit-final-0b3144f. Conferir SHA256SUMS nessa pasta incremental. Execução com checkout backend somente leitura, frontend compilado da revisão anterior, loopback e rede Docker interna ratgh96 sem portas publicadas. images.txt contém IDs, components.txt identifica build, parser, serviço e wrapper. A identidade do código é a da montagem Git, não a da imagem base. Usuários e registros sintéticos. Fiscalizar também o processo Next por diretório e PID. Os recursos de ensaio foram parados ao concluir. Manter cache externo do Firefox e nunca incluir arquivos de acesso no pacote.

### Matriz de impeditivos e testes incrementais

|Microetapa|Classificação|Evidência e risco|Ação e responsável|
|---|---|---|---|
|1|FAIL na elegibilidade TCU, BLOCKED na tentativa dependente|Firefox 162 headless autenticou na UI, dashboard e seletor de 30 disponíveis. Geração 422. Zero simulado gravado. Somente um concurso matriculado na conta, sem prova da troca explícita de cargo. ff7.log, fixture.txt, reproduction.log|OpenCode deve corrigir o vínculo descrito abaixo. QA deve retomar na matrícula elegível com 30 questões autorizadas|
|2|PARTIAL|scope.log e reg2.log. Quatro consumidores diretos testados e material privado revogado. Falta regressão direta dos demais controles|Segurança deve completar por artefato e escopo|
|3|PARTIAL|ret.log, expiração e simulação de cancelamento com serviço real em PostgreSQL. Falta comprovar execução agendada e descarte distribuído|Operações e responsável por licenciamento devem fornecer agendamento e recibos de limpeza|
|4|PARTIAL|Ensaio físico independente recuperou até marca nomeada com concorrência. Falta conciliação da aplicação com lote de eventos fora de ordem e evento distinto para mesmo pagamento|Dados e financeiro devem repetir com processador da aplicação em modo local|
|5|PARTIAL|index2.log, revoke.log e offline.log. Vetores reais com Qdrant exclusivo. Falta ciclo completo do orquestrador, exclusão física e derivados|IA deve testar o documento no Guia e Tutor após a elegibilidade|
|6|PARTIAL|reg3.log e reg4.log, catálogo, contratos e B1. Fluxos de wizard, textos e upload requerem paridade visual|QA deve percorrer os quatro conflitos no mesmo build|

#### Defeito localizado para OpenCode

Documento TCU no corpus, SHA-256 96a62df769b4be7f5d74c393526dd0ebd6f9a0c8872df6c328af6d3c71fb6e9b. Revisão por review_document_origin com obtenção HTTPS, verificação de bytes e pertinência. A fonte foi verificada e tem 53 páginas. O parser apresenta cargo, área e orientação combinados com travessões. O trecho da página 1 contém os três componentes em forma textual diferente. A comparação de inclusão do título composto em catalog_pipeline.py na revisão de origem falha embora o excerto normalizado esteja na página. A posição ficou LEGACY_UNVERIFIED, sem tópicos, com snapshot aguardando complementação e posterior PENDING. O erro de preparo posterior foi ausência de tópico validado. A hipótese de que esta seja a única causa do 422 requer contraprova após correção.

A intervenção mínima deve verificar os componentes individualmente na mesma janela documental com correspondência inequívoca, preservar localização, ano, versão e cargo e recusar cargo vizinho ou ambiguidade. Exigir comparação positiva no PDF inalterado e negativa com outra orientação. Nenhuma promoção manual de status. A fixture de QA preparou o contexto pelo serviço e a jornada iniciou via login e seleção visual. Preservar os erros de seletor das primeiras versões do roteiro. O clique de geração retornou 422 na execução corrigida. As fases posteriores continuam sem comprovação. Confirmar elegibilidade pelo fluxo oficial completo antes de atribuir o diagnóstico a todos os editais.

#### Complemento à matriz de 32 controles

Manter as 32 linhas anteriores. Resultado consolidado de cada caminho segue a linha original salvo qualificação abaixo. A extensão amplia a prova dos consumidores específicos sem promover automaticamente outros usos do mesmo serviço.

|Consumidor|Titular A e titular B com contexto semelhante|Evidência|Parecer delimitado|
|---|---|---|---|
|E documents|1 documento próprio e 0 alheios|scope.py list_documents|PASS listagem|
|E flashcards|1 cartão próprio e 0 alheios|list_all_flashcards|PASS listagem pessoal|
|Resumos|1 próprio, 0 alheios e item de outro titular recusado 404|list_summaries e get_summary|PASS leitura, geração separada|
|E rag|1 histórico próprio e 0 alheios|get_rag_history|PASS histórico, geração PARTIAL|
|S qdrant_client|4 trechos do dono e zero para outro usuário, outro concurso e outro cargo. Revogação bloqueou leitura|vectors.py|PASS no contexto privado testado|
|S content_access|licença vencida, autorização vigente e tentativa preservada|test_moy_rip_001.py|PASS nessas condições|
|S question_gateway/gateway_service|guarda de expiração e coalescência testadas|test_question_gateway.py e ret.py|PARTIAL ciclo operacional|

scope.py utilizou funções reais, sessão SQLAlchemy e duas contas sintéticas. Os objetos de resumo, cartão e histórico foram criados em transação revertida. A autenticação HTTP foi comprovada separadamente. A matriz 32/32 é inventário de controles. Permanecem lacunas de comportamento diretamente observado em áudio, metadados, documentos compartilhados, Guia, Tutor, questões vinculadas a cargos diferentes, pipelines de derivados e demais linhas PARTIAL.

#### Licença e preservação

O ensaio de limite pediu 90 dias e verificou teto de 30, rejeição no instante exato, duas linhas novas com 31 e 29 dias. A rotina removeu a vencida, preservou a vigente e removeu o saldo após cancelamento sintético. A suíte testou preservação de tentativa. A busca dirigida localizou rotas administrativas e ferramentas MCP. Falta comprovar disparo periódico e propagação de invalidação entre processos, arquivos e restauração. Um bloqueio de leitura deixa a prova de apagamento físico em aberto. Registrar recibos antes e após expurgo de espelhos, índices, temporários, derivados e logs. Restaurar cópia anterior em quarentena, reaplicar revogações antes da leitura e verificar ausência do conteúdo e manutenção da pontuação própria. Zero consumo externo de questões.

#### Recuperação com gravações concorrentes

finance.sh usou PostgreSQL 16 exclusivo, dump da fixture sintética desta retomada, base física anterior às dez inserções de delta.sql e pg_verifybackup. cut.sh iniciou cancelamento em transação com espera e executou em paralelo repetição de identificação de pagamento e estorno sob serialização do registro de assinatura. A consulta de duplicata usou a restrição única de evento e ON CONFLICT. O direito foi revogado. Criado ponto rat96cut seguido por evento sentinela posterior e troca de WAL. A segunda instância usou somente socket privado e pausou no fim da recuperação. confirm.sh registra uma assinatura refunded, um paid, um refund, um direito revoked e um aceite vinculado a titular e hash de contrato. Apenas o sentinela divergiu, um na origem e zero no destino. Preservar os dois resultados.

Este ensaio é de PostgreSQL. O cancelamento intermediário é uma atualização, sem evento autônomo no lote. O teste D21 usa substituições, savepoints e estorno manual. O risco de processamento fora de ordem e idempotência do webhook da aplicação precisa de teste adicional com o mesmo pagamento e eventos distintos. Antes do corte exigir cobertura de todas as assinaturas e comparação de cada vínculo comercial, incluindo privilégios anteriores.

#### Índice e inferência

Qdrant 1.9.2 exclusivo e Ollama privado com BGE-M3 local, cópia apenas de pesos públicos. PDF TCU processado pelo extrator real. Inserção de quatro páginas na camada particular de QA com o mesmo PDF oficial. Busca semântica sobre remuneração retornou quatro trechos, página 1 em primeiro lugar e valor presente. Três filtros negativos passaram. Após reinício do Qdrant, quatro recuperados novamente. A revogação em PostgreSQL eliminou resultados para o titular. Mantiveram-se quatro chunks físicos. Serviço parado devolveu lista vazia. O ensaio de recuperação após reinício ocorreu antes da revogação. O último teste de indisponibilidade usou usuário aleatório e portanto exige repetição com controle positivo antes e após falha. Falta provar exclusão, processamento idempotente, material licenciado ausente e geração fundamentada persistida. Os vetores vieram do runtime local via HTTP interno e a leitura utilizou o cliente do candidato sem substituição do índice.

#### Regressões e retomada

Reg2 teve 48 aprovados em PostgreSQL descartável loopback nas suítes D21, RIP-001 e question_gateway. A primeira tentativa externa ao loopback foi recusada pela proteção de fixture. Catálogo, contratos administrativos e B1 deram 13 aprovados e uma falha por volume frontend ausente. reg4 montou os fontes somente leitura e o único teste afetado passou. Totais dirigidos 62 sem duplicar a regressão histórica. Quatro conflitos continuam vinculados ao inventário anterior. Os testes reforçam contratos e pipeline. Falta ratificar no navegador o wizard por edital, gestão e resumos.

Próxima ação exata para OpenCode. Reproduzir o vínculo de cargo TCU com reproduction.py e PDF conferido, corrigir a prova de escopo em branch funcional separada, entregar testes de associação inequívoca e isolamento e devolver SHA para auditoria. Repetir apenas jornadas impactadas. O plano de release e reversão anterior continua válido. NO-GO TÉCNICO e comercial até saneamento e autorização do proprietário.
