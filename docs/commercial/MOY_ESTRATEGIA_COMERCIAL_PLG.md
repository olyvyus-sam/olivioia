# MOY — Estratégia comercial PLG

## Princípio

**Experimente primeiro. Decida depois.** A landing apresenta a plataforma e os três períodos de acesso, e conduz o visitante ao cadastro experimental sem selecionar plano ou modalidade de pagamento.

## Landing pública

- Cabeçalho: `Entrar` → `/login` e `Testar grátis por 7 dias` → `/register?trial=7d`.
- Hero e chamada final: `Começar meu teste grátis` → `/register?trial=7d`, com `Sem cartão de crédito. Sem cobrança automática.`
- A seção de planos exibe o período integral, a equivalência mensal identificada como equivalente e as permissões publicadas pelo backend. Não oferece pagamento, checkout ou seleção de modalidade.
- Abaixo dos cards há uma única chamada unificada para o trial.
- As condições PIX e cartão só aparecem na jornada autenticada pós-trial e somente quando liberadas pela API.

## Fonte de verdade

Preço, duração, elegibilidade de checkout e benefícios vêm de `/api/v1/subscriptions/public/plans`. Os benefícios são derivados de `PLAN_TIERS`, quotas e uso justo. Em falha da API não há preço nem lista de benefícios substitutos inventados.

## Trial

A concessão e a expiração são decididas pelo backend. A regra atual é 168 horas e a elegibilidade por CPF é validada no serviço de acesso. O cadastro não pede cartão nem cria cobrança. Ao expirar, não há cobrança ou renovação automática.

## Conversão e limites atuais

O modal de conversão é exclusivo para `TRIAL_EXPIRED`, sem acesso vigente e fora de rotas de conta/suporte. Usa métricas da conta em `/catalog/dashboard-stats`, com estado vazio quando não há atividade. Planos/benefícios vêm da API. O gateway não é acionado pelo modal; a compra começa pela página de assinatura e pelo aceite contratual.

Os cliques públicos enviados ao dataLayer não são armazenamento first-party. Não podem ser tratados como conversões persistidas em `/gestao`.

## Regras de segurança

O servidor valida plano e preço. A ausência de contrato ou de autorização de pagamento é fail-closed. A confirmação de pagamento e a ativação da assinatura permanecem no backend/webhook; o retorno visual do checkout não concede acesso. Não são feitas cobranças de homologação sem autorização específica.
