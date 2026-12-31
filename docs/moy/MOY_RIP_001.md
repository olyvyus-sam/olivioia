# MOY-RIP-001 — Regra de Recuperação de Inteligência Pedagógica

Status: implementado como política de backend em
`backend/app/services/pedagogical_retrieval.py` (não é apenas prompt).
Vigência: permanente para todos os módulos pedagógicos da MOY.
Complementa a SSOT documental sem substituí-la: a SSOT define o **escopo oficial**
(concurso, cargo, edital, disciplina, tópico); o RIP-001 define como **produzir
conteúdo pedagógico confiável** quando o edital não traz material didático.

## 1. Princípio fundamental

O edital é a fonte de escopo, não a única fonte de conhecimento. A ausência de
explicações, questões ou referências dentro do edital **não bloqueia** a geração de
resumos, flashcards, questões, guias, planos ou tutoria. O que nunca pode ocorrer é
inventar dados oficiais ou apresentar conteúdo gerado como se fosse fonte oficial.

## 2. Pipeline progressivo (5 níveis)

| Nível | Fonte | Implementação | Origem registrada |
|---|---|---|---|
| L1 | Contexto oficial do concurso (edital, anexos, retificações, cargo, banca, estrutura) | `resolve_official_context()` via SSOT (`get_enrolled_snapshot` / `get_latest_ssot_snapshot`) | `official_notice` / `official_context` |
| L2 | Acervo interno: materiais ingeridos autorizados do aluno + catálogo oficial compartilhado verificado + questões comentadas validadas | `search_internal_documents()`, `search_internal_questions()` | `internal_document`, `internal_document_shared_official`, `internal_question_bank` |
| L3 | API das Questões (licenciada), via MOY Question Gateway/QG-01 existente (cache 30 dias, cotas, auditoria, gabarito sob demanda) | `MoyQuestionGatewayPortAdapter` + `UniversalQuestionEngine.select_questions()` + `_fill_external_answer_key()` | `questao_externa_licenciada` |
| L4 | Fontes externas públicas autorizadas e verificáveis já homologadas (corpus pedagógico curado: Banco Central, Planalto, Presidência) | `search_authorized_external_sources()` | `external_authorized_reference` |
| L5 | Geração inédita por IA com validação antes da entrega | `UniversalQuestionEngine` / `ai_orchestrator.generate_with_fallback` (Gemini, Groq free, Qwen/Ollama local, NVIDIA Lightning homologado; **nunca Grok/xAI**) | `questao_inedita_ia` / `conteudo_interpretativo` |

Isolamento: L2 nunca retorna documento privado de terceiro; L3/L5 respeitam
`generated_by_user_id`; L4 não simula consulta inexistente — registra limitação.

### Expansão progressiva de filtros no Nível 3

A expansão de filtros (concurso/cargo/banca/disciplina/assunto → banca/disciplina/
assunto → disciplina/assunto → assuntos equivalentes → outras bancas quando permitido)
é delegada ao `question_gateway.selection_engine.select_questions_hybrid`, já
homologado. Filtros obrigatórios (escopo do edital, licença, anulação, snapshot)
nunca são afrouxados pelo RIP-001.

## 3. Cenários obrigatórios A–F

| Cenário | Situação | Comportamento RIP-001 |
|---|---|---|
| A | Conteúdo previsto no edital, sem material didático | Avança para L2/L4/L5; evidência do edital (L1) + fonte autorizada ou síntese interpretativa explicitamente identificada |
| B | Previsto no edital, sem questões no acervo | L3 API das Questões; se insuficiente, L5 geração inédita validada |
| C | Conteúdo programático genérico | `program_generic=True`; desdobramento pedagógico interpretativo, sem inventar tópicos oficiais |
| D | Estrutura exata da prova não publicada | `structure_known=False`; modo treino pedagógico, sem fabricar quantidade/estrutura oficial |
| E | Assunto fora do conteúdo programático | `curriculum_confirmed=False`; não entra em simulado estrito do edital; só conteúdo complementar rotulado |
| F | Todas as fontes indisponíveis | Retorno transparente (`blocked_reason`, `warnings`), sem persistir lixo e com mensagem de nova tentativa |

`classify_scenario()` implementa a classificação; `CoverageAssessment` registra
solicitado x disponível x proporção de cobertura.

## 4. Proveniência e validação

Cada questão persiste em `taxonomic_metadata` (e é exposta em `QuestionRead`):
`question_origin`, `source_layer`, `provenance` (source_type, provider, source_id,
original_board, year, reference_url, retrieved_at, ai_model, validation_status,
license_expires_at), `external_id`, `ai_provider`. Simulados externos só são
servidos enquanto a licença de 30 dias estiver válida; `license_guard` remove
caches e espelhos expirados.

Validação antes da entrega (`_validate_question_candidate`): enunciado mínimo,
alternativas estruturadas e distintas, gabarito pertencente às alternativas,
fundamentação mínima, não anulada/não retificada, compatível com o escopo;
deduplicação por assinatura canônica do enunciado.

## 5. Resiliência e observabilidade

- Timeout por etapa, cache curto de evidências de estudo (TTL 300s), circuit breaker
  por fonte (`rip_circuit_breaker`) para gabarito sob demanda.
- Reutiliza cache 30 dias, cotas, auditoria e circuit breaker do QG-01; nenhum novo
  serviço pago foi introduzido.
- `get_rip_health_snapshot()` expõe política, níveis, breaker e tamanho do cache sem
  segredos.

## 6. Integração atual (honesta)

Já consumido por: **Simulados** (criação com pool interno insuficiente/vazio),
**Resumos** (`summary_generator.generate_summary` enriquece evidências e trata
ausência total com síntese interpretativa) e **Flashcards**
(`/flashcards/generate-from-rag` enriquece contexto).

Planejado/conectável pela mesma API (sem duplicar lógica): Banco de Questões,
Tutor Virtual, Guia de Estudo, Plano de Estudos, Raio-X da Banca, Prova Didática,
Correção de Redação/Discursivas, Vade Mecum, Revisões Inteligentes e Sessões de
Estudo. Ver `docs/moy/MOY_RIP_001_MATRIZ_INTEGRACAO.md`.

## 7. Riscos e limites conhecidos

- Chamadas reais à API das Questões e aos provedores de IA não foram executadas neste
  ambiente (sem credenciais/stack); cobertas por testes com mocks e fluxo ASGI real.
- A geração L5 depende da disponibilidade dos provedores; indisponibilidade resulta em
  falha transparente, nunca em questão fabricada sem rótulo.
- A expansão progressiva de filtros é a do QG-01; métricas dedicadas por tentativa de
  filtro não foram adicionadas nesta entrega.
