# 04 — Inventário de IA e Integrações

| Integração | O que existe no repositório | Verificação técnica | Situação |
|---|---|---|---|
| Orquestração de IA | Serviços e endpoints de resumo, flashcards, questões e engine de inteligência | Testes seletivos: `test_nvidia_lightning_integration.py` 25/25, `test_moy_intelligence_engine.py` 5/5, `test_summary_generation_resilience.py` 4/4; `test_summary_generator.py` 1 falha/1 passed | Parcial; falha registrada e integração real não homologada |
| Ollama / modelos locais | Configuração de runtime; no isolamento aponta para host deliberadamente inválido | D2.4: saúde global `degraded` apenas por Ollama/MCP desligados | Fora do escopo integrado; não validado em produção |
| MCP | `mcp_server` com ferramentas de edital, leis, plano, flashcards e auditoria; gateway no backend | `test_mcp_and_agents.py`: 2 falhas (`KeyError: 'status'` e orquestrador assíncrono) | Estrutura presente; não homologado no estado atual |
| AbacatePay | Serviço/regras de checkout, webhooks e simulação de risco | Regressões financeiras 16/16 em ambiente de teste; conta de produção confirmada pelo responsável | Sem cobrança real; chave pública/checklist produtivo pendente |
| E-mail transacional | `email_service.py` com configuração SMTP e fallback histórico | Inspeção de código; canal de suporte confirmado publicado via `mailto` | Envio transacional real não testado nesta rodada |
| Suporte / privacidade | Canais confirmados e exibidos em UI/API | Vitest 59/59; D21 7/7 | Publicação operacional concluída no código |
| Documentos jurídicos / contratos | Template contratual e rascunhos versionados, aprovação por SHA | Testes de contrato 18/18; rascunhos permanecem com marcadores | Publicação bloqueada por falta de texto/hash final aprovado |
| Observabilidade / saúde | Endpoints de saúde e manutenção | D2.4 e testes de manutenção 7/7 | Operacional em isolamento; produção não alterada |

**Regra registrada:** resultados de simulação e testes unitários não são apresentados como integração real homologada. Chamadas reais a provedores, cobranças e envios externos não foram executadas.
