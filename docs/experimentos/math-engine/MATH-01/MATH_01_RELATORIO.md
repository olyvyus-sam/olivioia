# MATH-01 — Laboratório GroqCloud

**Estado:** laboratório experimental isolado; uma inferência real única MATH-01 foi executada pelo proprietário e reprocessada offline. A bateria de 20 questões não foi executada.
**Branch/base:** `feat/moy-math-engine-groq-lab`, derivada de `fix/phase01a-ssot-hardening` (`2916f2b940730510efa0246f94c04e467bf4e2f5`).
**Escopo:** adaptador isolado para `openai/gpt-oss-120b`; sem rotas públicas, persistência oficial, Gemini, frontend ou mudança de produção.

## Aditivo MATH-01.2 — conectividade e piloto

O proprietário confirmou o plano Free e executou o `--check-model-only`: autenticação/modelo OK, `openai/gpt-oss-120b`, latência reportada 536 ms e nenhum cabeçalho de rate limit reconhecido na resposta `GET /models`. Isso não indica falha de autenticação. O output anterior não permite concluir se o endpoint omitiu todos os limites ou se havia outro nome de cabeçalho; a chamada de catálogo é documentada para listar modelos, não como fonte de cota. O piloto captura cabeçalhos de limite no `POST /chat/completions`, sem imprimir cabeçalhos de autenticação.

A página oficial de rate limits atualmente apresenta para o modelo a linha **10 RPM, 100 RPD, 8K TPM, 200K TPD**; a mesma página diz que é um resumo, pode haver exceções e que a cota exata da organização deve ser verificada em **Console → Limits**. Ela documenta `x-ratelimit-limit-requests`/`remaining-requests` como RPD e `*-tokens` como TPM; `retry-after` aparece em 429. Os valores são a tabela pública consultada, não uma confirmação independente das cotas efetivas desta conta. O laboratório mantém limites locais mais restritos.

O CLI agora oferece `--pilot`: faz **um POST de inferência**, sem uma chamada de catálogo adicional e sem iterar as outras 19 questões. O resultado sanitizado inclui resposta pedagógica, gabarito, fórmula, cálculo Decimal independente, tokens, latência e cabeçalhos de rate limit presentes. Resultado matemático alinhado permanece pendente de revisão pedagógica independente; nada é persistido no banco oficial. O piloto real ainda não foi executado nesta revisão.

## Resultado atual

- O corpus contém 20 itens originais com gabarito, método e valores esperados predefinidos em código de teste/laboratório, não derivados do modelo.
- A falha inicial foi reproduzida: `validate_for_run(free_tier_confirmed=False)` lança erro de confirmação. Essa chamada, feita antes do `input()` no CLI anterior, encerrava o programa. O CLI agora valida primeiro as políticas estáticas, solicita `FREE`, revalida a autorização completa e só então solicita a chave.
- A documentação oficial descreve `GET /models/{model}`, mas o exemplo não demonstra ID com barra interna. Para não depender desse comportamento de roteamento, o check-only usa `GET /models` e compara o ID exato `openai/gpt-oss-120b` na lista retornada; nenhum endpoint de modelo foi chamado durante os testes simulados.
- A primeira questão usa o enunciado autorizado de juros compostos: `10000 × (1 + 0.02)^2 = 10404.00`, alternativa C.
- O oráculo usa `Decimal` e comparação de fórmula sem normalização destrutiva. Divergência bloqueia; texto explicativo não certificado permanece `PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW`.
- A amostra real permanece pendente: falta confirmação do titular, no Console Groq, de que a organização/conta está no plano gratuito e a digitação oculta da nova chave dedicada no terminal do servidor. Não solicite nem envie a chave neste chat.
- Não se declara gratuidade ou custo zero por ausência de cobrança observada. A tarifa, o tier da conta e o faturamento precisam ser conferidos na Console antes da chamada.
- Testes locais finais após o piloto: **53 aprovados, 0 reprovados, 0 ignorados**, com transporte HTTP simulado e sem inferência real; `py_compile` e `git diff --check` aprovados. Uma execução inicial do pytest na pasta geral `tests/` foi impedida pelo `conftest.py` do backend devido à ausência de `aiosqlite`; a suíte MATH-01 foi isolada no próprio pacote para não inicializar essa infraestrutura.

