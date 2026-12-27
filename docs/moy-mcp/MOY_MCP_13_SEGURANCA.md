# MOY_MCP_13 — Segurança do MOY MCP Intelligence Gateway

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

Controles implementados e validados por testes automatizados (`tests/test_moy_mcp_gateway.py` — 27/27 aprovados):
- **Anti-SSRF & DNS Rebinding:** bloqueio de hosts internos (`concurso-mcp`, `localhost`, `127.0.0.1`, `10.x`, `169.254.169.254`, `file://`, `javascript:`), allowlist estrita de host (`mcp.pciconcursos.com.br`), verificação de IPs globais pós-DNS e `follow_redirects=False`.
- **Anti-Prompt-Injection & XSS:** sanitização de HTML/scripts e neutralização de instruções maliciosas em campos externos não confiáveis.
- **Minimização LGPD:** bloqueio explícito de chaves e valores contendo CPF, e-mail, senha, tokens ou dados pessoais antes de qualquer chamada externa.
- **RBAC & Auditoria:** endpoints `/api/v1/moy-mcp/admin/*` protegidos por `require_role([UserRoleEnum.ADMIN])` + registro em `AdminAuditLog` e `MoyMcpToolAuditLog`; watchlist isolada por `current_user.id`.
