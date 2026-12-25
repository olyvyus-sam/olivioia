# MOY_GESTAO_ETAPA_01A_ISOLAMENTO.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Comprovação de Isolamento do Ambiente de Preview

---

## 1. Matriz de Isolamento Comprovado

| Recurso | Produção (`olivio.com.br`) | Preview Control Center (Etapa 01-A) | Isolamento |
|---|---|---|---|
| **Diretório / Código** | `/home/olyvyus/concurso-ia` (`6474739`) | `/home/olyvyus/moy/staging/src-control-center` (`feat/moy-control-center-etapa01-fundacao`) | 100% isolado |
| **Banco PostgreSQL** | `concurso-postgres` (`concurso_db`) | `olivio-test-pg` (`olivio_ssot_test_isolated`, rede `olivio-test-net`) | 100% isolado |
| **Backend Container** | `concurso-backend` (`:8000`) | `moy-cc-backend-preview` (`127.0.0.1:8054`) | 100% isolado |
| **Frontend Compilado** | `concurso-frontend` (`:3030`) | `moy-cc-frontend-preview` (`127.0.0.1:3064`) | 100% isolado |
| **Usuários / Dados** | Usuários reais (NUNCA alterados) | 3 contas QA sintéticas (`qa_*_01a@moy.ia.br`) | 100% isolado |
| **Pagamentos / Cobranças** | AbacatePay produção | Nenhuma cobrança gerada; webhook testado apenas com ping | 100% isolado |
| **Rastreadores / GTM** | — | Zero requisições a GTM/GA/Meta/Hotjar (comprovado no Playwright E2E) | 100% isolado |
| **Modo de Manutenção Prod** | Intocado (`enabled: true` no JSON local de produção) | Independente em `olivio-test-pg` (`maintenance_scopes`) | 100% isolado |
