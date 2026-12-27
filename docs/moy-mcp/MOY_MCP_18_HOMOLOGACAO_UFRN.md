# MOY_MCP_18 — Homologação UFRN (Edital 151/2026-PROGESP)

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

Caso de referência: **UFRN — Edital 151/2026-PROGESP — Professor Substituto — Ciências Sociais**.

## Evidências Reais Coletadas (`2026-12-27`)

- `pesquisar_concursos(termo="UFRN")`: `0` concursos com inscrições abertas/em breve retornados pela PCI nesta data → registrado honestamente como **`LACUNA_COBERTURA_PROVEDOR`** (sem concluir inexistência universal e sem fabricar dados).
- `pesquisar_provas(termo="UFRN")`: **`50` provas retornadas de `1.735` encontradas** no acervo PCI (ex.: *Administrador — UFRN — COMPERVE 2025*, *COMPERVE/UFRN 2019*).
- `OfficialSourcesAdapter.classify_official_url("https://www.ufrn.br/edital-151-2026.pdf")`: classificado como `URL_DECLARADA` (domínio institucional válido, sem promoção indevida a `DOCUMENTO_OFICIALMENTE_VERIFICADO`).
- Dataset existente `ufrn_151_2026_dataset.py`, SSOT, Raio-X da Banca e formatos combinatórios preservados integralmente.
