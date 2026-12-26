# MOY_QG_01_CACHE_RETENCAO.md

**Etapa:** MOY-QG-01 — Cache Técnico e Ciclo de Vida (<= 30 Dias)

## 1. Regras Implementadas
- Tabela `external_question_cache` com `fetched_at`, `expires_at` e constraint PostgreSQL `ck_eqc_max_30d_ttl` (`expires_at <= fetched_at + interval '30 days'`).
- Gabaritos sob demanda (`GET /questoes/{id}/gabarito`) são cacheados na mesma linha com a mesma data de expiração (evitando re-cobrança na cota de questões).
- Jamais renova artificialmente `expires_at` para estender o prazo além de 30 dias; somente atualiza se o conteúdo mudar (`content_hash` / `is_annulled`) ou após expiração natural.
- Histórico permanente do aluno isolado em `external_question_user_history` (apenas `user_id`, `provider_code`, `external_question_id`, `selected_option`, `is_correct`, `answered_at` — zero enunciado/alternativas/gabarito).

## 2. Evidência Real Comprovada
- 2ª chamada a `/questoes/46341/gabarito` retornou `cache_hit: true` (`0 req / 0 questões`).
- Seleção híbrida de 3 questões FGV retornou `external_cache_count: 3, external_live_count: 0`.
- `purge_expired_cache()` removeu 1 item vencido e manteve `external_question_user_history` intacto.
