# MOY_MCP_21 — Infraestrutura e Segurança Operacional (`misscat`)

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

Indicadores reais medidos no `misscat` em `2026-12-27`:
- **CPU:** Intel Core i5-13500T (14 cores / 20 threads)
- **RAM:** `23 GiB` total, `11 GiB` usada, `11 GiB` disponível
- **Swap:** `16 GiB` (`4 GiB` `/swap.img` + `12 GiB` `/swap-misscat-extra.img`), `vm.swappiness=10` (preservados integralmente)
- **Disco `/`:** `232 GiB` total, `117 GiB` livres (`48%` usado); **`/data`:** `458 GiB` total, `410 GiB` livres (`6%` usado)
- **Containers ativos:** `52` (zero reinicializações, zero alterações na Olivio AI, Dona Gata ou Codex)
- **Impacto da solução MOY MCP:** 0 novos containers adicionados (Alternativa A integrada ao `moy-backend`).
