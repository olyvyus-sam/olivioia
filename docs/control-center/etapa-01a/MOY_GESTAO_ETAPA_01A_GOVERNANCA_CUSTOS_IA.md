# MOY_GESTAO_ETAPA_01A_GOVERNANCA_CUSTOS_IA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Governança de Custos de Inteligência Artificial

---

## 1. Taxonomia Obrigatória de Custos na Gestão Financeira

A Gestão Financeira e a Central de IA distinguirão explicitamente:
1. **Custo direto de API faturado** (valor efetivamente cobrado em fatura do provedor).
2. **Custo direto calculado** (tokens observados × tabela de preços versionada).
3. **Consumo de recursos gratuitos** (ex.: Groq Free Tier — custo direto `R$ 0,00`, mantendo 100% da telemetria de requisições, tokens, latência, erros 429 e limites).
4. **Custo indireto de infraestrutura local** (energia, armazenamento, depreciação gerencial do Dell OptiPlex `misscat` — nunca apresentado como despesa direta paga nem duplicado).
5. **Estimativa** vs. **Dado efetivamente observado** vs. **Informação indisponível** (nunca registrar custo zero quando a modalidade comercial do provedor for desconhecida).

## 2. Regras para Groq (Modalidade Gratuita)
- Custo direto registrado como `R$ 0,00` enquanto comprovadamente no plano gratuito.
- Telemetria obrigatória: requisições, tokens de entrada/saída, latência, HTTP 429, fallbacks acionados e aproximaçao de cotas.
- **Proibido:** migração automática para plano pago, contratação automática ou múltiplas chaves para burlar limites.

## 3. Regras para Serviços Pagos
- Nenhuma alteração que implique contratação, cobrança adicional ou aumento de orçamento pode ocorrer sem autorização expressa do proprietário.
- Na Etapa 01-A, nenhum teste gerou despesa externa paga.
