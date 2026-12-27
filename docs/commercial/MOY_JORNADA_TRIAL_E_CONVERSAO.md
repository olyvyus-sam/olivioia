# MOY — Jornada de trial e conversão

1. O visitante conhece a landing e pode abrir `/login` ou iniciar `/register?trial=7d`.
2. O cadastro não solicita cartão. O backend concede até 168 horas, conforme elegibilidade por CPF.
3. Durante o trial, a aplicação consulta o estado de acesso no backend. O término não inicia cobrança nem renovação automática.
4. Com acesso ativo, assinaturas ou cortesia, não se abre a oferta pós-trial. Admin, bloqueio administrativo, pagamento pendente e assinatura vencida recebem tratamento distinto.
5. Em `TRIAL_EXPIRED`, o modal mostra os indicadores reais disponíveis: horas estudadas, atividades do plano concluídas, tentativas e acurácia, revisões de flashcards. Falha de telemetria não inventa valores nem apaga a opção de consultar `/assinatura`.
6. A tela de assinatura apresenta os planos do backend. PIX/cartão só podem ser escolhidos conforme flags efetivas. A contratação exige prévia, aceite expresso, checkout e confirmação autenticada pelo webhook.
7. Após confirmação, a assinatura e os direitos são atualizados no backend; o histórico pedagógico permanece ligado à conta.

## Verificação desta implementação

O acesso e as métricas são lidos no backend. O cartão permanece bloqueado enquanto `card_checkout_enabled` não for verdadeiro; a flag não foi ligada nesta mudança. Não há cobrança automática ao fim do trial.
