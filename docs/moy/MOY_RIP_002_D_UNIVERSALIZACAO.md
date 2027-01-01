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

## Pendente na universalização

- D2 — Prova Didática.
- D3 — Banco de Questões.
- D4 — Sessões de Estudo (questões via orquestrador).
- Demais itens inventariados na matriz (avaliar necessidade caso a caso).
