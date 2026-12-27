# MOY_MCP_16 — Resiliência, Circuit Breaker e Degradação Controlada

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Timeouts controlados (`12s`), retry limitado (`max_retries=1` apenas para erros transitórios 5xx/rede; zero retry abusivo em 429/4xx).
- Circuit breaker independente por provedor (`CLOSED` → `OPEN` após 4 falhas consecutivas → `HALF_OPEN` após 45s → `CLOSED` após sucesso), comprovado em teste adversarial.
- **Isolamento de saúde (Seção 36):** `/api/v1/health` mantém `status: "healthy"` para a aplicação MOY quando apenas o provedor externo PCI está degradado, preservando login, cadastro, pagamentos, dashboard, tutor e simulados.
