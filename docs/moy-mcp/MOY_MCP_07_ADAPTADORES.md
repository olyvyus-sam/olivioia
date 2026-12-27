# MOY_MCP_07 — Adaptadores Canônicos

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- **`PciConcursosAdapter` (`backend/app/services/moy_mcp/adapters/pci_concursos.py`):**
  - Encapsula `StreamableHttpMcpClient`, allowlist de 5 ferramentas, sanitização anti-PII, anti-SSRF, anti-prompt-injection, normalização canônica, rate limiting, coalescência, cache TTL (900s) e circuit breaker.
  - Expansão controlada de sinônimos (`CONTROLLED_ROLE_SYNONYMS`, teto de 3 termos) com deduplicação por `external_id`.
- **`OfficialSourcesAdapter` (`backend/app/services/moy_mcp/adapters/official_sources.py`):**
  - Cataloga DOU (`https://www.in.gov.br/`), INLABS (`https://inlabs.in.gov.br/acessar.php`) e Dados Abertos (`https://dados.gov.br/`).
  - Classifica URLs institucionais com rigor de proveniência (`URL_DECLARADA`), jamais promovendo domínio isolado a `DOCUMENTO_OFICIALMENTE_VERIFICADO`.
