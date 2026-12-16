# MATH-01 — Segurança e custos

- Chave nova somente por `getpass` no terminal do proprietário; nunca em chat, argumento, ambiente persistido, arquivo do repositório ou log.
- Integração desativada por padrão. Apenas `openai/gpt-oss-120b`; endpoint HTTPS fixo, validação TLS, sem redirecionamento, sem proxy herdado do ambiente, sem retry automático, sem tools e `store=false`.
- A confirmação `FREE` no CLI é uma barreira operacional, não prova de tier. Antes de executar, o titular deve verificar no Console Groq que a organização está no Free e conferir Limits/faturamento.
- Limites locais máximos: 2 requisições/min, 50/dia, 8.000 tokens/min, 100.000 tokens/dia, 25 requisições na execução, completion até 1.600 tokens, timeout até 45 s, concorrência 1. O runner aguarda 60 s entre inferências, incluindo a consulta inicial do modelo na primeira janela, e para em 402, 429, timeout ou falha do circuito; não contorna cotas.
- A página oficial de limites consultada lista, para GPT-OSS 120B, até 10 RPM, 100 RPD, 8.000 TPM e 200.000 TPD na tabela publicada; apliquei tetos locais iguais ou inferiores. A própria documentação orienta conferir o limite exato no Console da conta, portanto os valores da conta deste proprietário continuam não verificados.
- O proprietário declarou estar no plano Free em 2026-12-16; não inspecionei a Console. A tabela pública da Groq rate limits apresenta 10 RPM, 100 RPD, 8K TPM e 200K TPD para o modelo, mas a cota efetiva da organização só fica confirmada na página Limits da conta. O endpoint `GET /models` autenticou e listou o modelo, mas não trouxe cabeçalhos de rate limit reconhecidos; a amostra de inferência capturará os cabeçalhos da resposta de chat.
- Ledger SQLite externo ao Git em diretório do usuário com modo 0700 e arquivo 0600. Armazena metadados de consumo/status; não guarda prompt, resposta ou chave.
- Questões experimentais não são gravadas no banco de alunos.
- `MOY_GROQ_ALLOW_PAID=true` causa bloqueio. Esta política local não determina plano nem faturamento no provedor.
- Documentação oficial consultada em 2026-12-15: [limites](https://console.groq.com/docs/rate-limits), [modelo GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b), [API](https://console.groq.com/docs/api-reference), [erros](https://console.groq.com/docs/errors). A documentação de limites distingue cotas por modelo e indica que as cotas exatas da conta devem ser verificadas no Console. Não se afirma custo zero sem confirmação de tier e faturamento.
- A página do modelo consultada também exibe preços do plano Developer (US$ 0,33/MTok de entrada e US$ 0,71/MTok de saída); isso não comprova nem descreve cobrança da conta Free do proprietário. Sem inferência real, tokens consumidos e custo faturado permanecem não medidos.
- Nenhuma chamada real foi feita; consumo real e custo faturado são desconhecidos.

## MATH-01.4

- Não houve chamada Groq ou Gemini. A única entrada do reprocessamento foi o JSON original do piloto, verificado por SHA-256; o artefato de saída foi gravado em arquivo separado. O hash do original permaneceu inalterado (`d70443a6d3fb0ddc07903b8957674053c2569dfb75a6a7310afbd818e5dd02a8`).
- O parser de expressões aceita uma gramática aritmética pequena, limitada por tamanho e quantidade de tokens, com `Decimal`, sem avaliação de código Python e sem dependências adicionais. Sintaxe/unidades não reconhecidas não liberam publicação.
- A resposta principal não é suficiente para publicação: cálculo incompatível encontrado na justificativa do distrator D bloqueia a elegibilidade. Texto livre permanece sob revisão pedagógica independente.
- Consumo adicional: zero requisições e zero tokens de provedor. O custo faturado do piloto anterior não pode ser inferido por este reprocessamento.
