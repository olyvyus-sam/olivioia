# MOY-RIP-001 — Matriz de integração entre módulos pedagógicos

Status real nesta entrega (não presumir o que não foi conectado).

| Módulo | Recuperação/enriquecimento | Questões | Validação | Proveniência | Estado |
|---|---|---|---|---|---|
| Simulados Inteligentes (adaptativo) | RIP L1–L5 quando pool insuficiente | L2 interno + L3 API + L5 IA | Sim | Sim (metadata + resposta) | **Implementado** |
| Simulados Padrão | idem | idem | Sim | Sim | **Implementado** |
| Combinatório (8/16) | herda Simulados/Question Gateway | via QG-01 (formatos suportados pelo adapter) | Sim | Sim | Parcial (formatos combinatórios dependem do adapter/QG) |
| Banco de Questões | `collect_study_evidence` no lote oficial (snapshot + acervo + fontes) | interno + IA validada | Sim (validator existente) | Sim (`pedagogical_provenance`) | **Implementado (D3)** |
| Flashcards | `collect_study_evidence` no `/generate-from-rag` | n/a | conteúdo gerado revisado pelo fluxo existente | Sim (fontes no contexto) | **Implementado** |
| Resumos | `collect_study_evidence` em `generate_summary`; fallback interpretativo rotulado | n/a | conteúdo gerado | Sim (`provenance` por fonte) | **Implementado** |
| Guia de Estudo | `collect_study_evidence` via `StudyGuideGeneratorService` | n/a | existente | Sim (`rip_provenance`) | **Implementado (D1)** |
| Tutor Virtual | `collect_study_evidence` integrado ao RRF em `RAGEngineService.execute_hybrid_rag` | n/a | existente | Sim (proveniência + resposta) | **Implementado (D1)** |
| Plano de Estudos | usa diagnóstico/desempenho | n/a | n/a | n/a | Inventariado |
| Raio-X da Banca | usa SSOT/desempenho | n/a | n/a | n/a | Inventariado |
| Prova Didática | `collect_study_evidence` no ensaio/estimativa pedagógica | n/a | existente | Sim (`rip_provenance` no feedback) | **Implementado (D2)** |
| Correção de Redação/Discursivas | avaliação por IA existente | n/a | existente | existente | Inventariado |
| Vade Mecum | corpus legal/legislação | n/a | existente | existente | Inventariado |
| Revisões Inteligentes | derivadas de desempenho | n/a | n/a | n/a | Inventariado |
| Sessões de Estudo | `pedagogical_retrieval.retrieve_questions` no simulado da sessão | interno + QG-01 + IA | existente | Sim (provenance no resumo) | **Implementado (D4)** |
| Outros (Caderno de Erros, Desempenho, Ranking, Simulado Comentado) | consomem resultados | n/a | n/a | via tentativa | Inventariados |

## Contrato único para novos módulos

```python
from app.services.pedagogical_retrieval import pedagogical_retrieval

# Conteúdo conceitual (resumo, flashcard, guia, explicação de tutor):
rip = await pedagogical_retrieval.collect_study_evidence(
    db, user_id=user.id, topic_title=topic, discipline_name=disc,
    exam_id=exam_id, discipline_id=disc_id, official_topic=official_topic,
)
# Geração ancorada ou interpretativa (L5) quando necessário:
gen = await pedagogical_retrieval.generate_study_content(
    topic_title=topic, discipline_name=disc, resource_kind="resumo", evidence=rip.evidence,
)

# Questões (simulado, banco, revisão, sessão):
rip_q = await pedagogical_retrieval.retrieve_questions(
    db, user_id=user.id, quantity=n, topic_title=topic, discipline_name=disc,
    board_name=board, position_title=position, exam_id=exam_id, snapshot_id=snap,
    internal_pool=pool, official_evidence_excerpt=excerpt, feature_origin="modulo",
)
```

Regras: nunca exibir conteúdo L5 sem rótulo interpretativo; nunca usar L4/L5 para
alterar escopo oficial; nunca expor `blocked_reason` como sucesso; qualquer novo
módulo que gere conteúdo pedagógico deve passar pelo RIP-001.
