# MOY_MCP_04 — Contrato Técnico Validado da PCI Concursos

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Validação Real do Endpoint (`2026-12-27`)

- **URL:** `https://mcp.pciconcursos.com.br/mcp`
- **Transporte:** HTTP/2 + TLS válido (`verify=True`, `strict-transport-security` ativo)
- **Content-Type:** `application/json; charset=utf-8` (suporte a `Accept: application/json, text/event-stream`)
- **Protocolo MCP negociado:** `2025-06-18`
- **Server Info:** `{"name": "Concursos Públicos Brasil", "version": "1.0.0"}`
- **Capabilities:** `{"tools": {"listChanged": false}}`
- **Latência de handshake medida:** `396.8 ms`

## 2. Regras Operacionais Publicadas pelo Servidor

1. Todas as ferramentas são somente de consulta (`readOnlyHint: true`).
2. Datas: usar sempre os campos calculados (`meta.data_atual`, `datas.aberto`, `datas.em_breve`, `datas.dias_ate_inicio`, `datas.dias_ate_fim`).
3. Cargos: a busca não inclui sinônimos — expansão controlada na MOY deduplicada por `id`.
4. Links: usar exclusivamente URLs presentes no retorno (`noticia.link` para concursos; `link` para página de prova — não há URL direta de PDF).
5. Amostragem parcial: preservar diferença entre `meta.total` e `meta.total_encontrado`.
