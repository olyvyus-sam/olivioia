# MOY — Homologação da landing e modal PLG

## Estado da rodada

- Ambiente: worktree isolado de staging; produção não alterada.
- Landing pública: CTAs de cadastro/login, planos somente informativos e chamada gratuita unificada.
- Modal: só para trial efetivamente expirado; estado vazio sem métricas; dados carregados por conta autenticada.
- Fonte de preços/permissões: API pública de planos, derivada do backend.
- PIX: preços canônicos em centavos; contratação indisponível se flag ou contrato ativo não estiverem válidos.
- Cartão: bloqueado, sem habilitação comercial ou cobrança nesta rodada.
- Contrato: staging possui `1.0-MOY` ativo; seu hash foi comparado com o template no código. Produção mantém `MOY_CONTRACT_ACTIVE=false` e não possui versão MOY publicada.

## Validação registrada

Lint e Vitest da interface, build Next, testes backend de preço/contrato/trial e Playwright ainda devem ser registrados por SHA de build. O build inicial falhou por um tipo incorreto; após o ajuste o build concluiu, mas Next avisou que o lockfile não possui entradas SWC completas. Essa pendência de lockfile e a verificação visual final precisam ser fechadas antes de chamar a landing homologada.

## Métricas da gestão

`/gestao` já mostra contagem de trial ativo/expirado, contas pagas e PIX confirmado. Visitas e cliques são enviados ao dataLayer, não persistidos pelo backend. Não se apresenta esses eventos como métricas first-party. A operação de contrato é brand-scoped, versionada e auditada; versões aceitas ficam imutáveis.

## Limites de publicação

Não publicar em produção, não habilitar pagamento real e não executar cobrança sem autorização. Estado de staging não implica lançamento comercial.
