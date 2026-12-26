# MOY IE-01-A — Integração com Etapa 5-A e SSOT (`study-sessions/{id}/simulado`)

- **Causa raiz auditada em `study_sessions.py`:** `_require_current_session_topic` exigia `plan.exam_id`, `plan.position_id`, `plan.notice_id`, `plan.ssot_snapshot_id`, `item.discipline_id`, `item.topic_id` e `evidence_excerpt` no `exam_ssot_snapshots.official_facts_json`.
- **Correções aplicadas:**
  1. `import_ufrn_151_2026` e `run_autonomous_contest_pipeline` populam `evidence_excerpt` e `evidence_page` em todos os `Topic` e no snapshot SSOT (`validated_disciplines`).
  2. `generate_four_week_study_plan_ufrn` vincula `discipline_id` e `topic_id` validados em cada `StudyPlanItem` gerado.
  3. `POST /api/v1/study-sessions/{session_id}/simulado` passou a aceitar todas as modalidades (`multipla_escolha_4`, `multipla_escolha_5`, `certo_errado`, `multipla_escolha_8`, `multipla_escolha_16`, `combinatoria`).
