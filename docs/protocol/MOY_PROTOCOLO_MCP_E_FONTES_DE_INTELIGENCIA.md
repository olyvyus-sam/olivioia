# MOY — Protocolo Permanente de MCP e Fontes de Inteligência

**Documento Canônico:** `docs/protocol/MOY_PROTOCOLO_MCP_E_FONTES_DE_INTELIGENCIA.md`  
**Vigência:** Permanente (referência obrigatória para agentes, engenheiros e futuras integrações da MOY)  
**Infraestrutura:** MOY MCP Intelligence Gateway (`backend/app/services/moy_mcp/`)  

---

## 1. Princípio Estratégico Permanente

> **PCI CONCURSOS PARA DESCOBRIR.**  
> **FONTES OFICIAIS PARA VALIDAR.**  
> **API DAS QUESTÕES PARA TREINAR.**  
> **MOY INTELLIGENCE ENGINE PARA PRODUZIR INTELIGÊNCIA ESTRATÉGICA.**  
> **MOY PARA TRANSFORMAR INFORMAÇÃO EM APROVAÇÃO.**

## 2. Hierarquia de Fontes (Regra Inegociável)

1. **Descoberta de concursos e referências de provas anteriores:** consultar primeiro o provedor primário **PCI Concursos** (`https://mcp.pciconcursos.com.br/mcp`) exclusivamente pelo `moy_mcp_gateway` no backend.
2. **Autoridade documental definitiva:** editais, anexos, retificações, conteúdo programático, bibliografia e requisitos devem ser validados no **órgão responsável, banca examinadora ou Diário Oficial (DOU/INLABS)**. Em caso de divergência, o documento oficial prevalece sempre.
3. **Questões estruturadas e gabaritos licenciados:** consumir exclusivamente pelo **MOY Question Gateway** (`api_das_questoes`, Plano Pro). Nunca criar cliente concorrente.
4. **Questões inéditas:** gerar exclusivamente pelo **Universal Question Engine** com validação adversarial, sem nunca substituir silenciosamente questões históricas por inéditas.

## 3. Como Consultar a PCI Concursos via Protocolo MCP

- Utilizar sempre o cliente canônico `StreamableHttpMcpClient` (MCP Streamable HTTP `2025-06-18`, JSON-RPC 2.0, TLS estrito, `follow_redirects=False`).
- Nunca criar chamadas REST fictícias para `mcp.pciconcursos.com.br/mcp`.
- Respeitar a allowlist de ferramentas aprovadas:
  1. `listar_concursos` (`regiao?`, `professores?`)
  2. `pesquisar_concursos` (`termo`, `uf?`)
  3. `buscar_por_cargo` (`cargo`, `uf?` — expansão controlada de sinônimos máx. 3 termos + deduplicação por `id`)
  4. `buscar_por_cidade` (`uf`, `cidade` — preservar distinção de escopo geográfico)
  5. `pesquisar_provas` (`termo` — poucas palavras; `link` aponta para página da prova, nunca para PDF direto)
- Se uma ferramenta retornar `0` resultados ou `message`, registrar **`LACUNA_COBERTURA_PROVEDOR`** e jamais fabricar concursos, provas ou gabaritos.
- Sempre preservar a diferença entre `returned_count` e `total_found` (`is_partial_sample`).

## 4. Proveniência, Validação Documental e Retificações

- Nunca promover uma URL institucional a `DOCUMENTO_OFICIALMENTE_VERIFICADO` apenas pelo domínio; classificar como `URL_DECLARADA` até ingestão, hash SHA-256 e validação no SSOT.
- Ao detectar mudança de hash em concurso monitorado, registrar evento em `moy_mcp_rectification_events` com `auto_applied_to_schedule=False`. Jamais alterar automaticamente o cronograma do estudante sem validação oficial.

## 5. Segurança, LGPD, Licenciamento e Resiliência

- **Zero PII para provedores externos:** jamais enviar CPF, nome, e-mail, senha, tokens, dados bancários ou histórico de estudos à PCI.
- **Anti-SSRF e Anti-Prompt-Injection:** toda resposta externa é dado não confiável; sanitizar texto, bloquear hosts/IPs internos e impedir redirecionamentos inseguros.
- **Retenção conforme licença:** manter cache temporário de curta duração (`900s`) para metadados da PCI; proibido espelhar PDFs de provas ou redistribuir o acervo integralmente.
- **Degradação controlada:** indisponibilidade da PCI aciona circuit breaker sem derrubar landing, login, pagamentos, dashboard, tutor, simulados ou `/gestao`.

## 6. Independência Absoluta da Olivio AI

- A MOY opera com `MOY_MCP_LEGACY_FALLBACK_ENABLED=false`.
- É expressamente proibido modificar, reiniciar ou depender do container `concurso-mcp` ou de qualquer recurso produtivo da Olivio AI (`olivio.com.br`).

## 7. Inclusão de Novas Fontes ou Ferramentas

- Novas ferramentas descobertas em `tools/list` nunca são habilitadas automaticamente (`tools_new_pending_approval`).
- Toda nova fonte deve ser cadastrada no Registro Central (`moy_mcp_provider_configs`) com escopo de autorização, política de retenção, rate limit, allowlist e testes adversariais antes de ser ativada.
