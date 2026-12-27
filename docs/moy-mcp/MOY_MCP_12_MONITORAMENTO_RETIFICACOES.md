# MOY_MCP_12 — Monitoramento Inteligente de Retificações

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- Implementado em `backend/app/services/moy_mcp/provenance.py` (`detect_opportunity_diff`) e `orchestrator.py` (`upsert_opportunities_and_detect_rectifications`), persistido em `moy_mcp_rectification_events`.
- Classifica automaticamente `PRORROGACAO`, `MUDANCA_DATA`, `RETIFICACAO`, `SUSPENSAO`, `CANCELAMENTO`, `ALTERACAO_REQUISITOS` e `ATUALIZACAO_METADADOS`.
- **Trava pedagógica obrigatória (Seção 27):** `auto_applied_to_schedule=False` e `validation_status="UNVALIDATED_DISCOVERY"` — o sistema jamais altera automaticamente o cronograma do estudante com informações não validadas oficialmente.
