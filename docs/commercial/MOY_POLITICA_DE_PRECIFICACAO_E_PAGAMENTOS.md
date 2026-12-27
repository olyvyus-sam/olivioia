# MOY — Precificação e pagamentos

## Valores de referência do período

| Plano | Duração | Referência | PIX homologado (quando elegível) |
|---|---:|---:|---:|
| Trimestral | 3 meses | R$ 129,90 | R$ 123,40 (5%) |
| Semestral | 6 meses | R$ 239,90 | R$ 220,71 (8%) |
| Anual | 12 meses | R$ 399,90 | R$ 359,91 (10%) |

A interface pública apresenta apenas o valor de referência integral e identifica o equivalente mensal como equivalência, não mensalidade. Desconto PIX e modalidade de pagamento ficam na jornada pós-trial e dependem da elegibilidade confirmada pelo servidor.

## Cartão

O motor de gross-up e a arquitetura de checkout permanecem preservados. O cartão não está habilitado para novas contratações até a conta AbacatePay, as tarifas/parcelas, o repasse nativo e a liquidação serem comprovados. Não há tarifas específicas da conta confirmadas neste documento. Não se publica quantidade de parcelas nem estimativa de líquido sem a configuração efetiva. Se houver repasse nativo, não se aplica gross-up em duplicidade.

## Contrato e confirmação

O servidor valida plano e centavos. Contratação MOY exige versão publicada/ativa, contrato renderizado e aceite expresso. A rota PIX direta que não carrega esse aceite retorna bloqueio; novas contratações devem seguir `/contracts/accept-and-checkout`. Assinatura só se ativa por confirmação autenticada e idempotente no backend.

Homologação não realiza cobranças reais. Estorno, chargeback, tributos e tarifa de saque são custos separados e não integram a garantia de receita líquida aqui descrita.
