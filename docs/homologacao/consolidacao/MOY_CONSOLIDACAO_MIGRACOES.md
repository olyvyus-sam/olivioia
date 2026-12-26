# MOY — CONSOLIDAÇÃO: COMPATIBILIDADE E LINEARIZAÇÃO DE MIGRAÇÕES ALEMBIC

**Data:** 2026-12-25  
**Ambiente de Teste:** Banco descartável `moy_consolidation_mig_test` em `olivio-test-pg` (PostgreSQL 16). **Produção intocada.**

---

## 1. Auditoria Expressa das Migrações Concorrentes nas 4 Frentes

| Frente / Branch | Arquivo | `revision` | `down_revision` | Objetos Criados |
|---|---|---|---|---|
| **Etapa 5-A.1** (`release/moy-etapa5-rc-2026-12-24`) | `015b_formal_document_provenance_triggers.py` | `"015b"` | `"015"` | 3 funções/triggers PostgreSQL (`trg_documents_no_upload_official`, `enforce_verified_ssot_evidence`, `enforce_verified_topic_evidence`) |
| **IE-01-A** (`feat/moy-intelligence-engine-hack-de-banca`) | `016_moy_intelligence_engine.py` | `"016"` | `"015"` | 11 tabelas `moy_*` + 7 colunas em `questions` e `simulated_exam_attempts` |
| **MOY-QG-01** (`feat/moy-question-gateway-api-das-questoes`) | `017_moy_question_gateway.py` | `"017"` | `"016"` | 8 tabelas (`question_provider_*`, `external_question_*`, `taxonomy_provider_mappings`, `question_contestations`, `authorial_question_sync_registry`) |
| **Control Center** (`origin/feat/moy-control-center-etapa01-fundacao`) | `016_moy_control_center_foundation.py` | `"016"` | `"015"` | 4 tabelas (`admin_sessions`, `admin_role_assignments`, `maintenance_scopes`, `maintenance_history`) |

---

## 2. Conflitos Identificados (Reais)

1. **Colisão Crítica de Revision ID (`"016"`):** Tanto `016_moy_intelligence_engine.py` quanto `016_moy_control_center_foundation.py` declaram `revision = "016"` com `down_revision = "015"`. Colocá-las juntas sem linearização causa erro imediato do Alembic (`Multiple revisions with id '016'`).
2. **Múltiplos Heads a partir de `"015"`:** `015b_formal_document_provenance_triggers.py` também parte de `down_revision = "015"`.
3. **Colisão de Tabelas / FKs / Índices:** **ZERO.** Todas as 23 novas tabelas possuem nomes, chaves estrangeiras e índices mutuamente exclusivos.

---

## 3. Estratégia Segura de Linearização (Para Branch Temporária de Consolidação)

Cadeia única linearizada:
`015` → `015b` (Proveniência Triggers) → `016` (`016_moy_intelligence_engine.py`, preservando `016` já aplicado em `moy_journey_staging_db` e referenciado por `017_moy_question_gateway.py`) → `017` (`017_moy_question_gateway.py`) → `018` (`018_moy_control_center_foundation.py`, renumerada de `016` para `018` com `down_revision = "017"` e guarda `IF NOT EXISTS` para bancos de preview do Control Center).

> **Regra de Segurança:** Nenhuma migração já aplicada em bancos compartilhados foi reescrita sem estratégia segura; o teste abaixo foi executado em banco 100% descartável (`moy_consolidation_mig_test`), posteriormente removido.

---

## 4. Evidência Real de Execução em Banco Descartável (`olivio-test-pg`)

| Passo Executado | Comando | Exit Code | Resultado Real |
|---|---|---|---|
| 1. Verificar head único | `alembic heads` | `0` | `018 (head)` (head único, sem bifurcação) |
| 2. Upgrade limpo `001 → 018` | `alembic upgrade head` | `0` | `015 -> 015b -> 016 -> 017 -> 018` aplicado integralmente |
| 3. Confirmar revisão atual | `alembic current` | `0` | `018 (head)` |
| 4. Downgrade reversível `018 → 015` | `alembic downgrade 015` | `0` | `018 -> 017 -> 016 -> 015b -> 015` revertido sem erros |
| 5. Re-upgrade `015 → 018` | `alembic upgrade head` | `0` | `015 -> 015b -> 016 -> 017 -> 018` reaplicado integralmente |
| 6. Integridade pós-migração | `SELECT count(*) ... information_schema.tables` + `pg_trigger` | `0` | **56 tabelas públicas** (todas as 23 novas presentes) + trigger `trg_documents_no_upload_official` ativo |
| 7. Limpeza | `DROP DATABASE moy_consolidation_mig_test` | `0` | Banco descartável removido |

**Impacto de Downgrade Documentado:** Executar `downgrade 015` remove as 23 novas tabelas e as 7 colunas adicionadas em `questions`/`simulated_exam_attempts` (perda de dados dessas estruturas se já populadas). Nunca executar downgrade em produção.
