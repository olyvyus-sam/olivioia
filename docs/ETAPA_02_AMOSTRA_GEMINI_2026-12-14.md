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
