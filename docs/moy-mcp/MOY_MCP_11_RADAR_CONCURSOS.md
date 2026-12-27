# MOY_MCP_11 — Radar Inteligente de Concursos (Dashboard do Aluno)

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Componente `frontend/src/components/concursos/moy-mcp-radar.tsx` integrado nativamente à página existente `frontend/src/app/(dashboard)/concursos/page.tsx` (também renderizada em `/concursos/disponiveis`).
- Identidade visual preservada integralmente (`#EA731A`, `#082446`, `#F4F1E8`).
- Modos suportados: Abertos & Em Breve, Por Cargo (com sinônimos controlados), Por Cidade/UF, Por Órgão/Termo, Provas Anteriores e Watchlist Salva isolada por usuário.
- Estados vazios honestos (zero dados artificiais), contagem `returned_count` vs `total_found`, timestamp de consulta, proveniência explícita e banner de degradação controlada em falhas externas.
