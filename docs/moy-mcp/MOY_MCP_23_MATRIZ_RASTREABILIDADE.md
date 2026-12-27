# MOY_MCP_23 — Matriz de Rastreabilidade Técnica

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

| Requisito (Prompt Zero) | Artefato / Código Implementado | Verificação Real |
|---|---|---|
| Independência da Olivio AI (Seç. 6, 9) | `config.py`, `mcp_client.py`, `health.py` | `test_moy_mcp_independence_defaults` PASS |
| Cliente MCP PCI Streamable HTTP (Seç. 10–16) | `services/moy_mcp/client.py`, `adapters/pci_concursos.py` | Handshake `2025-06-18` + 5 tools live PASS |
| Registro Central & Orquestrador (Seç. 17–20) | `models/moy_mcp.py`, `registry.py`, `orchestrator.py` | Alembic `022` PG16 + 3 provedores seeded PASS |
| Radar & Watchlist Estudante (Seç. 21–24, 38) | `endpoints/moy_mcp.py`, `moy-mcp-radar.tsx`, `concursos/page.tsx` | API live + `tsc --noEmit` PASS |
| Proveniência & Retificações (Seç. 25–27) | `provenance.py`, `adapters/official_sources.py` | Testes unitários + PG16 PASS |
| Control Center `/gestao` (Seç. 37) | `(admin)/gestao/fontes-mcp/page.tsx`, `admin-shell.tsx` | `tsc --noEmit` + RBAC PASS |
| Segurança & Adversariais (Seç. 32–36, 42) | `access_policy.py`, `rate_limiter.py`, `circuit_breaker.py` | 27/27 adversariais PASS |
| Não-regressão Comercial & QG (Seç. 28, 48) | `test_moy_commercial_pricing_contract.py`, `test_question_gateway.py` | 50/50 combinados PASS |
