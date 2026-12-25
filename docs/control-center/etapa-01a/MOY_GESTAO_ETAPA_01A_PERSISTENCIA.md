# MOY_GESTAO_ETAPA_01A_PERSISTENCIA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Evidências de Persistência e Resiliência (Seção 13)

---

## Matriz de Persistência Comprovada em Homologação (`olivio-test-pg`)

| Cenário | Evidência Real | Estado |
|---|---|---|
| Persistência após reload da página (`/gestao`) | `P0-LP-10`: badge `EM MANUTENÇÃO (HTTP 503)` mantido após `adminPage.reload()` | **HOMOLOGADO** |
| Persistência após logout e novo login | `AUTH-04` + `test_etapa01a_simultaneous_precedence_and_active_schedule`: estado e agendamento vigoram após `POST /auth/admin/logout` | **HOMOLOGADO** |
| Persistência após invalidação de cache Redis | `test_etapa01_p0_independent_maintenance_and_server_503`: `invalidate_maintenance_cache()` seguido de `GET /health/maintenance` mantém estado do PostgreSQL | **HOMOLOGADO** |
| Persistência após reinicialização real do Backend e Frontend | Passo 17: `docker restart moy-cc-backend-preview` + reinicialização de `node server.js` → `HTTP_AFTER_RESTART=503` | **HOMOLOGADO** |
| Integridade de migração Alembic `016` | 4 tabelas (`admin_sessions`, `admin_role_assignments`, `maintenance_scopes`, `maintenance_history`) criadas em `olivio-test-pg` com índices e FKs | **HOMOLOGADO** |
| Integridade de auditoria | Registros imutáveis gravados em `maintenance_history` e `admin_audit_logs` a cada alteração | **HOMOLOGADO** |
