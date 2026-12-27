# MOY_MCP_20 — Testes Automatizados e Evidências Reais

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Suítes Automatizadas Executadas (`2026-12-27`)

- `tests/test_moy_mcp_gateway.py`: **27/27 PASSED** (SSRF, allowlist, PII LGPD, prompt injection, XSS, redirects 302, JSON truncado, resposta vazia, HTTP 429, HTTP 503 + circuit breaker, tool removal/schema drift, rate limiter, sinônimos controlados, honestidade de provas, proveniência oficial, diff de retificações).
- Regressão combinada (`test_moy_mcp_gateway.py` + `test_moy_commercial_pricing_contract.py` + `test_question_gateway.py`): **50/50 PASSED** em `2.97s`.
- Migração Alembic em PostgreSQL 16 real (`olivio-test-pg` / `moy_mcp_homolog_isolated`): `001` → `022_moy_mcp_gateway (head)` → `downgrade 021_b5_contracts_parity` → `upgrade head`: **100% PASSED**.
- Frontend TypeScript (`tsc --noEmit`): **`TSC_OK` (0 erros)**.
- Evidência JSON real salva em `/home/olyvyus/moy/staging/moy_mcp_01_live_homologation_evidence.json`.

## 2. Pendência Transparente (Seção 44)
- **Homologação visual Playwright nos 5 viewports (`1920x1080`, `1366x768`, `1024x768`, `768x1024`, `390x844`)** em container preview dedicado do frontend ainda não foi executada nesta rodada para evitar concorrência de build pesado com o staging comercial ativo (`moy-frontend-commercial-staging`). Classificada honestamente como `IMPLEMENTADO, AGUARDANDO TESTES`.
