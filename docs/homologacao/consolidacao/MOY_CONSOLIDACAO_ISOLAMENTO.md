# MOY — CONSOLIDAÇÃO: AUDITORIA DE ISOLAMENTO DOS SERVIÇOS COMPARTILHADOS

**Data:** 2026-12-25  
**Premissa:** Nenhum serviço de produção (`concurso-*`) foi reiniciado, modificado ou submetido a testes de carga indiscriminados.

---

## 1. Mapa Real de Containers, Redes Docker e Recursos (`docker inspect` + `docker stats`)

| Container | Ambiente | Rede(s) Docker | Limite CPU / RAM | Consumo Real Observado | Status |
|---|---|---|---|---|---|
| `concurso-postgres` | Produção | `concurso-network` (`172.19.0.2`) | 1 CPU / 1 GiB | `0.00% CPU` / `67.26 MiB` | `Up 2 weeks (healthy)` |
| `concurso-redis` | Produção | `concurso-network` (`172.19.0.9`) | 0.5 CPU / 512 MiB | — | `Up 2 weeks (healthy)` |
| `concurso-qdrant` | Produção | `concurso-network` (`172.19.0.7`) | 1.5 CPU / 1.5 GiB | — | `Up 2 weeks (healthy)` |
| `concurso-ollama` | Compartilhado (IA) | `concurso-network` (`172.19.0.5`) | 8 CPUs / 10 GiB | `0.00% CPU` / `5.83 GiB` | `Up 2 weeks (healthy)` |
| `concurso-litellm` | Compartilhado (Gateway) | `concurso-network` (`172.19.0.6`) | 2 CPUs / 2 GiB | `0.24% CPU` / `106.8 MiB` | `Up 2 weeks` |
| `olivio-test-pg` | Staging/Preview | `olivio-test-net` (`172.22.0.2`) | Sem cap explícito | `0.00% CPU` / `256.7 MiB` | `Up 2 weeks` |
| `moy-staging-redis` | Staging/Preview | `olivio-test-net` (`172.22.0.7`) | Sem cap explícito | `0.96% CPU` / `3.41 MiB` | `Up 3 days` |
| `moy-staging-qdrant` | Staging/Preview | `olivio-test-net` (`172.22.0.8`) | Sem cap explícito | `0.43% CPU` / `74.18 MiB` | `Up 2 days` |
| `moy-backend-journey-preview` | Preview IE-01-A | `olivio-test-net` (`172.22.0.9`) + `concurso-network` (`172.19.0.10`) | Sem cap explícito | `0.32% CPU` / `216.6 MiB` | `Up 3 hours` |
| `moy-frontend-journey-preview` | Preview IE-01-A | `olivio-test-net` (`172.22.0.11`) | Sem cap explícito | `60.44 MiB` | `Up 3 hours` |

---

## 2. Comprovação de Segregação do Plano de Dados

Inspeção direta da configuração ativa de `moy-backend-journey-preview`:
- `DATABASE_URL`: `postgresql+asyncpg://olivio-test-pg:5432/moy_journey_staging_db` (isolado de `concurso-postgres`).
- `REDIS_URL`: `redis://moy-staging-redis:6379/0` (isolado de `concurso-redis`).
- Zero escrita, leitura ou compartilhamento de sessões/caches/tabelas com `concurso-postgres`, `concurso-redis` ou `concurso-qdrant`.
- `concurso-ollama` (stateless em inferência) e `concurso-litellm` (proxy stateless de chamadas LLM) respeitam seus limites de cgroup (`10 GiB` e `2 GiB`), sem degradação observada sobre a produção (`concurso-backend` permaneceu `Up 2 weeks (healthy)`).

---

## 3. Risco Residual Documentado (Hardening Recomendado)

- **Achado honesto:** Por estar anexado à `concurso-network` (`172.19.0.10`) para alcançar `concurso-ollama` e `concurso-litellm`, `moy-backend-journey-preview` possui alcançabilidade L3 potencial até `concurso-postgres`/`concurso-redis` (atualmente mitigada por credenciais distintas e ausência dessas URLs no ambiente).
- **Ação recomendada (para janela de manutenção autorizada — NÃO executada agora para preservar produção):** Criar uma rede Docker dedicada `moy-ai-shared-net` contendo apenas `concurso-ollama` e `concurso-litellm` e desconectar os containers de preview da `concurso-network`.
