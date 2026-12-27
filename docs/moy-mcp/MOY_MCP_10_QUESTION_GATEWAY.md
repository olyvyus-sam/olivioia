# MOY_MCP_10 — Preservação do MOY Question Gateway e API das Questões

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

- A integração comercial da **API das Questões (Plano Pro — R$ 39,90/mês, 50.000 req/mês, 20.000 questões/mês, TTL 30 dias)** permanece 100% centralizada em `backend/app/services/question_gateway/` e `/api/v1/question-gateway`.
- Nenhum cliente concorrente foi criado; o Registro Central do MOY MCP referencia `api_das_questoes` como `PROVEDOR CANÔNICO DE QUESTÕES ESTRUTURADAS`.
- **Evidência de não-regressão:** suíte `tests/test_question_gateway.py` executada junto com `test_moy_mcp_gateway.py` e `test_moy_commercial_pricing_contract.py` com **50/50 testes aprovados**.
