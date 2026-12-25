# MOY IE-01-A — Isolamento Real de Serviços Compartilhados

- **Banco de Dados:** Preview utiliza exclusivamente `moy_journey_staging_db` em `olivio-test-pg:5432` (produção `concurso-postgres` intocada).
- **Redis e Qdrant:** Preview isolado em `olivio-test-net` (`moy-staging-redis`, `moy-staging-qdrant`).
- **Serviços compartilhados auditados (`concurso-ollama` e `concurso-litellm`):**
  - `concurso-ollama`: limite de RAM `10 GiB`, somente inferência stateless (sem persistência de dados de estudantes).
  - `concurso-litellm`: limite de RAM `2 GiB`, gateway stateless de roteamento.
  - Nenhum serviço de produção foi reiniciado ou alterado.
