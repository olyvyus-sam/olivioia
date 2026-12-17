# MATH-01 — Matriz de validação

| Item | Referência independente | Verificação automática | Limite |
|---|---|---|---|
| 01 Juros compostos | Decimal: 10.000 × 1,02² = 10.404,00; C | Resposta, resultado, fórmula e substituição exatas | Prosa segue pendente de revisão independente |
| 02 Juros simples | 5.000 × (1 + 0,015 × 8) = 5.600; B | Fórmula/resultado estruturados | Sem aprovação automática de justificativa livre |
| 03 Desconto | 2.400 × 0,85 = 2.040; C | Fórmula/resultado estruturados | Mesmo limite |
| 04 Percentuais sucessivos | 1.000 × 1,10 × 0,90 = 990; D | Fórmula/resultado estruturados | Mesmo limite |
| 05 Regra de três | 84 × 12 ÷ 7 = 144; E | Fórmula/resultado estruturados | Mesmo limite |
| 06 Regra de três composta | 240 × 9/6 × 6/8 × 4/5 = 216; A | Fórmula/resultado estruturados | Mesmo limite |
| 07 Razão | 64 × 3/8 = 24; B | Fórmula/resultado estruturados | Mesmo limite |
| 08 Equação linear | (34−7)/3 = 9; C | Resultado e representação | Mesmo limite |
| 09 Equação quadrática | (x−2)(x−3)=0; raízes 2 e 3; D | Resultado estruturado | Revisão semântica |
| 10 Sistema | x=4, y=3; E | Valores estruturados | Revisão semântica |
| 11 PA | 4 + 11×3 = 37; A | Resultado estruturado | Revisão semântica |
| 12 PG | 3×2⁵ = 96; B | Resultado estruturado | Revisão semântica |
| 13 Probabilidade | 5/10 = 0,5; C | Fração/resultado | Revisão semântica |
| 14 Combinação | C(8,3)=56; D | Resultado estruturado | Revisão semântica |
| 15 Média | 36/4=9; E | Resultado estruturado | Revisão semântica |
| 16 Média ponderada | 83/10=8,3; A | Resultado estruturado | Revisão semântica |
| 17 Mediana | valor central 7; B | Resultado estruturado | Revisão semântica |
| 18 Implicação | V→F é falsa; C | Resultado categórico | Revisão semântica independente |
| 19 Conversão | 3.600 m / 60 s = 60 m/s; D | Unidade e resultado | Revisão semântica |
| 20 Depreciação linear | (12.000−2.000)/5=2.000 ao ano; E | Fórmula/resultado/unidade | Revisão semântica |

Todos os gabaritos foram preparados antes de qualquer inferência. O único item com observação real é MATH-01, executado pelo proprietário e registrado em evidência separada; MATH-02 a MATH-20 permanecem `NOT_RUN`. Uma correspondência numérica estrutural resulta somente em estado pendente pedagógico, nunca publicação automática.

## Aditivo MATH-01.4 — reprocessamento independente do piloto

| Campo/controle | Esperado | Observado no JSON original | Resultado |
|---|---|---|---|
| Disciplina/assunto | Matemática Financeira / Juros compostos | Mesmo assunto com capitalização diferente | `scope_match=true` por NFC, espaços colapsados e casefold exato; “simples” continua distinto |
| Fórmula | `M=C*(1+i)^n` | `M = C \\times (1 + i)^{n}` | `formula_match=true`; equivalência tipográfica restrita |
| Substituição | `10000*(1+0.02)^2` | `M = 10.000 \\times (1 + 0,02)^{2}` | `substitution_match=true`; referência resolve formato brasileiro e prefixo M permitido |
| Resposta principal | 10.404,00 / C | R$ 10.404,00 / C | `result_match=true`, `answer_key_match=true` |
| Expressão do distrator D | Deve corresponder a R$ 10.440,00 | Calcula R$ 10.400,00 | Falha determinística: `distractor_calculation_mismatch` |
| Texto pedagógico | Explicações completas, coerentes e sustentadas | Campos presentes, mas afirmações em prosa não certificadas integralmente | Revisão independente pendente |
| Publicação | Só após consistência suficiente | Nenhuma promoção automática | `auto_approved=false`; `publication_eligibility=BLOCKED` |

Testes permanentes: 16 negativos MATH-01.4 (NEG-01–NEG-16), incluindo a saída Groq real, expressão atribuída à letra errada, grandeza confundida, separador ambíguo e igualdade entre fluxo piloto e bateria; controles positivos de variações notacionais e brasileiras.

### MATH-01.4.1 — Preflight local do corpus

Execução `--preflight-only`: **20/20 válidas**, 0 inválidas; sem rede/credenciais (`api_calls=0`). Cada item verifica resultado por oráculo enumerado independente, gabarito e correspondência única da alternativa, tipo de resposta, alternativas distintas/compatíveis, controles positivo e negativo, fórmula de referência e substituição calculada ou testemunho simbólico restrito. MATH-09/10/17/18 usam verificações simbólicas específicas; fórmula/derivação divergente reprova o preflight. A bateria completa não solicita confirmação FREE nem chave quando o preflight falha. O preflight valida o corpus; não representa uma nova inferência do provedor.
