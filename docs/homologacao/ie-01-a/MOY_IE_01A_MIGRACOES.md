# MOY IE-01-A — Compatibilidade e Reversibilidade de Migrações

- Migração `016_moy_intelligence_engine.py` encadeada em `down_revision = "015"`.
- **Verificação em ambiente descartável (`olivio_ssot_test_isolated`):** `alembic upgrade head` → `016` → `alembic downgrade 015` → `015` → `alembic upgrade head` → `016` (exit code 0).
- **Nota de perda de dados em downgrade:** executar `downgrade 015` remove as 11 tabelas `moy_*` e as colunas `assertion_judgments`, `error_classification`, `assertion_judgments_draft`, `status`, `elapsed_seconds`. Nunca executar downgrade em produção; backup pré-016 preservado em `/home/olyvyus/moy/staging/backups/moy_journey_staging_db_pre016.dump`.
