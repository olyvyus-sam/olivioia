# MOY_MCP_02 — Registro Formal de Autorização da PCI Concursos

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Identificação do Provedor

- **Provedor:** PCI Concursos
- **Documentação oficial:** `https://www.pciconcursos.com.br/mcp`
- **Endpoint MCP oficial:** `https://mcp.pciconcursos.com.br/mcp`
- **Base de autorização:** Contato direto e autorização concedida ao proprietário da MOY.
- **Classificação no Registro Central:** `AUTHORIZED_RESTRICTED` (`PROVEDOR PRIMÁRIO DE DESCOBERTA`).

## 2. Matriz de Modalidades Autorizadas e Restrições Aplicadas em Código

Implementada em `backend/app/services/moy_mcp/access_policy.py` (`PCI_AUTHORIZATION_SCOPE`):

| Modalidade | Status na MOY | Controle Técnico Aplicado |
|---|---|---|
| Integração comercial | Permitida | Registro central + telemetria |
| Consulta automatizada sob demanda | Permitida | Rate limiter 60 req/min + coalescência |
| Apresentação de resultados aos estudantes | Permitida | Radar MOY com atribuição explícita e link PCI |
| Processamento por IA (metadados) | Permitido (restrito) | Somente metadados normalizados; sem espelhamento |
| Armazenamento de metadados | Permitido | Tabela `moy_mcp_contest_opportunities` com TTL |
| Cache temporário | Permitido (curta duração) | TTL padrão 900s + expurgo administrativo |
| Monitoramento de alterações | Permitido | Detecção de diff por hash sem autoaplicar cronograma |
| Ingestão documental em massa | **Restrita** | Bloqueada por política (`document_ingestion_bulk=False`) |
| Espelhamento/download em massa de PDFs de provas | **Restrita** | Apenas exibição de `page_url` oficial da PCI (`pdf_direct_url=None`) |
| Espelhamento/fabricação de gabaritos | **Restrita** | `answer_key_verified=False` |
| Redistribuição ilimitada de acervo | **Restrita** | `unlimited_redistribution=False` |
| Embeddings de conteúdo bruto externo | **Restrita** | `embeddings_raw_external_content=False` |
