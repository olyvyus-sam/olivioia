# MOY_MCP_22 — Plano de Publicação e Rollback

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Pré-requisitos Antes da Publicação em `https://moy.ia.br`
1. Executar build isolado e homologação visual Playwright nos 5 viewports (Seção 44).
2. Realizar backup `pg_dump -Fc` do banco de produção da MOY com checksum SHA-256 em `/data/backups/moy`.
3. Definir variáveis de ambiente em produção:
   - `MOY_MCP_ENABLED=true`
   - `MOY_MCP_PRIMARY_PROVIDER=pci_concursos`
   - `MOY_PCI_MCP_URL=https://mcp.pciconcursos.com.br/mcp`
   - `MOY_MCP_OFFICIAL_SOURCE_VALIDATION=true`
   - `MOY_MCP_LEGACY_FALLBACK_ENABLED=false`
4. Aplicar `alembic upgrade head` (`022_moy_mcp_gateway`) somente na janela autorizada.

## 2. Procedimento de Rollback Seguro
- **Desativação imediata sem redeploy:** `PATCH /api/v1/moy-mcp/admin/providers/pci_concursos/toggle` (`is_enabled=false`) ou `MOY_MCP_ENABLED=false`.
- **Rollback de schema (se necessário):** `alembic downgrade 021_b5_contracts_parity` (testado em PostgreSQL 16 real).
- **Preservação garantida:** nenhuma etapa altera `concurso-*` (Olivio AI) ou fluxos comerciais/AbacatePay.
