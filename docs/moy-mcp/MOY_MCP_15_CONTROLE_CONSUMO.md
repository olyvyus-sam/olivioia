# MOY_MCP_15 — Controle de Consumo, Telemetria e Coalescência

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Rate limiter por provedor (`60 req/min` padrão para PCI) + coalescência de requisições idênticas em voo (`execute_coalesced`).
- Telemetria persistida em `moy_mcp_tool_audit_logs` e consolidada em `GET /api/v1/moy-mcp/admin/metrics`: total de requisições, taxa de cache hit, taxa de erro, latência média, breakdown por ferramenta e provedor.
- Evidência real na homologação (`2026-12-27`): 14 chamadas, 0 erros (0,0%), cache hit comprovado (`cache_hit=true`) na reconsulta idêntica.