## Execução local

```bash
cd /tmp/olivio-math-groq-lab/backend
PYTHONPATH=. /opt/codex-venv/bin/python -m pytest --confcutdir=app/services/math_lab -q app/services/math_lab/test_math_lab.py
```

Execução real controlada (sequencial; primeiro confirmação explícita `FREE`, depois prompt `getpass`; resultados escritos fora do Git):

```bash
cd /tmp/olivio-math-groq-lab/backend
MOY_GROQ_ENABLED=true PYTHONPATH=. /opt/codex-venv/bin/python -m app.services.math_lab.cli
```

Para validar somente autenticação/disponibilidade do modelo, sem inferência, use `MOY_GROQ_ENABLED=true PYTHONPATH=. /opt/codex-venv/bin/python -m app.services.math_lab.cli --check-model-only`. Isso consome uma requisição de leitura da API e não inicia o corpus.

Para o piloto de uma única inferência, use a mesma linha de comando com `--pilot` no final. O piloto não inicia o corpus de 20 questões.

As chamadas reais não foram executadas nesta entrega. O primeiro acesso é `GET` do modelo; em seguida uma chamada matemática, e apenas após resposta válida o runner prossegue sequencialmente no corpus, com 30 segundos entre inferências e limites locais.

## Limitações

O oráculo cobre determinística e restritivamente os cálculos e a estrutura, mas não certifica de forma universal prosa pedagógica livre, validade conceitual em áreas não numéricas nem qualidade semântica de distratores. Esses casos não podem ser promovidos automaticamente: exigem avaliação independente. A integração permanece desligada por padrão e não está ligada à aplicação.

## Aditivo MATH-01.4 — reprocessamento offline e integridade do distrator

O JSON original da única inferência do piloto foi preservado, marcado somente leitura no checkout e copiado para [`evidencias/MATH_01_PILOTO_ORIGINAL.json`](evidencias/MATH_01_PILOTO_ORIGINAL.json). SHA-256: `d70443a6d3fb0ddc07903b8957674053c2569dfb75a6a7310afbd818e5dd02a8`. O arquivo em `/tmp/moy-math-groq-lab/MATH_01_RESULTADOS.json` manteve o mesmo hash. Nenhuma chamada a provedor foi feita no reprocessamento.

O comparador de expressões agora opera em gramática estreita, preservando operadores, potências, parênteses, percentuais, variáveis, valores e unidades. Aceita somente equivalências explícitas: `\\times`, `\\cdot`, `×` e `*`; expoentes entre chaves ou sem chaves; espaços; decimal brasileiro quando a referência independente desambigua; e prefixo `M=` apenas na substituição. Separadores sem contexto resolutivo ficam sem correspondência. Não usa `eval`, `exec`, bibliotecas simbólicas ou chamadas de IA.

O avaliador compartilhado mede separadamente escopo, fórmula, substituição, gabarito e resultado; os dois runners (`run_single_question` e `run_experiment`) usam essa mesma fonte de verdade. O avaliador de cálculos dos distratores usa `Decimal` em parser aritmético limitado. Para a alternativa D original, calculou `10.000 × 1,02 + 10.000 × 0,02 = 10.400,00`, enquanto D vale `10.440,00`; a contradição bloqueia publicação. O resultado reprocessado está em [`evidencias/MATH_01_4_REPROCESS.json`](evidencias/MATH_01_4_REPROCESS.json), SHA-256 `83a19ac5c8ef9e7570c593d495ff0b5087beb9de4186b5e5d19984f03f1c25b9`.

