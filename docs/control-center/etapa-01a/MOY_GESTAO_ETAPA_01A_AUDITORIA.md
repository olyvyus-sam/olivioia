# MOY_GESTAO_ETAPA_01A_AUDITORIA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Auditoria do Estado Atual (Seção 4)

---

## 1. Controle de Versão
- **Repositório principal (`olivioia`):** clone isolado em `/home/olyvyus/moy/staging/src-control-center` (origin: `git@github.com:olyvyus-sam/olivioia.git`).
- **Branch de trabalho:** `feat/moy-control-center-etapa01-fundacao`.
- **SHA base (Stage 5 RC):** `e97f046f37e9696d58f3edd34e140fa6b0530efd`.
- **Commit Etapa 01:** `147f494fd57f2ae2bc24731a9f94823b344bce7a`.
- **Repositório auxiliar (`moy-infrastructure`):** `/home/olyvyus/moy/repo-moy-infrastructure` (`docs/moy-06c-design-system`, SHA `dec4fb1`).
- **Migração criada:** `backend/alembic/versions/016_moy_control_center_foundation.py` (`admin_sessions`, `admin_role_assignments`, `maintenance_scopes`, `maintenance_history`).
- **Dependências novas adicionadas:** **0**.

## 2. Infraestrutura Auditada (`misscat`)
- **Produção (`olivio.com.br`):** `concurso-frontend`, `concurso-backend`, `concurso-postgres` (81 tabelas, Alembic `011`), `concurso-redis`, `concurso-qdrant`, `concurso-ollama` (qwen2.5:1.5b, qwen2.5:7b-instruct-q4_K_M, bge-m3), `concurso-litellm`, `concurso-mcp`, `olivio_tunnel`. **100% preservada.**
- **Preview Isolado Control Center:** `moy-cc-backend-preview` (`127.0.0.1:8054`), `moy-cc-frontend-preview` (Next.js produção compilado), `moy-cc-preview-guard` (Nginx `127.0.0.1:3064` / `100.79.16.96:3064`), conectados exclusivamente a `olivio-test-pg` na rede `olivio-test-net`.
