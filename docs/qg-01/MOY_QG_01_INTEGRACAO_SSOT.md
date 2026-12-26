# MOY_QG_01_INTEGRACAO_SSOT.md

**Etapa:** MOY-QG-01 — Integração com o SSOT e Taxonomia

## 1. Classificação Taxonômica Explícita (`taxonomy_mapper.py`)
Toda correspondência entre entidades SSOT da MOY (`ExamBoard`, `Discipline`, `Topic`, `Institution`) e o provedor é classificada em:
- `exact` (elegível para simulado específico)
- `validated_equivalent` (elegível para simulado específico)
- `approximate` (**bloqueada** para inclusão automática em simulado específico)
- `ambiguous` (**bloqueada** para inclusão automática em simulado específico)
- `incompatible` (**bloqueada**)

## 2. Integração com Sessões de Estudo (`POST /api/v1/study-sessions/{id}/simulado`)
- Preserva integralmente `_require_current_session_topic` (SSOT obrigatório — a API externa nunca mascara falhas SSOT).
- Executa `select_questions_hybrid()` respeitando `exam_id`, `ssot_snapshot_id`, `discipline_id`, `topic_id`, `question_format`.
- Para formatos exclusivos da MOY (`multipla_escolha_8`, `multipla_escolha_16`, `combinatoria`), retorna `skipped_moy_exclusive_format` preservando 100% da arquitetura UFRN.
