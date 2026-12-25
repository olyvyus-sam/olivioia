# MOY_GESTAO_ETAPA_01A_PLANEJAMENTO_ETAPA_02.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Status:** Planejamento corrigido (Etapa 02 **NÃO INICIADA** — aguardando autorização expressa do proprietário).

---

## Correções Obrigatórias Incorporadas (Seção 18 da OS Etapa 01-A)

1. **Inventário de IA Oficial:** Gemini, **Groq (modalidade gratuita)**, Qwen, Ollama (runtime), NVIDIA Nemotron 3.5 Lightning 30B-A3B e NVIDIA Nemotron 3.5 Parse. Zero referências a Grok/xAI.
2. **Gateway Financeiro (AbacatePay — Comprovação Real):**
   - Comprovado em `backend/app/api/v1/endpoints/subscriptions.py`: integração existente com **AbacatePay** para checkout PIX (`create_pix_payment`, `create_abacatepay_checkout`, tabela `pix_discount_usages`) e webhook `POST /api/v1/subscriptions/webhooks/abacatepay` com `X-Webhook-Secret` e HMAC `X-Webhook-Signature`.
   - **Limitação comprovada:** o código atual **não implementa** cobrança recorrente automática em cartão nem estorno automatizado via API do gateway. A Etapa 02 preservará a integração PIX existente, criará abstração agnóstica de gateway e registrará honestamente estornos/conciliações manuais autorizadas sem presumir capacidades não integradas.
3. **Indicadores Financeiros (Semântica Rigorosa):**
   - Distinção formal entre: `resultado_zero` (ex.: receita R$ 0,00 com 10 clientes elegíveis), `denominador_zero / nao_aplicavel` (ex.: ticket médio com 0 clientes), `ausencia_registros`, `dados_insuficientes`, `erro_consulta` e `estimativa` (LTV). Nunca exibir `R$ 0,00` quando indefinido ou em erro.
4. **Precisão Monetária:**
   - Todos os cálculos internos em **inteiros de centavos (`BIGINT`)** ou `Decimal` com arredondamento `ROUND_HALF_UP`, proibindo ponto flutuante binário (`float`) em agregações contábeis.
5. **Classificação Multidimensional de Usuários (8 Eixos Independentes):**
   - Em vez de 1 campo mutuamente exclusivo, o Módulo 03 modelará 8 eixos ortogonais: (1) Perfil/Função, (2) Situação Cadastral, (3) Situação de Acesso, (4) Situação da Assinatura, (5) Situação Financeira, (6) Elegibilidade (Trial/Cortesia), (7) Engajamento no Período, (8) Privacidade/LGPD.
6. **Planos Comerciais Preservados:**
   - Preservar integralmente os planos **Trimestral**, **Semestral** e **Anual** e o **Trial de 7 dias**, sem alterar preços ou termos contratuais sem autorização.
7. **Central de Ações Prioritárias Persistente:**
   - Tabela `priority_actions` (`id`, `origin`, `category`, `description`, `severity`, `assignee_id`, `due_at`, `status`, `recommended_action`, `evidence_json`, `history_json`) suportando reconhecimento, atribuição, resolução, reabertura e escalonamento.
