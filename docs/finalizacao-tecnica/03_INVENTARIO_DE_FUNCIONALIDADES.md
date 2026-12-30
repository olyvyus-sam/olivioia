# 03 — Inventário de Funcionalidades

| Área | Funcionalidade | Evidência / estado |
|---|---|---|
| Landing e marca MOY | Home pública, rodapé, FAQ, CTA e identidade MOY | D2.4: home renderizada sem referências Olívio AI; rodapé ajustado para canais oficiais |
| Contato | Modal e página de contato com 6 assuntos, validação, rate limit e `mailto` | Implementado no commit `0906849`; envio não é automático e não armazena mensagens; canais oficiais publicados |
| Suporte técnico / manutenção | Acionador de suporte e tela de manutenção | Publicado `suporte@moy.ia.br`; componente com modo `email` |
| Privacidade / LGPD | Central de privacidade, visão geral, aceite, exportação, exclusão, cancelamento, protocolos e admin | Backend herdado; canal `privacidade@moy.ia.br` publicado; depende de documentos jurídicos finais |
| Autenticação e contas | Cadastro, login, sessão, MFA/TOTP administrativo, RBAC | Testes B1 9/9; configuração MFA de produção pendente |
| Planos e trial | Regras de planos, trial de 168 h, limites e contrato | Testes de pricing/contrato 18/18; nenhuma cobrança real |
| Assinaturas e cancelamento | Solicitação idempotente, consulta e reembolso manual | D21 7/7 e regressões financeiras 16/16; sem estorno automático |
| Questões / QG | Gateway e geração de questões | `test_question_gateway.py` 8/8; `test_question_generator.py` 2/2 |
| Estudos e ferramentas | Sessões, resumos, flashcards, upload e jornada inicial | Testes seletivos aprovados; integrações de IA não homologadas ponta a ponta |
| Administração | Console admin, catálogo, feedbacks, privacidade e gestão | Testes de segurança/RBAC aprovados; `test_admin_console.py` tem 1 falha de fixture legada de cadastro sem aceite |
| IA / MCP | Orquestrador, ferramentas MCP e integrações de provedores | Estrutura presente; `test_mcp_and_agents.py` 2 falhas; ambiente isolado desabilita Ollama/MCP |
| Financeiro / AbacatePay | Checkout e webhooks simulados, regras de risco | Regressões aprovadas em simulação; produção sem autorização |
