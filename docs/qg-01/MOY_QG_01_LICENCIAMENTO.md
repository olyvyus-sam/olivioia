# MOY_QG_01_LICENCIAMENTO.md

**Etapa:** MOY-QG-01 — Auditoria Integral da Licença (Cláusulas 1–7)
**Fonte:** `https://www.apidasquestoes.com.br/licenca` (lida integralmente em 2026-12-25)

## 1. Matriz Normativa Implementada (`license_guard.py`)
| Cláusula | Regra Contratual Real | Implementação Técnica na MOY |
|---|---|---|
| **Cláusula 1 — Objeto** | Licença não exclusiva, intransferível e revogável para exibição sob demanda a usuários finais dentro da MOY; uso comercial permitido. | `license_allows_commercial=True`; acesso restrito a usuários autenticados da MOY. |
| **Cláusula 2 — Armazenamento** | Cache técnico máximo de **30 dias**; histórico permanente do aluno permitido **somente com ID** (sem enunciado, alternativas ou gabarito). | `CHECK (expires_at <= fetched_at + interval '30 days')` no PostgreSQL (`ck_eqc_max_30d_ttl`) + `external_question_user_history` ID-only. |
| **Cláusula 3 — IA** | Permitido submeter a IA para classificação, análise, explicação, correção, simulados e relatórios entregues ao usuário final. **Vedado** treinar/ajustar modelos e reter saídas derivadas > 30 dias. | `assert_ai_operation_allowed()` bloqueia treinamento, fine-tuning, retenção > 30d e **embeddings permanentes em Qdrant** (interpretação conservadora). |
| **Cláusula 4 — Redistribuição** | Vedado revender, sublicenciar, exportar em lote ou servir por API pública a terceiros. | Zero endpoints de exportação em massa; chave exclusiva no backend. |
| **Cláusula 5 — Encerramento** | Eliminar conteúdo em até **15 dias** após encerramento (caches, backups, homologação), preservando IDs de histórico. | `purge_all_provider_content()` limpa `external_question_cache` mantendo `external_question_user_history`. |
| **Cláusula 6 — Monitoramento** | Fornecedor monitora requisições, questões entregues e **questões distintas acessadas** para detectar scraping. | Zero ingestão em massa; consulta estritamente sob demanda + coalescência + orçamento de homologação. |
| **Cláusula 7 — Penalidades** | Rescisão imediata + multa 12x mensalidade + perdas e danos. | Bloqueios técnicos preventivos em banco e aplicação. |

## 2. Evidência Real em Banco (`moy_qg01_preview`)
- `pg_check_constraint_blocks_gt_30d`: **`true`** (PostgreSQL rejeitou inserção com TTL de 35 dias).
- `expired_purge_result`: **`purged_count: 1`** (expurgo físico de item expirado comprovado).
- `id_only_history_preserved_count`: **`1`** (histórico ID-only preservado após purge).
