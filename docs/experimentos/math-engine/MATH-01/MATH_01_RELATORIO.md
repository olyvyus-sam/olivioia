# MATH-01 — Laboratório GroqCloud

**Estado:** implementação experimental local; nenhuma inferência real executada.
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
