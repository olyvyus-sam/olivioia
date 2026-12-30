# 12 — Pendências e Riscos Residuais

## Bloqueios de produção / comerciais

1. **Item 40 — Configuração e MFA de administradores em produção:** não validado; requer execução em produção com contas responsáveis definidas e autorização.
2. **Item 42 — Publicação e ensaio protegido:** sem textos jurídicos finais/hashes, sem chave pública AbacatePay em cofre de produção e sem clone protegido restaurado/ensaio `upgrade` real.
3. **Item 43 — Publicação por digest, piloto e monitoramento:** não iniciado; depende dos itens anteriores e de autorização expressa.
4. **Publicação jurídica:** documentos permanecem em rascunho com marcadores; a aprovação do responsável registrada não fornece automaticamente o texto/versão/SHA publicável.
5. **AbacatePay real:** nenhuma cobrança, webhook real ou liquidação foi executada; conta confirmada pelo responsável, mas configuração/segredo de produção permanece pendente.

## Pendências técnicas

6. **Falhas de testes backend seletivos:** 10 falhas em 5 arquivos (cadastro legado sem aceite, fixture `client`, MCP/agentes, summary generator). Exigem saneamento e nova execução antes de regressão zero.
7. **Testes de integração não executados:** `test_ssot_phase01_integration.py`, `test_plan_entitlements.py` e `test_commercial_access.py` dependem de API/banco isolados adicionais.
8. **Validação plena de IA/MCP:** Ollama/MCP desligados no isolamento; `test_mcp_and_agents.py` apresentou falhas. Não há homologação ponta a ponta.
9. **Execução frontend/build de produção:** `tsc` e Vitest passaram; não foi feito novo build de imagem nem teste de navegador nesta rodada.
10. **Cobertura de integração real de e-mail:** canais publicados via `mailto`; recebimento e resposta não foram testados.

## Riscos

- **Alto:** tratar os testes/simulações como autorização de produção ou publicar rascunhos jurídicos.
- **Alto:** promover imagem/stack sem rehearsal protegido e sem auditoria independente.
- **Médio:** dívida de testes backend mascarar regressão em fluxos administrativos/agentes.
- **Médio:** integrações externas (IA/MCP/AbacatePay/e-mail) divergirem entre simulação e produção.

**Nenhum risco acima foi aceito formalmente pelo responsável nesta rodada.**
