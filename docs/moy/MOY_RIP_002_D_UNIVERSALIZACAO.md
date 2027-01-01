# MOY-RIP-002-D — Universalização do `pedagogical_retrieval`

Status incremental por módulo (branch `feat/moy-rip-002-d1-guia-tutor`, derivada de
`fix/moy-sec-rip-001-isolamento-pedagogico` após auditoria GO).

## D1 — Guia de Estudo e Tutor Virtual (implementado)

- **Guia de Estudo**: `StudyGuideGeneratorService` passou a coletar evidências por
  `pedagogical_retrieval.collect_study_evidence` (níveis 1→4, com trecho oficial,
  acervo privado autorizado, questões internas validadas e fontes externas
  autorizadas). O fallback legado permanece restrito ao acervo privado do próprio
  aluno. O guia gerado expõe `rip_provenance` (política, estratégia, cenário,
  fontes usadas, proveniência por fonte, avisos, grounded e origem do conteúdo).
- **Sessões de Estudo**: endpoint do guia passa `exam_id` do plano para ancorar o
  contexto oficial.
- **Tutor Virtual (RAG híbrido)**: `RAGEngineService.execute_hybrid_rag` combina
  evidências RIP no RRF mantendo o isolamento por titular (`private_document`),
  injeta atribuição de fonte nos blocos de contexto, persiste proveniência no
  histórico e devolve `provenance`, `rip_strategy`, `rip_scenario`, `sources_used`
  e `warnings` na resposta HTTP.
- Testes PostgreSQL descartável: `test_study_guide_uses_rip_evidence_and_exposes_provenance`
  e `test_tutor_rag_uses_rip_cross_sources_and_returns_provenance`.
- Suíte oficial em `rip002c-suite-iqUezNwc`: core 366/366, ssot 56/56,
  commercial 53/53 (**475 aprovados, 0 falhas, 0 ignorados**).

## D2 — Prova Didática (implementado)

- `POST /api/v1/intelligence/didactic/rehearsals`: quando solicitada estimativa de IA,
  coleta evidências por `pedagogical_retrieval.collect_study_evidence` (tema + concurso
  do usuário), injeta até 4 trechos em bloco documental delimitado e registra
  `rip_provenance` no `ai_estimated_feedback` (política, estratégia, cenário, fontes,
  avisos, grounded e origem do conteúdo). Evidências de acervo privado/questões
  internas forçam `public_source_only=False` no orquestrador para nunca enviar
  material privado a provedores externos. A natureza formativa (nunca nota oficial)
  permanece explícita.
- Teste E2E PostgreSQL atualizado em `tests/test_moy_intelligence_engine.py`.
- Correção de apoio: `get_enrolled_snapshot` aceita `auto_compute` (default preservado);
  os caminhos de leitura do `pedagogical_retrieval` e `practice_scope` passam
  `auto_compute=False`, impedindo que uma consulta de recuperação dispare
  revalidação/novo snapshot SSOT e bloqueie o plano de estudos do aluno.

## D3 — Banco de Questões (implementado)

- Fluxo de geração em lote (`catalog_pipeline_service.get_or_generate_permanent_questions`)
  passou a coletar evidências por `pedagogical_retrieval.collect_study_evidence` para
  cada tópico validado (trecho oficial do snapshot + acervo interno autorizado +
  questões internas + fontes externas autorizadas), com blocos documentais delimitados.
- A resposta do lote expõe `pedagogical_provenance` (campo opcional retrocompatível).
- Teste dedicado em `tests/test_moy_rip_001.py` valida a coleta e a proveniência.

## Pendente na universalização

- D4 — Sessões de Estudo (questões via orquestrador).
- Demais itens inventariados na matriz (avaliar necessidade caso a caso).
