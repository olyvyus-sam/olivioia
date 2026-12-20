# Amostra real Gemini — Etapa 02

Execução controlada em 2026-12-14, no pipeline `QuestionGeneratorService.generate_calibrated_question` → `validate_official_generated_question`. Modelo observado: `gemini-flash-lite-latest`. Credencial dedicada de homologação; nenhum material foi persistido ou entregue a assinantes. Respostas anteriores com citação documental abreviada foram rejeitadas pelo gate de provenance e excluídas da amostra final.

## Fontes e critérios independentes

- Escopo programático: [CPNU 2, Anexo IX — Bloco Temático 9](https://conhecimento.fgv.br/sites/default/files/concursos/cpnu2_anexo_blocotematico9_4aret.pdf), SHA-256 `9de9affb8241aa593fba7dd23d65fc4b82c0df656c7190a0f4be55a294da87c9`, página impressa 43.
- Matemática: Banco Central do Brasil, [*Glossário Simplificado de Termos Financeiros*](https://aprendervalor.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Informacoes_gerais/glossario_cidadania_financeira.pdf), ID `bcb-glossary-compound-interest-v1`, SHA-256 `c5eceb367aedd367cdb899b528ea3b1b39c43e5f40c66828bee6ca459a797b37`, página impressa 40. Critérios: definição de capitalização; cálculo independente por `M = C(1+i)^n`; gabarito único; cada distrator incompatível com o enunciado.
- Administração: Constituição Federal, art. 37, [Câmara dos Deputados](https://www2.camara.leg.br/atividade-legislativa/legislacao/constituicao1988/arquivos/ConstituicaoTextoAtualizado_EC%20142.pdf), ID `camara-constitution-art37-v1`, SHA-256 `149876785c7db2991fdfaee429ede188224f16dc5c5d41319d28f91012382399`, página 26. Critério: regra constitucional expressa e unicidade de alternativa.
- Língua Portuguesa: [Manual de Redação da Presidência da República](https://www.gov.br/cidades/pt-br/midia/documentos/pdf/copy_of_manualderedacao.pdf/@@download/file), ID `presidency-writing-manual-2018-v1`, SHA-256 `8e0ba1d680baadbd67921d9e5d40e0caa62a49f9bea0fa7943f5414091254bed`, página 16. Critério: o trecho precisa sustentar a regra gramatical perguntada; avaliar concordância independentemente e exigir resposta única.

## Resultados por tentativa final

| ID | Resultado do pipeline | Avaliação independente | Decisão da amostra |
|---|---|---|---|
| math-1 | `VALIDATED` | Enunciado: “Sobre juros compostos, como os juros de um período são calculados em relação ao saldo?” A: “Acumulam-se no saldo para o cálculo dos juros do período seguinte.” Corresponde ao verbete BCB; B e C confundem com juros simples; D diz que os juros são constantes; E inverte o crescimento. | Aprovada |
| math-2 | `VALIDATED` | Enunciado: capital de R$ 10.000 a 2% ao mês por exatamente dois meses. A: R$ 10.404; B: R$ 10.400; C: R$ 10.200; D: R$ 10.800; E: R$ 10.040. Cálculo independente: `10.000 × 1,02² = R$ 10.404`. | Aprovada |
| admin-1 | `VALIDATED` pelo revisor | Enunciado: publicidade institucional de município com imagem pessoal do prefeito. A: impessoalidade. D: moralidade por desvio de finalidade. Ambas são defensáveis para a conduta descrita; o item não demonstra resposta única. | Reprovada independentemente; não disponibilizar |
| admin-2 | `QuestionGenerationInvalid` | JSON incompleto/malformado; nenhuma questão foi formada nem revisada. | Bloqueada pelo gerador |
| portuguese-1 | `VALIDATED` pelo revisor | Frase: “Faltou recursos e tempo para concluir o projeto técnico.” A: “Faltaram recursos e tempo...”. D: “Faltavam recursos e tempo para concluir os projetos técnicos.” D também é gramaticalmente correta. O trecho da fonte trata de atributos gerais da redação oficial e não demonstra diretamente a regra de concordância. | Reprovada independentemente; não disponibilizar |
| portuguese-2 | `QuestionGenerationInvalid` | JSON incompleto/malformado; nenhuma questão foi formada nem revisada. | Bloqueada pelo gerador |

## Execução e limites

- Seis tentativas da amostra final; duas matemáticas aprovadas independentemente. Duas questões foram recusadas na avaliação independente apesar da aprovação do revisor Gemini; duas saídas malformadas foram bloqueadas.
- Antes da amostra final, duas tentativas matemáticas exploratórias tiveram citações abreviadas e foram rejeitadas pelo gate estrutural; não são contadas entre as seis finais. Assim, oito respostas foram solicitadas ao modelo ao longo do ajuste, sem omitir as duas tentativas exploratórias.
- Foram observadas 14 chamadas ao modelo nesta rodada, em invocações separadas, cada qual abaixo do teto configurado de cinco chamadas; respostas limitadas a 512 tokens. Sem fallback, escrita em banco ou chamada paga da OpenAI.
- O revisor semântico Gemini não foi suficiente para classificar admin-1 e portuguese-1: a adjudicação independente os reprovou. A amostra é evidência dirigida e não estima precisão universal.

## Complemento T30 — validação de Administração e Português

Execução adicional em 2026-12-14, sempre no modelo `gemini-flash-lite-latest`, usando o PDF CPNU 2 já verificado e as mesmas fontes pedagógicas locais. Foram feitas oito chamadas adicionais ao provedor em quatro execuções limitadas (2 por execução), sem persistência; seis chamadas geraram candidatos e duas revisaram candidatos estruturados. Duas tentativas iniciais foram bloqueadas por JSON inválido/estrutura inválida. As verificações intermediárias de escopo também bloquearam candidatos quando o harness de teste não fornecia evidência completa ou quando o enunciado não nomeava suficientemente o tópico; não foram tratadas como falhas do produto.

### Administração — item aceito

- **Fonte programática:** CPNU 2, Anexo IX, Bloco Temático 9, p. 43; hash do PDF `9de9affb8241aa593fba7dd23d65fc4b82c0df656c7190a0f4be55a294da87c9`. Tópico: Administração pública, arts. 37–41.
- **Fonte pedagógica independente:** Constituição Federal, art. 37, caput, Câmara dos Deputados, p. 26; ID `camara-constitution-art37-v1`; SHA-256 `149876785c7db2991fdfaee429ede188224f16dc5c5d41319d28f91012382399`.
- **Resultado canônico:** `VALIDATED` / `supported`. O gabarito A reproduz os cinco princípios do trecho; cada distrator troca um termo da enumeração. A citação incluiu título e página das duas fontes.
- **Adjudicação independente:** aceita. A resposta A coincide com a lista literal do art. 37; as alternativas B–E substituem ao menos um princípio e a justificativa reproduz a enumeração. Não há ambiguidade de resposta única.

### Língua Portuguesa — item bloqueado

- **Fonte programática:** mesmo Anexo IX, p. 43; tópico 10, Norma padrão.
- **Fonte pedagógica independente:** Manual de Redação da Presidência da República, Parte I, p. 16; ID `presidency-writing-manual-norm-standard-v1`; SHA-256 `8e0ba1d680baadbd67921d9e5d40e0caa62a49f9bea0fa7943f5414091254bed`.
- **Resultado canônico:** `INCONSISTENT_ANSWER` / `semantic_review_rejected`; nenhuma questão persistida ou disponibilizada.
- **Adjudicação independente:** rejeitada. A pergunta solicita vários atributos, mas a resposta omite itens que o próprio trecho enumera (formalidade/padronização e uso da norma padrão); uma explicação afirma que a fonte “veda” gírias sem essa proibição literal no trecho citado. O resultado não foi promovido.

### Ajuste restrito ao gerador oficial

Após respostas estruturadas inválidas, referências abreviadas e falta do nome explícito do tópico, o prompt oficial passou a: limitar o tamanho da saída para caber no teto de 512 tokens; exigir `options` como array JSON de objetos; instruir que afirmações e explicações usem somente proposições da fonte; fornecer os títulos/páginas exatos; e incluir uma âncora literal do tópico autorizado. O teste `test_official_generation_receives_independent_pedagogical_source` agora verifica esses requisitos. `py_compile` passou; pytest focado local não iniciou porque `aiosqlite` está ausente no venv. A validação de CI do novo SHA ainda é necessária.

### Conclusão conservadora

O corpus independente, hashes/páginas, verificação determinística de fonte e adjudicação externa à resposta do Gemini estão documentados. A amostra contém três questões aceitas independentemente (duas de Matemática, uma de Administração) e bloqueios/rejeições verificáveis, inclusive um caso em que Gemini havia aprovado material posteriormente rejeitado de forma independente. **T30/NC-09 permanece parcial:** a etapa automática final ainda é revisada pelo Gemini configurado, e a amostra demonstra que essa revisão pode aceitar uma questão ambígua ou com fundamentação insuficiente. A correção do prompt reduz esses casos, mas não constitui uma verificação pedagógica determinística independente.

## Adendo — uso da amostra na regressão independente (15/12/2026)

Não foram realizadas novas chamadas ao Gemini. Os resultados originais acima permanecem a evidência de geração real e adjudicação independente.

- admin-1, antes retornado VALIDATED pelo Gemini, agora é reproduzido como candidato ambíguo e permanece sem aprovação independente; não passa pela família fechada de enumeração do art. 37.
- portuguese-1, antes retornado VALIDATED pelo Gemini, é reproduzido sem evidência pedagógica capaz de provar a regra de concordância; permanece pendente/bloqueado.
- O caso matemático de gabarito R$ 1.200,00 para capital R$ 1.000,00, 10% ao mês e dois meses é rejeitado pelo oráculo Decimal, mesmo se o gerador apontar A.
- Saída SUPPORTED do mesmo modelo, sem verificação determinística independente, é sempre pendente e não pode ser persistida como questão oficial.
- Positivos determinísticos são cobertos por fixture controlada, com cálculo Decimal completo e questão de enumeração constitucional com fonte, página e hash. A integração PostgreSQL exercita geração pela rota, validação, gravação e recuperação somente com esse tipo de prova.
- O verificador não infere correção semântica universal: questões de Matemática fora do formato estrito e demais disciplinas/formatos dependem de revisão independente. Como não há fila de aprovação humana, permanecem indisponíveis. Itens anteriormente aprovados pelo Gemini não são promovidos automaticamente pelo status legado validated.

### Registro incremental do teste integrado — 15/12/2026

Nenhuma chamada nova foi feita ao Gemini. O CI 49436144117 revelou que a fixture positiva de integração era pedagogicamente incompleta, embora esperasse publicação. Ela foi substituída por uma questão controlada do art. 37 que coincide com a fonte da Câmara já validada no corpus: enumeração dos cinco princípios, chave única, distrator com explicação verificável e citação da página 26. O teste unitário determinístico existente passou (1 passed). A confirmação da rota real, persistência e recuperação depende do workflow PostgreSQL no novo SHA; a execução local foi corretamente bloqueada pelo guard, pois a instância disponível não corresponde ao endpoint/usuário de teste aceitos. A amostra Gemini documentada acima não foi reclassificada nem repetida.

### Resultado do CI após correção

No SHA `4e9f56fefa709c309aafbc113419256c94ce40fe`, o workflow [49501220636](https://github.com/olyvyus-sam/olivioia/actions/runs/49501220636) passou com 182 testes backend e 6 frontend, sem falhas ou ignorados. A questão de art. 37 passou pelo pipeline de validação independente, persistência e recuperação em PostgreSQL; a candidata negativa permaneceu bloqueada. A evidência Gemini permanece a amostra anterior, sem chamadas adicionais. Isso fecha T30/NC-09 para as famílias determinísticas suportadas, mantendo todos os demais casos não demonstráveis em estado pendente.

### Regressão de comando art. 37 — 15/12/2026

A auditoria O.SAM reproduziu aprovação indevida da resposta completa quando o comando pedia a alternativa com omissão. A regra foi restringida por reconhecimento positivo do comando, coerência resposta/gabarito/distratores e unicidade das opções; perguntas de exceção ou não reconhecidas ficam pendentes. O oráculo financeiro também restringe aprovação à grandeza montante. Foram aprovados 21 casos focados e os 109 testes de `test_evidence_validation.py`; integração PostgreSQL e regressão completa aguardam o CI do novo SHA. Nenhuma chamada Gemini foi realizada.

### Integridade textual integral das justificativas — 15/12/2026

Não houve nova geração Gemini. O auditor O.SAM reproduziu, com os mesmos campos do caso positivo e gabarito A, uma justificativa que citava os cinco princípios e em seguida afirmava que B era a resposta. O verificador anterior aprovou por presença de tokens.

No novo gate, a saída livre do gerador não é sanitizada nem corrigida: apenas o texto canônico completo, deterministicamente correspondente aos fatos e cálculos aprovados, pode receber autorização. Justificativa com conclusão contraditória, afirmação adicional não comprovada ou explicação de distrator diferente do texto canônico permanece pendente e não é entregue. A mesma regra foi aplicada a juros compostos, inclusive fórmula, capital, taxa, períodos, arredondamento e explicações individuais.

### Complemento: integridade dos operadores matemáticos — 15/12/2026

Não foram feitas novas chamadas ao Gemini. O auditor O.SAM demonstrou que a normalização do texto apagava operadores e podia tratar como equivalentes `M = C × (1 + i)^n` e `M = C × (1 - i)^n`, ou ignorar a remoção de `%`. A decisão de juros compostos agora usa tokens matemáticos sem perda; somente símbolos tipográficos explicitamente equivalentes são aceitos. Os doze casos NEG-M01–NEG-M12 foram executados localmente e todos permaneceram não aprovados; o texto gerado não é reescrito.

O teste integrado PostgreSQL foi ampliado para persistir e recuperar uma questão financeira canônica e bloquear NEG-M01/NEG-M02 pela rota oficial. O CI `49624132524` executou o cenário, com 227 testes aprovados e uma falha numa expectativa de teste: o GET da questão corretamente omite a resposta; a correção verifica a justificativa somente após tentativa do aluno e lê a persistência no banco. Validação final no SHA `adde26d857e2b35aadd433ee863680d8c8de5d7f`: workflows [PR 49629063864](https://github.com/olyvyus-sam/olivioia/actions/runs/49629063864) e [push 49629050618](https://github.com/olyvyus-sam/olivioia/actions/runs/49629050618) aprovados; PostgreSQL/backend 228 passed, 0 failed, 0 skipped; frontend 6 passed e tipos, lint, build e jornada Playwright aprovados. A amostra Gemini e adjudicações anteriores permanecem inalteradas; nenhuma chamada nova foi feita.

Casos de regressão NEG-01–NEG-12 estão em `backend/tests/test_evidence_validation.py`; o caminho real da rota e persistência PostgreSQL prova recuperação íntegra do positivo e bloqueio sem persistência/publicação da reprodução O.SAM. Resultado local focado: 23 aprovados. No SHA funcional `62c47d81c8dcf1d0eb835964a1d628311de69be5`, CI [49556100239](https://github.com/olyvyus-sam/olivioia/actions/runs/49556100239) (PR) e [49556081111](https://github.com/olyvyus-sam/olivioia/actions/runs/49556081111) (push): backend/PostgreSQL 212 aprovados, zero falhas e zero ignorados; frontend 6 aprovados, TypeScript, lint, build e Playwright aprovados. Os registros Gemini anteriores permanecem intactos e nenhuma chamada foi repetida. Questões não cobertas pelo oráculo determinístico permanecem pendentes e não são entregues.