| Dimensão | Resultado offline | Elegibilidade |
|---|---|---|
| Escopo “Juros Compostos” | Correspondência após normalização classificatória exata | Confirmado |
| Fórmula | Correspondência após equivalência tipográfica | Confirmada |
| Substituição | Correspondência após notação brasileira e prefixo `M=` permitido | Confirmada |
| Gabarito e montante | C e `10.404,00` conferem com a referência | Confirmados |
| Cálculos atribuídos aos distratores | A, B e E coerentes; D calcula 10.400,00 em alternativa de 10.440,00 | Inconsistente |
| Completude pedagógica | Campos presentes; prosa não é certificada integralmente pelo parser | Revisão independente necessária |
| Aprovação/publicação | Não aprovada | Bloqueada |

Regressão do laboratório: **103 aprovados, 0 falhas, 0 ignorados**; compilação dos módulos e `git diff --check` aprovados. Inclui os 84 testes anteriores e 19 novos testes/casos parametrizados. Sem dependências adicionadas e sem alteração do piloto original.

## Aditivo MATH-01.4.1 — NC-05.1, NC-06 e preflight offline

Reprodução O.SAM `A alternativa D resulta de (10000 + 400 = 10400)` agora é `INCONSISTENT`: a igualdade é avaliada, o valor final é comparado separadamente com D (10.440) e a associação textual ao distrator não é presumida. Igualdade verdadeira sem associação verificável fica `INSUFFICIENT`; afirmação de valor sem derivação verificável também fica pendente. No fluxo completo, a reprodução recebe `distractor_calculation_mismatch`, `auto_approved=false` e `publication_eligibility=BLOCKED`.

O verificador tipado suporta inteiros/decimais, moedas, frações/percentuais, conjuntos de raízes, pares ordenados, booleanos e quantidades/unidades. Usa `Decimal` e `Fraction`, preserva ordem de pares, permite permutação de raízes, normaliza o sinal de menos tipográfico e rejeita espaços arbitrários entre dígitos. Explicações intermediárias não são tratadas como resultado final por inferência.

O comando `PYTHONPATH=. /opt/codex-venv/bin/python -m app.services.math_lab.cli --preflight-only` executou sem API, credenciais ou inferências: **20/20 referências válidas**, IDs únicos/completos, cálculos independentes, gabarito e alternativa correspondentes, controles positivos/negativos, tipos, fórmulas e substituições. O CLI da bateria executa o mesmo gate antes de perguntar `FREE` ou solicitar a chave; reprovação retorna código 2 sem prompt/rede. Suíte final isolada: **128 aprovados, 0 falhas, 0 ignorados**. Limite: famílias simbólicas não cobertas pelos testemunhos restritos falham fechado; prosa pedagógica geral permanece fora da aprovação automática.

### Aditivo MATH-01 NC-05.2

O revisor agora examina equações explícitas em prosa e afirmações numéricas finais ligadas a alternativas. Nos dois casos reproduzidos por O.SAM (D termina em 10.400 após conta que resulta em 10.440; e `2+2=5` após conta válida), o fluxo completo retorna `INCONSISTENT`, com publicação bloqueada e `auto_approved=false`. Equações corretas associadas ao resultado correto seguem aceitas; afirmações aritméticas fora da gramática limitada ficam `INSUFFICIENT` e não apagam inconsistências anteriores. Nenhuma API foi chamada. A contagem da nova rodada está vinculada ao commit MATH-01 NC-05.2.

### Aditivo MATH-01 NC-05.3

A coleta de candidatos foi ampliada uma única vez para cobrir o corpo completo das explicações: equações fora de parênteses, valores de alternativa escritos como `D = 10400` ou `D = R$ 10.400,00`, e sufixos de unidade/texto após o resultado. Cada equação detectada é processada; contradição prevalece sobre lacunas posteriores (`INCONSISTENT`), enquanto candidato que não pode ser interpretado fica `INSUFFICIENT`. Resultados intermediários matematicamente verdadeiros não são comparados ao valor final da alternativa quando o texto não os declara como conclusão. `auto_approved` continua sempre falso.
