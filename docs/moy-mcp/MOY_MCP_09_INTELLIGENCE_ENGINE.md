# MOY_MCP_09 — Integração com o MOY Intelligence Engine

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Reutilização integral do `moy_intelligence_engine.py`, `banca_dna_engine.py` e do protocolo permanente `docs/protocol/MOY_PROTOCOLO_HACK_DE_BANCA.md`.
- O MOY MCP alimenta a descoberta inicial de concursos e referências de provas anteriores (`pesquisar_provas`), distinguindo estritamente **material localizado** (`REFERENCIA_LOCALIZADA`) de **material efetivamente ingerido e analisado**.
- Nenhuma estatística de incidência ou DNA de banca é inferida a partir de listagens da PCI sem amostra documental validada.
