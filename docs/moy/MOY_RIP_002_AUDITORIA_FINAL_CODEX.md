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

Parecer por área. Segurança PARTIAL. Integridade PARTIAL. G/H FAIL quanto à comprovação exclusivamente visual. Prontidão técnica NO-GO. Comercial sujeito a revisão independente e decisão expressa. NVIDIA Parse DEFERRED por decisão estratégica até 30 dias efetivos de operação. Nenhuma ação sobre Parse.

Reprodução da matriz com matrix.py no clone. Hashes de pacote em SHA256SUMS no diretório privado irmão do clone. scan.log verificou padrões de chave privada, token GitHub, JWT e atribuições literais em 89 blobs das 25 alterações, zero correspondências. Escopo limitado aos padrões. git fsck e diff --check limpos. Nenhum arquivo privado deve ser publicado.

### Vínculos Git extraídos

- HEAD 0b3144f6fa84cfea67059182bff3102e4d27ab59
- e049dec e049dec75db30970fe0343ce00918df0f056f99d
- 9c6657b 9c6657be9f988bc4f05ebd023ecae809b14bad0a
- 19dc21b 19dc21bae6fa544bf80d12de676191d2d175996b

O exame funcional do Firefox e o ensaio independente do índice estão PENDENTES por execução. A classificação PARTIAL dessas áreas limita-se à revisão de artefatos.
