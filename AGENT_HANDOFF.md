# MOY • OpenCode • 28/12/2026

Misscat, /home/olyvyus/moy/staging/src-commercial-landing-p0
Branch integration/moy-plg-pci-4079a3a. Base funcional anterior 4560e93, documental 28cf65947c20743dcd89291f9432a79dc19048a3. Funcional vigente 27744d94391fbee15d2aee13b084a2a2b8480f9e. O commit deste arquivo é o checkpoint documental (git log -1 --format=%H -- AGENT_HANDOFF.md). Checklist único no final de docs/commercial/MOY_HOMOLOGACAO_LANDING_E_MODAL.md.

Staging :3061, banco moy_plg_4003620_test. Imagens e IDs locais, não digests de registry
- moy-backend-commercial-p0:27744d9 sha256:4b1e56ee693c16990e4b61e98cecb23bec53a05170a20043040f4a28566435e1
- moy-frontend-commercial-p0:27744d9 sha256:a7d198741bf9a8529629dc27621ea61adf49987fb3e032b7dad6b3b68fc37767

## Evidência preservada
Raiz /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration. Recorte final /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/dev-final-1798458417/close. Manter arquivos operacionais privados fora do Git.

- 02/03 sem órfãos de navegador identificados. 1067/1536 PIDs observados, preservar Codex/Node ativos. API ociosa moy-entitlements-f902b3f-test-api parada. Preservar prévia consolidada e Redis.
- Backend reg-qa-27744d9 na raiz, 111 passed, 19 warnings. Recorte final contracts 18 passed, security 9 passed (MFA, CSRF, papéis, armazenamento). Frontend 54 anteriores reaproveitados. Sem somar suítes sobrepostas.
- week.log, pix, paid, result, dup. Conta sintética, janela individual 168h, dias 1–7 ativos, expiração 403, modal e conversão. Um PIX DEV 12340 centavos PAID. Webhook externo 200 com assinatura e segredo, PostgreSQL confirmado, assinatura ativa, acesso recuperado, tarifa 80, líquido 12260 em sandbox. Duas repetições controladas already_processed, contagens (1,1,1,1) invariantes. Não representam novas entregas externas. Não repetir pagamentos nem alterar cinco registros DEV anteriores. Cartão, MCP e manutenção já homologados separadamente.

## Ordem de retomada
1. 09/15. 27744d9 centralizou benefícios e limites dinâmicos do contrato em entitlement_service, sem editar o template. Conferir por plano a aplicação efetiva dos limites, especialmente voz, mapas, áudio e Raio-X. Flags não provam autorização no backend. Preservar PLG sem pagamentos públicos.
2. 27. Progresso recuperado e overview 200 não comprovam todas as categorias. Comparar registros por aluno antes e depois em fixture isolada, incluindo Tutor, documentos e inteligência de banca.
3. 34. matrix2 e matrix.cjs cobrem cinco resoluções, PIX 12340 e cartão 3x total 14171, foco e clique de ensaio, sem overflow ou erros JS observados. Completar acessibilidade e demais condições sem nova cobrança.
4. 38. Validar conexões do par com serviços isolados, inclusive LiteLLM, Ollama, Qdrant e API das Questões. Esquema clonado sem revisão Alembic comprovada. Comparar com 022_moy_mcp_gateway e tabelas contratuais em cópia antes de qualquer migração. Não aplicar stamp por suposição.
5. 40. Chave ABACATEPAY_CHECKOUT_PUBLIC_KEY não identificada no runtime PROD, cartão desativado por padrão. Reconciliar configuração com painel sem revelar valores. Flag contratual observada ativa não prova versão 1.0-MOY no banco. Confirmar hash, vigência, rollback e par final antes de solicitar autorização.
6. 42 exige homologação e autorização explícita. Liquidação real exige autorização separada e extrato. 43 somente após publicação e 72h. Sem merge, deploy, alteração produtiva ou cobranças reais. Reservar revisão final ao Codex.
