# MOY_MCP_14 — Licenciamento, Cache e Política de Retenção

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Política individualizada por provedor no Registro Central (`moy_mcp_provider_configs`):
  - `pci_concursos`: cache de metadados de curta duração (`900s`), `allow_pdf_mirroring=False`, `allow_permanent_corpus_mirror=False`, expurgo automático/sob demanda via `POST /api/v1/moy-mcp/admin/cache/purge`.
  - `api_das_questoes`: preservação integral da política de 30 dias no `MOY Question Gateway`.
  - `official_sources`: versionamento de editais oficiais mediante hash SHA-256 e trilha de verificação.
