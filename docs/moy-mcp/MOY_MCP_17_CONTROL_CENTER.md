# MOY_MCP_17 — Control Center (`/gestao/fontes-mcp`)

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Nova página administrativa `frontend/src/app/(admin)/gestao/fontes-mcp/page.tsx` integrada ao `AdminShell` (`11B. Fontes & MCP`), autenticada exclusivamente via `fetchAdminApi`.
- Exibe métricas reais de `GET /api/v1/moy-mcp/admin/overview` e `GET /api/v1/moy-mcp/admin/audit-logs` (zero placeholders).
- Ações reais persistentes e auditadas: Testar Conexão, Descobrir Ferramentas, Testar Ferramenta Autorizada, Ativar/Desativar Provedor e Expurgar Cache.
- Tipagem validada com `tsc --noEmit` (`TSC_OK`, 0 erros).
