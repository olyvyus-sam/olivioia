# MOY_MCP_08 — Proveniência Documental e Integração com SSOT

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Estados de proveniência implementados em `backend/app/services/moy_mcp/provenance.py`:
  `REFERENCIA_LOCALIZADA`, `INFORMACAO_DESCOBERTA`, `URL_DECLARADA`, `DOCUMENTO_RECEBIDO`, `DOCUMENTO_EXTRAIDO`, `DOCUMENTO_VALIDADO`, `DOCUMENTO_OFICIALMENTE_VERIFICADO`, `INFORMACAO_PENDENTE`, `LACUNA_DOCUMENTAL`, `LACUNA_COBERTURA_PROVEDOR`.
- Toda oportunidade descoberta na PCI recebe `INFORMACAO_DESCOBERTA` e lista explícita de lacunas (`EDITAL_OFICIAL_NAO_VINCULADO`, `BANCA_NAO_INFORMADA_PELA_FONTE`, `DATA_PROVA_NAO_INFORMADA`, etc.).
- O endpoint `POST /api/v1/moy-mcp/opportunities/{id}/start-journey` cria/vincula o `Exam` na MOY para ingestão e validação oficial do edital no SSOT existente (sem alterar tabelas ou triggers `015b`/`015c` do SSOT).
