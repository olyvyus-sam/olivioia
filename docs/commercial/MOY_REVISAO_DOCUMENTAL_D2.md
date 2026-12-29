# MOY — Revisão documental da Decisão D2 (pré-lançamento comercial)

**Data:** 29/12/2026  
**Objeto:** Decisão D2 — contratos, Termos de Uso, Política de Privacidade e Política de Cancelamento/Reembolso.  
**Natureza:** análise técnico-documental preparatória para decisão do proprietário e posterior revisão jurídica. **Não constitui homologação jurídica definitiva.**

## 0. Escopo, método e limites

- Trabalho realizado exclusivamente por leitura de fontes e documentos no worktree remoto `integration/moy-plg-pci-4079a3a` (HEAD `87d41d9`), sem acesso a produção, sem cobranças, sem cópia de dados reais, sem alteração de código, sem publicação, sem push e sem merge.
- Foram usadas como evidência as fontes do repositório: `backend/app/services/contracts_service.py`, `backend/app/services/privacy_service.py`, `backend/app/api/v1/endpoints/privacy.py`, `backend/app/api/v1/endpoints/contracts.py`, `backend/app/api/v1/endpoints/subscriptions.py`, `backend/app/services/plan_pricing.py`, `backend/app/services/entitlement_service.py`, `backend/app/services/access_control.py`, `backend/app/services/ai_orchestrator.py`, `backend/app/services/admin_essential.py`, `frontend/src/lib/legal-documents-moy.ts`, `frontend/src/lib/legal-documents.ts`, `frontend/src/app/(public)/planos/page.tsx`, `frontend/src/components/moy/lab/landing-06e/moy-faq-cta-sections.tsx`, `frontend/src/components/contracts/contract-checkout-modal.tsx`, `frontend/src/app/(dashboard)/assinatura/page.tsx`, `frontend/src/app/layout.tsx` e `docs/commercial/`.
- As propostas deste arquivo são **rascunhos não publicados**. Nenhuma versão vigente foi substituída, editada no frontend/backend ou gravada no banco. O hash do Contrato `1.0-MOY` foi recalculado e confere com o valor esperado.
- O estado de produção não foi revalidado nesta rodada. Onde o texto menciona produção, isso decorre do histórico registrado em `AGENT_HANDOFF.md`/checklist, não de nova consulta ao ambiente produtivo.

---

## 1. Documentos localizados, versões e status

| Documento | Versão/título encontrado | Fonte principal | Status no repositório | Integridade/observação |
|---|---|---|---|---|
| Contrato Eletrônico de Assinatura `1.0-MOY` | Título cadastrado: “Contrato Eletrônico de Assinatura — MOY (Minuta 1.0-MOY)”; template `assinatura-padrao-moy` | `backend/app/services/contracts_service.py` (`build_moy_v1_contract_template`, `STANDARD_CONTRACT_MOY_V1_TEMPLATE`, `seed_moy_contract_version`) | Minuta marcada no código como “HOMOLOGAÇÃO — INATIVO ATÉ APROVAÇÃO FINAL”; `seed_moy_contract_version(activate=False)` cria como `draft` | SHA-256 do template: **`b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349`** (recalculado e conferido). O template histórico `STANDARD_CONTRACT_V1_TEMPLATE` é preservado. |
| Termos de Uso — MOY | `1.0-MOY (Institucional)` — “TERMOS DE USO — MOY (Mind Over Yesterday)” | `frontend/src/lib/legal-documents-moy.ts` (`MOY_TERMS_OF_USE_DOC`), página `/termos-de-uso-moy` | Minuta para aprovação — 21/12/2026; `publishedAt: "A definir na publicação em https://moy.ia.br"`; página com `robots: noindex, nofollow` | Texto integral reproduzido na seção 2.2. |
| Política de Privacidade — MOY | `1.0-MOY (Institucional)` — “POLÍTICA DE PRIVACIDADE — MOY (Mind Over Yesterday)” | `frontend/src/lib/legal-documents-moy.ts` (`MOY_PRIVACY_POLICY_DOC`), página `/politica-de-privacidade-moy` | Minuta para aprovação — 21/12/2026; `publishedAt: "A definir..."`; página com `robots: noindex, nofollow` | Texto integral reproduzido na seção 2.3. |
| Termos de Uso — versão semeada no backend | `1.0` — “Termos de Uso — Moy IA” | `backend/app/services/privacy_service.py` (`DEFAULT_TERMS_V1_CONTENT`, `ensure_privacy_schema`) | Inserida em `legal_documents` como `status='active'` quando não existe documento do tipo; é a versão lida por `get_active_documents` para aceites e placeholders contratuais | Texto integral reproduzido na seção 2.4. Não é o mesmo texto da minuta MOY nem o texto longo de `/termos-de-uso`. |
| Política de Privacidade — versão semeada no backend | `1.0` — “Política de Privacidade — Moy IA” | `backend/app/services/privacy_service.py` (`DEFAULT_PRIVACY_V1_CONTENT`, `ensure_privacy_schema`) | Inserida em `legal_documents` como `status='active'` quando não existe documento do tipo; usada em aceites e placeholders contratuais | Texto integral reproduzido na seção 2.4. |
| Termos de Uso — legado Olívio AI | `1.0` — “TERMOS DE USO — OLÍVIO AI” | `frontend/src/lib/legal-documents.ts` (`TERMS_OF_USE_DOC`), página `/termos-de-uso` | Documento indexável servido em `/termos-de-uso`; metadados da página dizem “MOY (https://moy.ia.br) — versão 1.0”, mas o conteúdo é Olívio AI | Texto integral no Apêndice A. É o documento para o qual o cadastro e o modal de contratação apontam. |
| Política de Privacidade — legado Olívio AI | `1.0` — “POLÍTICA DE PRIVACIDADE — OLÍVIO AI” | `frontend/src/lib/legal-documents.ts` (`PRIVACY_POLICY_DOC`), página `/politica-de-privacidade` | Documento indexável servido em `/politica-de-privacidade`; metadados dizem “MOY”, conteúdo Olívio AI | Texto integral no Apêndice A. É o documento para o qual o cadastro e o modal de contratação apontam. |
| Política de Cancelamento e Reembolso | **Não existe documento autônomo** | — | Regras dispersas em cláusulas 22–24 do Contrato, cláusula 6 dos Termos legados, categoria `cancellation_refund` do backend e texto da página de assinatura | Ver seção 2.5. |

**Observação de versionamento:** existem, portanto, três camadas documentais distintas de Termos/Privacidade no código: (i) minutas MOY `1.0-MOY (Institucional)` no frontend, não publicadas; (ii) documentos `1.0` “Moy IA” semeados no backend e usados para registrar aceites; (iii) documentos longos Olívio AI `1.0` servidos nas rotas públicas `/termos-de-uso` e `/politica-de-privacidade`. O contrato `1.0-MOY` referencia os placeholders `{{terms_version}}`/`{{privacy_version}}` preenchidos a partir do backend (padrão `1.0`) e aponta para `/politica-de-privacidade-moy` (minuta MOY).

---

## 2. Textos integrais localizados

### 2.1 Contrato Eletrônico de Assinatura `1.0-MOY` (template)

**Fonte:** `backend/app/services/contracts_service.py` — `build_moy_v1_contract_template()`, `STANDARD_CONTRACT_MOY_V1_TEMPLATE`, `seed_moy_contract_version()`.  
**Hash SHA-256 do template:** `b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349`.  
**Forma de uso:** os campos `{{...}}` são preenchidos exclusivamente pelo backend com dados validados (contratante, plano, oferta, valores, vigência, forma de pagamento, limites, versões de Termos/Privacidade). O texto abaixo é o template integral.

```text
CONTRATO ELETRÔNICO DE PRESTAÇÃO DE SERVIÇOS DE TECNOLOGIA EDUCACIONAL POR ASSINATURA — MOY

CLÁUSULA 1 — IDENTIFICAÇÃO DAS PARTES
CONTRATADA: {{razao_social}}, nome fantasia {{nome_fantasia}}, inscrita no CNPJ sob o nº {{cnpj}}, com endereço empresarial em {{endereco_empresa}}, site oficial {{site_empresa}} e canal de atendimento {{email_empresa}}.
CONTRATANTE: {{nome_contratante}}, inscrito(a) no CPF sob o nº {{cpf_contratante}}, e-mail {{email_contratante}}, identificador interno {{user_id}}.

CLÁUSULA 2 — OBJETO DA CONTRATAÇÃO
O presente contrato tem por objeto a concessão de licença pessoal, limitada, não exclusiva e intransferível de acesso e utilização da plataforma digital de tecnologia educacional MOY, acessível em https://moy.ia.br, conforme o plano escolhido e as funcionalidades efetivamente disponibilizadas.

CLÁUSULA 3 — NATUREZA DOS SERVIÇOS
Os serviços prestados têm natureza estritamente tecnológica e educacional, consistindo em ambiente digital de apoio à organização de estudos, prática por questões, simulados, revisões e ferramentas assistidas por inteligência artificial. O MOY é iniciativa independente, sem vínculo institucional com bancas examinadoras ou órgãos públicos.

CLÁUSULA 4 — FUNCIONALIDADES DISPONIBILIZADAS
As funcionalidades compreendidas nesta contratação são aquelas especificamente listadas no plano selecionado: {{beneficios_plano}}.

CLÁUSULA 5 — PLANO CONTRATADO
Plano escolhido: {{nome_plano}} (Proposta Comercial nº {{offer_code}}), com limites de utilização: {{limites_plano}}.

CLÁUSULA 6 — VALORES E CONDIÇÕES DE PAGAMENTO
Valor de referência do plano: {{valor_original}}. Desconto concedido: {{desconto_label}}. Valor total efetivo da contratação: {{valor_final}}. Forma de pagamento: {{forma_pagamento}} (processado via gateway AbacatePay).

CLÁUSULA 7 — PERÍODO DE VIGÊNCIA
A vigência do acesso é de {{duracao_meses}} meses ({{duracao_dias}} dias), com início previsto em {{data_inicio}} (ou na efetiva confirmação financeira do pagamento) e término em {{data_termino}}.

CLÁUSULA 8 — RENOVAÇÃO AUTOMÁTICA
Modalidade contratada: {{modalidade_label}}. Renovação automática: {{renovacao_automatica}}. Não haverá cobrança recorrente automática sem prévia informação expressa e aceite do CONTRATANTE.

CLÁUSULA 9 — PARCELAMENTO
Quando disponibilizada a opção de parcelamento em cartão de crédito pelo gateway de pagamento, o valor total e o número de parcelas serão exibidos previamente à confirmação. Na modalidade PIX à vista, o pagamento ocorre em parcela única.

CLÁUSULA 10 — DESCONTOS E CONDIÇÕES PROMOCIONAIS
Eventuais descontos promocionais (incluindo descontos progressivos no PIX) aplicam-se exclusivamente ao período contratado nesta proposta, conforme regras previamente informadas, sem garantia de extensão automática a futuras contratações.

CLÁUSULA 11 — DIREITOS E OBRIGAÇÕES DA CONTRATADA
A CONTRATADA obriga-se a disponibilizar acesso à plataforma conforme o plano contratado, manter medidas razoáveis de segurança da informação, prestar suporte técnico pelo canal suporte@moy.ia.br e respeitar integralmente os direitos do consumidor e a proteção de dados pessoais.

CLÁUSULA 12 — DIREITOS E OBRIGAÇÕES DO CONTRATANTE
O CONTRATANTE obriga-se a fornecer dados verdadeiros e atualizados, utilizar a plataforma de forma pessoal e lícita, manter suas credenciais em sigilo e efetuar o pagamento do valor acordado para ativação do plano.

CLÁUSULA 13 — UTILIZAÇÃO DAS FERRAMENTAS DE INTELIGÊNCIA ARTIFICIAL
A plataforma disponibiliza recursos de inteligência artificial sob a marca MOY IA para análise de editais, geração de questões, resumos, correção de redações e apoio pedagógico em concursos públicos brasileiros. Conforme a funcionalidade e a disponibilidade operacional, documentos, trechos e instruções necessários à prestação dessas ferramentas podem ser processados em infraestrutura local dedicada e/ou por provedores especializados de inteligência artificial contratados. O tratamento observará a minimização de dados pessoais e a Política de Privacidade vigente em https://moy.ia.br/politica-de-privacidade-moy. O CONTRATANTE não deve inserir senhas, dados bancários ou informações sigilosas de terceiros nos comandos de IA.

CLÁUSULA 14 — LIMITAÇÕES E POSSIBILIDADE DE IMPRECISÕES DA INTELIGÊNCIA ARTIFICIAL
O CONTRATANTE declara ciência de que conteúdos gerados por inteligência artificial podem conter erros, imprecisões ou referências desatualizadas. Informações críticas como editais, retificações, leis, datas de provas e gabaritos devem ser sempre confirmadas nas fontes oficiais do concurso.

CLÁUSULA 15 — AUSÊNCIA DE GARANTIA DE APROVAÇÃO EM CONCURSOS
A utilização do MOY constitui ferramenta de apoio aos estudos e NÃO garante aprovação, classificação, nomeação, posse ou obtenção de notas mínimas em concursos públicos ou processos seletivos, sem prejuízo da responsabilidade da CONTRATADA pela regular prestação do serviço contratado.

CLÁUSULA 16 — DISPONIBILIDADE DOS SERVIÇOS
A CONTRATADA empregará esforços contínuos para manter a plataforma disponível, podendo ocorrer interrupções temporárias por manutenção, atualizações ou instabilidades de infraestrutura de terceiros, observados os direitos legais do consumidor em caso de falha relevante na prestação.

CLÁUSULA 17 — MANUTENÇÕES E ATUALIZAÇÕES
Manutenções programadas que possam afetar significativamente o acesso serão comunicadas sempre que possível com antecedência. Melhorias evolutivas poderão ser incorporadas sem ônus adicional durante a vigência já paga.

CLÁUSULA 18 — PROPRIEDADE INTELECTUAL
A marca MOY, códigos-fonte, interfaces, metodologias e conteúdos originais pertencem à CONTRATADA. Materiais inseridos pelo CONTRATANTE permanecem sob sua titularidade, autorizando-se apenas o tratamento técnico necessário à execução das funcionalidades solicitadas.

CLÁUSULA 19 — LICENÇA DE UTILIZAÇÃO DA PLATAFORMA
É vedada a revenda, cessão, compartilhamento comercial de credenciais, engenharia reversa ou extração automatizada não autorizada dos conteúdos e bancos de dados da plataforma.

CLÁUSULA 20 — LIMITES DE UTILIZAÇÃO DOS RECURSOS
O uso das ferramentas de inteligência artificial e o número de editais simultâneos observam as cotas transparentes informadas no plano contratado ({{limites_plano}}), visando preservar a estabilidade e a qualidade do serviço para todos os assinantes.

CLÁUSULA 21 — SEGURANÇA DA CONTA
A conta é pessoal e intransferível. O CONTRATANTE deverá comunicar imediatamente a CONTRATADA pelo e-mail suporte@moy.ia.br em caso de suspeita de acesso não autorizado.

CLÁUSULA 22 — CANCELAMENTO
O CONTRATANTE poderá solicitar o cancelamento da assinatura de forma simples e intuitiva na área Minha Assinatura da plataforma ou pelo e-mail suporte@moy.ia.br, recebendo número de protocolo e confirmação.

CLÁUSULA 23 — DIREITO DE ARREPENDIMENTO (ART. 49 DO CDC)
Nos termos do artigo 49 do Código de Defesa do Consumidor (Lei nº 8.078/1990), o CONTRATANTE poderá desistir da contratação eletrônica no prazo legal de 7 (sete) dias corridos, contados da contratação ou do início da disponibilização do serviço, com restituição integral dos valores pagos, sem multas ou penalidades, independentemente da utilização prévia de funcionalidades digitais.

CLÁUSULA 24 — REEMBOLSO
Exercido o direito de arrependimento dentro do prazo de 7 dias, o reembolso integral será processado pelo mesmo meio de pagamento utilizado ou via PIX indicado pelo titular. Após o prazo de 7 dias, eventuais pedidos de restituição observarão a proporcionalidade e a legislação consumerista aplicável, sem restrição a direitos em caso de falha na prestação do serviço.

CLÁUSULA 25 — INADIMPLÊNCIA
O acesso aos recursos pagos depende da confirmação efetiva do pagamento pelo gateway financeiro. Caso o pagamento não seja concluído ou seja estornado, a ativação do plano pago não será concluída ou poderá ser suspensa mediante comunicação.

CLÁUSULA 26 — SUSPENSÃO E ENCERRAMENTO DA ASSINATURA
A CONTRATADA poderá suspender ou encerrar o acesso em casos comprovados de fraude, violação grave das regras de uso ou determinação judicial, garantindo sempre que cabível a comunicação dos motivos e canal de contestação.

CLÁUSULA 27 — PROTEÇÃO DE DADOS PESSOAIS (LGPD)
O tratamento de dados pessoais observa a Lei nº 13.709/2018 (LGPD), o Marco Civil da Internet (Lei nº 12.965/2014) e a Política de Privacidade vigente (versão {{privacy_version}}), disponível em https://moy.ia.br/politica-de-privacidade-moy, bem como os Termos de Uso vigentes (versão {{terms_version}}).

CLÁUSULA 28 — COMUNICAÇÃO ENTRE AS PARTES
As comunicações oficiais, confirmações contratuais e protocolos serão enviados ao e-mail cadastrado pelo CONTRATANTE e disponibilizados na área autenticada da plataforma. O canal oficial da CONTRATADA é suporte@moy.ia.br.

CLÁUSULA 29 — FORMALIZAÇÃO ELETRÔNICA
As partes reconhecem a validade jurídica da contratação eletrônica realizada mediante aceite expresso em ambiente autenticado, nos termos do artigo 10, §2º da Medida Provisória nº 2.200-2/2001, do Código Civil e do Decreto nº 7.962/2013. O registro de integridade SHA-256 assegura a inalterabilidade do texto aceito e não se confunde com assinatura digital ICP-Brasil.

CLÁUSULA 30 — RESOLUÇÃO DE CONFLITOS
Eventuais divergências poderão ser resolvidas prioritariamente pelo canal de atendimento suporte@moy.ia.br ou por meios consensuais, preservado o acesso do consumidor aos órgãos de defesa do consumidor e ao Poder Judiciário.

CLÁUSULA 31 — LEGISLAÇÃO APLICÁVEL E FORO
Este contrato é regido pela legislação brasileira (Lei nº 8.078/1990, Lei nº 10.406/2002, Decreto nº 7.962/2013, Lei nº 12.965/2014, Lei nº 13.709/2018 e MP nº 2.200-2/2001), assegurando-se ao consumidor o direito de propor eventual demanda judicial no foro de seu domicílio.
```

### 2.2 Termos de Uso — MOY `1.0-MOY (Institucional)` (minuta no frontend)

**Fonte:** `frontend/src/lib/legal-documents-moy.ts` (`MOY_TERMS_OF_USE_DOC`).  
**Status:** minuta para aprovação, não publicada; página `/termos-de-uso-moy` com `noindex`.

**Título:** TERMOS DE USO — MOY (Mind Over Yesterday)  
**Versão:** 1.0-MOY (Institucional)  
**Publicação:** A definir na publicação em https://moy.ia.br  
**Última atualização:** Minuta para aprovação — 21/12/2026

A MOY (Mind Over Yesterday — Supere o ontem. Conquiste o amanhã.), acessível em https://moy.ia.br, é uma iniciativa digital de tecnologia educacional voltada à preparação para concursos públicos brasileiros.

Na presente fase de lançamento institucional, o site tem caráter exclusivamente informativo. Funcionalidades de cadastro de conta, teste gratuito de 7 dias, contratação de assinaturas, checkout e cobrança ainda não estão disponíveis e serão liberadas apenas no lançamento comercial, regido por versão específica destes Termos.

#### 1. Identificação do Responsável Legal

- Nome comercial: MOY (Mind Over Yesterday)
- Razão social / Responsável: Olivio Pereira Ferreira
- CNPJ: 39.936.344/0001-42
- Endereço: Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB
- Domínio abrangido: https://moy.ia.br
- Canal de contato proposto: suporte@moy.ia.br (ativação oficial pendente de confirmação de recebimento)
- WhatsApp de suporte: +54 9 11 6888-8202 (ativação oficial pendente de confirmação de recebimento)

#### 2. Escopo da Fase Institucional

Nesta fase institucional, o visitante pode consultar informações sobre a proposta educacional, áreas, bancas e guias informativos; visualizar planos, valores e descontos de caráter meramente informativo; gerenciar preferências de cookies; verificar a integridade SHA-256 de contratos eletrônicos já emitidos pela Moy IA em /verificar-contrato; e entrar em contato pelos canais disponibilizados.

#### 3. Planos Informativos e Lançamento Comercial

Os valores, descontos progressivos no PIX (5% Trimestral, 8% Semestral e 10% Anual) e benefícios exibidos na landing page e em /planos são informativos nesta etapa.

A disponibilidade do teste gratuito de 7 dias, das assinaturas, do checkout via AbacatePay e das regras finais de cartão de crédito, parcelamento, renovação, cancelamento e reembolso ocorrerá somente na abertura do lançamento comercial.

#### 4. Propriedade Intelectual

- Marca nominativa e slogans institucionais confirmados: MOY, Mind Over Yesterday e Supere o ontem. Conquiste o amanhã.
- Assinatura horizontal moy.ia e demais elementos gráficos oficiais publicados no site.
- Códigos-fonte, layouts, interfaces, textos editoriais e estruturas funcionais desenvolvidos para a plataforma.
- A titularidade da marca histórica Moy IA e seus registros contratuais permanece preservada em favor de Olivio Pereira Ferreira (CNPJ 39.936.344/0001-42).

#### 5. Preservação de Documentos e Contratos Históricos

A publicação destes Termos não revoga nem altera os Termos de Uso versão 1.0 (https://olivio.com.br), os contratos eletrônicos já emitidos ou os hashes SHA-256 vinculados à Moy IA. A verificação de integridade permanece acessível em /verificar-contrato.

#### 6. Foro e Atualizações

Estes Termos poderão ser atualizados quando novas funcionalidades entrarem em operação, indicando nova versão e data de vigência. Fica eleito o foro da comarca de João Pessoa - PB, sem prejuízo das normas de proteção ao consumidor aplicáveis.

*MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.*


### 2.3 Política de Privacidade — MOY `1.0-MOY (Institucional)` (minuta no frontend)

**Fonte:** `frontend/src/lib/legal-documents-moy.ts` (`MOY_PRIVACY_POLICY_DOC`).  
**Status:** minuta para aprovação, não publicada; página `/politica-de-privacidade-moy` com `noindex`.

**Título:** POLÍTICA DE PRIVACIDADE — MOY (Mind Over Yesterday)  
**Versão:** 1.0-MOY (Institucional)  
**Publicação:** A definir na publicação em https://moy.ia.br  
**Última atualização:** Minuta para aprovação — 21/12/2026

A MOY (Mind Over Yesterday) valoriza a privacidade, a segurança e a transparência no tratamento dos dados pessoais de seus visitantes, em conformidade com a LGPD (Lei nº 13.709/2018) e o Marco Civil da Internet (Lei nº 12.965/2014).

Nesta fase institucional em https://moy.ia.br, não estão ativos os módulos de cadastro de conta, teste gratuito, assinaturas, processamento de pagamento (checkout) nem geração de conteúdo por inteligência artificial para alunos.

#### 1. Controlador dos Dados

- Nome comercial: MOY (Mind Over Yesterday)
- Controlador / Razão social: Olivio Pereira Ferreira
- CNPJ: 39.936.344/0001-42
- Endereço: Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB
- Domínio abrangido: https://moy.ia.br
- Canal de privacidade proposto: suporte@moy.ia.br (ativação oficial pendente do teste de recebimento)

#### 2. Dados Efetivamente Tratados Nesta Fase

- Registros técnicos de navegação pública (endereço IP, data/hora, navegador e páginas acessadas) via infraestrutura Cloudflare e servidor de hospedagem.
- Preferências de cookies registradas pelo banner de consentimento (CookieConsentBanner) e gerenciáveis em /preferencias-de-cookies.
- Página de contato (/contato) e rodapé: não há formulário nem armazenamento próprio de mensagens nesta fase; o contato ocorre diretamente por link mailto:suporte@moy.ia.br ou link externo para WhatsApp (+54 9 11 6888-8202).
- Verificador de contrato (/verificar-contrato): consulta técnica de código e hash SHA-256 para validação de integridade de contratos históricos da Moy IA, sem exposição de dados pessoais.

#### 3. Cookies e Serviços Externos Identificados na Candidata

- Google Tag Manager e Google Ads estão DESATIVADOS nesta versão institucional da MOY: nenhuma tag de marketing ou analytics de terceiros é carregada ou gera requisições.
- Cloudflare Proxy e Cloudflare Email Routing (route1/2/3.mx.cloudflare.net) para proteção de rede e roteamento de suporte@moy.ia.br.
- WhatsApp (Meta Platforms), acionado exclusivamente quando o visitante clica voluntariamente no link externo de suporte.

#### 4. Processamento pela MOY IA na futura operação comercial

Os recursos comerciais da MOY IA permanecem inativos nesta fase institucional. Quando forem ativados, documentos, trechos de documentos, comandos e outros dados enviados pelo usuário que sejam necessários à ferramenta poderão ser processados em infraestrutura local dedicada e, conforme o recurso, por provedores especializados de inteligência artificial contratados.

A MOY deverá limitar os dados compartilhados ao necessário para a funcionalidade solicitada, adotar controles de segurança e informar, antes da ativação comercial, os fornecedores envolvidos, as condições aplicáveis de armazenamento e eventual processamento internacional. Não inclua senhas, dados bancários ou informações sigilosas de terceiros nos comandos.

#### 5. Direitos do Titular (LGPD — Art. 18)

O titular pode solicitar confirmação de tratamento, acesso, correção, anonimização, bloqueio, eliminação, portabilidade, informação sobre compartilhamento e revogação do consentimento.

As solicitações poderão ser encaminhadas para o canal proposto suporte@moy.ia.br (ativação oficial pendente do teste de recebimento).

#### 6. Documentos Históricos da Moy IA

Os documentos jurídicos históricos (Política de Privacidade versão 1.0 de https://olivio.com.br), contratos emitidos e hashes SHA-256 vinculados à Moy IA permanecem preservados integralmente.

*MOY — Mind Over Yesterday. Transparência, segurança e respeito à sua privacidade.*


### 2.4 Termos de Uso e Política de Privacidade `1.0` semeados no backend (Moy IA)

**Fonte:** `backend/app/services/privacy_service.py` (`DEFAULT_TERMS_V1_CONTENT`, `DEFAULT_PRIVACY_V1_CONTENT`, `DEFAULT_TERMS_V1_SUMMARY`, `DEFAULT_PRIVACY_V1_SUMMARY`).  
**Uso no sistema:** `ensure_privacy_schema()` insere esses textos em `legal_documents` (`doc_type='terms_of_use'` / `'privacy_policy'`, `version='1.0'`, `status='active'`) quando ainda não existe documento do tipo; `record_user_acceptance()` registra o hash/versão desses documentos no cadastro; `get_active_documents()` fornece `terms_version`/`privacy_version` ao preview contratual.

**Termos de Uso — Moy IA (texto integral):**

```text
TERMOS DE USO — Moy IA
Última atualização: 5 de dezembro de 2026

1. Sobre o Moy IA — Plataforma digital de tecnologia educacional com IA para preparação para concursos públicos (https://olivio.com.br).
2. Cadastro e conta de usuário — Conta pessoal e intransferível; contratação de planos pagos destinada a maiores de 18 anos ou legalmente capazes.
3. Utilização da inteligência artificial — Conteúdos gerados por IA podem conter imprecisões; consultar sempre editais, leis e gabaritos oficiais.
4. Finalidade educacional e ausência de garantia de aprovação — Ferramenta de apoio; não garante aprovação, classificação ou posse.
5. Planos, assinaturas e pagamentos — Condições comerciais apresentadas antes da contratação; alterações não afetam períodos já pagos.
6. Cancelamento e direito de arrependimento — Direito de arrependimento em 7 dias (Art. 49 do CDC) com restituição integral sem multas.
7. Utilização adequada da plataforma — Proibição de fraude, compartilhamento de credenciais, extração automatizada ou uso ilícito.
8. Propriedade intelectual — Licença pessoal, limitada, não exclusiva e intransferível.
9. Disponibilidade e manutenção — Manutenções preventivas/corretivas comunicadas sempre que possível.
10. Serviços e conteúdos de terceiros — IA, pagamentos, infraestrutura e comunicação.
11. Privacidade e proteção de dados — Conforme Política de Privacidade e LGPD (Lei nº 13.709/2018).
12. Suspensão e encerramento da conta — Possibilidade de encerramento pelo usuário e medidas proporcionais em caso de violação.
13. Alterações nos Termos de Uso — Comunicação prévia de mudanças relevantes sem restrição retroativa de direitos.
14. Legislação aplicável — CDC, Marco Civil da Internet e LGPD.
15. Atendimento e contato — Olivio Pereira Ferreira | CNPJ: 39.936.344/0001-42 | Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa - PB | suporte@olivio.com.br.
```

**Resumo cadastrado:** Versão inicial oficial (1.0) dos Termos de Uso do Moy IA — publicada em 05/12/2026 por Olivio Pereira Ferreira (CNPJ 39.936.344/0001-42).

**Política de Privacidade — Moy IA (texto integral):**

```text
POLÍTICA DE PRIVACIDADE — Moy IA
Última atualização: 5 de dezembro de 2026

1. Controlador dos dados pessoais — Olivio Pereira Ferreira | CNPJ: 39.936.344/0001-42 | Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa PB | Canal de privacidade: suporte@olivio.com.br.
2. Dados pessoais coletados — Cadastrais, educacionais, interações com IA, técnicos/navegação e financeiros/pagamento.
3. Finalidades do tratamento dos dados — Execução educacional, personalização, assinaturas, segurança e obrigações legais.
4. Bases legais para o tratamento — Execução de contrato, obrigação legal, legítimo interesse, consentimento e exercício regular de direitos (LGPD).
5. Utilização de inteligência artificial — Uso de API Gemini (Google) com minimização de dados pessoais desnecessários.
6. Personalização e decisões automatizadas — Finalidade educacional; direito à revisão nos termos do Art. 20 da LGPD.
7. Compartilhamento de dados pessoais — Não comercializamos dados; compartilhamento estritamente necessário com prestadores tecnológicos.
8. Transferência internacional de dados — Observância à LGPD e regulamentação da ANPD.
9. Cookies e tecnologias semelhantes — Essenciais, desempenho/análise, personalização e marketing mediante base legal/consentimento.
10. Comunicações e marketing — Comunicações promocionais opcionais e revogáveis; mensagens essenciais mantidas enquanto necessárias.
11. Armazenamento e retenção dos dados — Prazo necessário às finalidades, Marco Civil e obrigações legais/fiscais.
12. Segurança das informações — Protocolos seguros, controle de acesso, backups e resposta a incidentes.
13. Direitos dos titulares — Acesso, correção, eliminação, portabilidade, revogação, revisão e petição à ANPD (suporte@olivio.com.br).
14. Exclusão da conta — Respeitadas hipóteses legais de conservação fiscal/financeira e eliminação progressiva de backups.
15. Privacidade de crianças e adolescentes — Observância ao melhor interesse e LGPD.
16. Links e serviços externos — Políticas próprias de terceiros.
17. Atualizações desta Política — Versão vigente no site com data de atualização.
18. Canal de atendimento e privacidade — suporte@olivio.com.br.
```

**Resumo cadastrado:** Versão inicial oficial (1.0) da Política de Privacidade do Moy IA — conformidade LGPD (Lei nº 13.709/2018) e Marco Civil da Internet, publicada em 05/12/2026.

### 2.5 Política de Cancelamento e Reembolso

**Não existe documento autônomo** intitulado “Política de Cancelamento e Reembolso” no repositório. As regras localizadas estão dispersas nos seguintes pontos:

- **Contrato `1.0-MOY`, cláusulas 22 a 24** (texto integral na seção 2.1):
  - Cláusula 22: solicitação de cancelamento “de forma simples e intuitiva na área Minha Assinatura da plataforma ou pelo e-mail suporte@moy.ia.br, recebendo número de protocolo e confirmação”.
  - Cláusula 23: direito de arrependimento em 7 dias corridos, contados da contratação ou do início da disponibilização do serviço, com restituição integral, sem multas, independentemente de uso prévio.
  - Cláusula 24: reembolso integral pelo mesmo meio de pagamento ou via PIX indicado; após 7 dias, eventuais pedidos observarão proporcionalidade e legislação consumerista.
- **Preview contratual** (`backend/app/services/contracts_service.py`, `build_dynamic_contract_preview`): campos persistidos no snapshot comercial:
  - `cancellation_rules`: “Cancelamento disponível a qualquer momento em Minha Assinatura ou via suporte@olivio.com.br, sem renovação automática.”
  - `withdrawal_rules`: “Direito de arrependimento em 7 dias corridos (Art. 49 do CDC) com reembolso integral sem multas.”
- **Termos de Uso legados Olívio AI `1.0`, cláusula 6** (`frontend/src/lib/legal-documents.ts`): cancelamento por funcionalidades da conta ou canais oficiais; arrependimento de 7 dias com restituição integral; após o prazo, condições contratuais e legislação consumerista.
- **Backend de privacidade** (`backend/app/services/privacy_service.py`, `SLA_DAYS_BY_CATEGORY`): categoria `cancellation_refund` com SLA interno de 7 dias; `CATEGORY_LABELS`: “Cancelamento e direito de arrependimento (Art. 49 CDC)”.
- **Endpoint** (`POST /api/v1/privacy/me/cancel-subscription`, `backend/app/api/v1/endpoints/privacy.py`): registra `privacy_requests` com categoria `cancellation_refund`, status `open`, gera protocolo e evento `USER_CANCELLATION_REQUESTED`; calcula `within_7_days` a partir de `active_sub.starts_at`; **não altera o status da assinatura nem executa estorno**; responde com mensagem indicando atendimento prioritário via `suporte@olivio.com.br`.
- **Frontend de assinatura** (`frontend/src/app/(dashboard)/assinatura/page.tsx`): texto informa pagamento único sem renovação automática, direito de arrependimento de 7 dias com reembolso integral e botão “Cancelar assinatura / Solicitar arrependimento (7 dias)”; o botão apenas altera `cancelModalOpen`, **sem modal renderizado nem chamada ao endpoint no arquivo**.
- **Documentos comerciais** (`docs/commercial/MOY_POLITICA_DE_PRECIFICACAO_E_PAGAMENTOS.md` e `MOY_JORNADA_TRIAL_E_CONVERSAO.md`): confirmam pagamento único, ausência de renovação automática e ausência de cobrança ao fim do trial; não definem política autônoma de reembolso.

### 2.6 Documentos legados Olívio AI servidos nas rotas públicas

Os textos integrais de `TERMS_OF_USE_DOC` e `PRIVACY_POLICY_DOC` estão preservados no Apêndice A. Eles são servidos em `/termos-de-uso` e `/politica-de-privacidade`, com metadados de página que declaram a MOY, embora o conteúdo interno identifique “Olívio AI” e `https://olivio.com.br`.

---

## 3. Matriz de correspondência entre documentos e comportamento implementado

| Tema | O que dizem os documentos localizados | Comportamento real evidenciado no código | Situação |
|---|---|---|---|
| Planos e preços | Termos MOY: valores/descontos meramente informativos nesta fase. Landing/FAQ: Trimestral R$ 129,90 (R$ 123,40 PIX, 5%); Semestral R$ 239,90 (R$ 220,71 PIX, 8%); Anual R$ 399,90 (R$ 359,91 PIX, 10%). | `plan_pricing.py`: `DEFAULT_PLAN_PRICE_CENTS` 12990/23990/39990; `PIX_DISCOUNT_PERCENTAGES` 5/8/10; `pix_price_cents` resulta 12340/22071/35991; `/subscriptions/public/plans` exibe “EM BREVE” quando checkout desabilitado. `PLAN_CONTRACT_CATALOG`: 3/6/12 meses (90/180/365 dias). | Valores e percentuais **coincidem**. Documentos MOY precisam sair da fase “informativa” e refletir a contratação real. |
| Período gratuito de 7 dias | Termos MOY: trial “será liberado no lançamento comercial”; não há regra de trial no contrato nem nos documentos MOY. FAQ/landing: 7 dias sem cartão, sem cobrança automática, uma vez por CPF. | `auth.py`: CPF obrigatório e válido; `register_trial_in_ledger` limita a uma concessão por CPF; `access_control.py`: `TRIAL_HOURS=168`, `create_single_trial_for_user` idempotente; `PLAN_TIERS["TRIAL"]`: 1 edital ativo, 2 redações/mês, 3 BancaDNA/mês; sem áudio, voz, Raio-X completo ou previsão de nota; não há cobrança automática ao final. | Regra implementada, mas **sem cobertura documental MOY**; “teste todas as ferramentas” em link de landing diverge dos limites do backend. |
| Formas de pagamento | Termos MOY: checkout/cartão “a confirmar”; FAQ: PIX via AbacatePay; cartão a confirmar. Contrato: PIX à vista e cartão “quando disponibilizada a opção”. | `contracts.py/_offer`: exige `PAYMENTS_ENABLED`, `CHECKOUT_ENABLED`, `PAYMENT_PROVIDER=abacatepay`, chave do ambiente e versão contratual ativa; `card_checkout_available` exige chaves e flags específicas; `admin_essential.py`: `supported_methods_confirmed=["pix"]`, `recurring_card_supported=False`, `automated_refund_supported=False`. | **Somente PIX está confirmado**; cartão depende de decisão e configuração. Documentos institucionais não podem dizer que “não haverá checkout” na fase comercial. |
| Renovação automática | Contrato cl. 8: `auto_renew=False`, renovação “NÃO (pagamento único por período determinado)”; FAQ/planos: sem renovação automática; Termos Olívio legados têm linguagem genérica para planos recorrentes. | `PLAN_CONTRACT_CATALOG`: `modality="pagamento_unico"`; `auto_renew=False` nos três planos; gateway atual sem cartão recorrente confirmado. | **Coerente** no contrato/backend; Termos legados e minutas MOY precisam explicitar “pagamento único, sem renovação automática”. |
| Cancelamento | Contrato cl. 22: solicitação em Minha Assinatura ou e-mail, com protocolo e confirmação. Snapshot: cancelamento em Minha Assinatura ou `suporte@olivio.com.br`. Termos MOY: regras “ocorrerão no lançamento”. | Existe endpoint que apenas registra solicitação e protocolo; não altera assinatura. O botão da página de assinatura não abre modal nem chama o endpoint no arquivo. Não há renovação automática a cancelar. | **Divergência operacional relevante**: a promessa contratual/UX de cancelamento simples não está concluída no frontend; canal de e-mail divergente. |
| Direito de arrependimento | Contrato cl. 23: 7 dias corridos da contratação ou início da disponibilização, restituição integral, sem multas, independentemente de uso prévio. Termos legados cl. 6: 7 dias da contratação ou recebimento do serviço. | Endpoint registra solicitação CDC, calcula `within_7_days` com base em `active_sub.starts_at` (se assinatura ativa), nunca nega automaticamente; resposta cita `suporte@olivio.com.br`. Início do contrato é gravado no preview/aceite (`starts_at=now`), antes da confirmação financeira; cláusula 7 fala em início na confirmação. | Prazo de 7 dias está previsto, mas há **divergência de marcos temporais** (aceite vs. confirmação vs. disponibilização) e de canal; revisão jurídica e técnica necessária. |
| Reembolso | Contrato cl. 24: reembolso integral pelo mesmo meio ou PIX; após 7 dias, proporcionalidade e legislação consumerista. Não há política autônoma. | `admin_essential.py` informa `automated_refund_supported=False`; existem tratamento de eventos de estorno/chargeback no webhook, mas não estorno automático disparado pelo pedido do usuário; endpoint só registra protocolo; resposta cita atendimento via `suporte@olivio.com.br`. | **Fluxo manual**; prazo operacional, responsável, forma de execução e regra pós-7 dias não estão documentados nem automatizados. |
| Utilização de inteligência artificial | Contrato cl. 13: recursos MOY IA para análise de editais, questões, resumos, correção, apoio pedagógico; processamento local dedicado e/ou provedores especializados; remete à Política de Privacidade. Privilégio MOY: não tem seção de IA. Política MOY: recursos comerciais inativos, informará provedores antes da ativação. Política legada: API Gemini. | `ai_orchestrator.py` inventaria: Ollama/Qwen/BGE-M3 local; Gemini (`gemini-flash-lite-latest`); Groq via LiteLLM; NVIDIA Nemotron Lightning 30B-A3B e Parse com flags de staging; gateway LiteLLM. Código de orquestração usa fallback entre provedores; dados de documentos/questões/usuários podem ser enviados a provedores externos quando habilitados. | **Lacuna documental**: Termos MOY não regem IA; Privacidade MOY diz que IA está inativa; contrato é genérico; política legada cita apenas Gemini; lista efetiva de produção precisa ser confirmada. |
| Limitações dos serviços | Contrato cl. 14–16 e 20: erros de IA, sem garantia de aprovação, indisponibilidade, cotas. Landing/planos: Anual com editais e correções “ilimitados”; materiais mencionam “uso justo” em BancaDNA (150/mês). | `PLAN_TIERS`: Trimestral 1 edital/2 redações/0 BancaDNA; Semestral 3/8/30; Anual ilimitado com fair use de 60 redações/mês e 150 BancaDNA/mês; pausa anual 1× até 30 dias; `public_plan_limits` expõe os limites no contrato/API; trial com limites próprios. | **Contradição de comunicação**: “ilimitado” no frontend/planos vs. teto de uso justo no backend; contrato dinâmico herda os tetos corretos. Pausa anual prometida no frontend/contrato-benefícios, mas sem cláusula específica de regras. |
| Proteção de dados pessoais | Minuta MOY: apenas dados de navegação/cookies/contato/verificador, pois módulos comerciais estariam inativos. Política legada: dados cadastrais, educacionais, IA, financeiros, bases legais, compartilhamento, transferência internacional. Contrato cl. 27 remete à Política vigente `{{privacy_version}}`. | Backend coleta e armazena cadastro (nome, e-mail, CPF/CPF HMAC, senha hash), dados de estudo, interações de IA, contratos/aceites, dados financeiros/pagamento, consentimentos e solicitações LGPD; `record_user_acceptance` grava versão/hash do documento semeado `1.0`; `privacy/me/export` exporta dados; `DELETE`/exclusão anonimiza campos diretos do perfil e encerra assinaturas. | **Minuta MOY incompatível com a operação comercial**; versões/hashes de aceite divergem do documento exibido; política legada não reflete todos os provedores atuais. |
| Armazenamento de informações | Minuta MOY: não descreve armazenamento/retenção comercial. Política legada: prazo necessário, obrigações legais, Marco Civil, backups temporários. | Tabelas de usuários, estudos, contratos, financeiro, privacidade e auditoria persistem em PostgreSQL; exclusão de conta altera apenas campos diretos de `users` (`full_name`, `email`, `cpf`, `is_active`) e expira assinaturas; não há rotina de expurgo/anonimização dos demais registros no endpoint; retenção de backups não está parametrizada em documento localizado. | **Lacuna e risco LGPD**: definir prazos, escopo de eliminação/anonimização, backups e responsável antes de publicar a política comercial. |
| Direitos dos titulares | Minuta MOY: lista direitos do Art. 18 e canal proposto `suporte@moy.ia.br` pendente. Política legada: lista direitos, canal `suporte@olivio.com.br`, prazos legais. | Endpoints: overview, export, preferências de comunicação, solicitação LGPD por categoria, cancelamento, exclusão de conta; SLA interno por categoria (15 dias para acesso/portabilidade/exclusão/revisão; 5 para correção/revogação; 7 para cancelamento/arrependimento); export/retorno usam contato `suporte@olivio.com.br`; admin atualiza solicitações. | Backend oferece fluxo de direitos, mas **canal e texto público precisam ser unificados**; minuta não descreve os mecanismos reais. |
| Atendimento e suporte | Minuta MOY: `suporte@moy.ia.br` e WhatsApp `+54 9 11 6888-8202`, ambos “ativação oficial pendente de confirmação”. Página de contato: `suporte@moy.ia.br`. Contrato `1.0-MOY`: substitui para `suporte@moy.ia.br`. | `config.py`: `SUPPORT_EMAIL = "suporte@olivio.com.br"` por padrão; `contracts_service.py`: `cancellation_rules` hardcoded `suporte@olivio.com.br`; `privacy.py`: respostas/exportação citam `suporte@olivio.com.br`; frontend de assinatura exibe “Atendimento também por suporte@moy.ia.br”. | **Canal oficial não está unificado**; publicar documentos com canal pendente é risco de descumprimento informativo e de suporte. |
| Cookies e tracking | Minuta MOY: GTM e Google Ads “DESATIVADOS nesta versão institucional”. | `layout.tsx`: carrega GTM `GTM-NBLQRKXJ` e Google Ads `AW-18613931323` somente se `NEXT_PUBLIC_ENABLE_TRACKING === "true"` **e** `NEXT_PUBLIC_MOY_INSTITUTIONAL !== "true"`. Banner de cookies grava preferências. | Condicional ao ambiente; se o lançamento comercial usar tracking, a política e o banner precisam ser atualizados; confirmar variáveis de produção antes de publicar. |

---

## 4. Contradições, lacunas e riscos documentais identificados

1. **Cláusulas de indisponibilidade comercial nas minutas MOY.** A minuta dos Termos `1.0-MOY` afirma que o site é “exclusivamente informativo” e que cadastro, trial, assinaturas, checkout e cobrança “ainda não estão disponíveis” (introdução e seções 2–3). A minuta de Privacidade afirma que cadastro, trial, assinaturas, pagamento e IA “não estão ativos” e descreve apenas dados de navegação (introdução e seções 2–4). Isso conflita com o fluxo comercial já implementado em `/register`, `/teste-gratis`, `/planos`, `/assinatura` e `/contracts/*` e com o próprio contrato `1.0-MOY`.
2. **Contradição interna na página `/planos`.** O subtítulo diz que “o teste gratuito e as assinaturas serão liberados no lançamento comercial”, enquanto a primeira FAQ diz “Aceitamos pagamento antecipado via PIX pelo checkout seguro integrado (AbacatePay)”; a FAQ de pagamento em `moy-faq-cta-sections.tsx` ainda diz “As assinaturas ainda não estão disponíveis” e lista renovação/cancelamento/reembolso como “a confirmar”.
3. **Três conjuntos distintos de Termos/Privacidade.** As minutas MOY (frontend, `noindex`, não publicadas), os documentos `1.0` “Moy IA” do backend (`legal_documents`) e os documentos longos Olívio AI `1.0` (rotas públicas `/termos-de-uso` e `/politica-de-privacidade`) têm textos, títulos e canais diferentes. O cadastro e o modal de contratação apontam para `/termos-de-uso` e `/politica-de-privacidade` (Olívio AI) mesmo exibindo rótulo “MOY”; o backend registra o aceite dos documentos condensados “Moy IA 1.0”; o contrato `1.0-MOY` usa placeholders de versão preenchidos pelo backend (`1.0`) e remete a `/politica-de-privacidade-moy`. Não há correspondência biunívoca entre o que o usuário lê, o que o backend registra e o que o contrato referencia.
4. **Metadados das páginas legadas.** `frontend/src/app/(public)/termos-de-uso/page.tsx` e `.../politica-de-privacidade/page.tsx` declaram descrição/canonical de MOY (`https://moy.ia.br/...`, versão 1.0), mas renderizam os documentos `TERMS_OF_USE_DOC`/`PRIVACY_POLICY_DOC` da Olívio AI `1.0` (`https://olivio.com.br`). As páginas `-moy` são `noindex` e exibem “Minuta para aprovação”.
5. **Navegação cruzada entre documentos.** `LegalDocumentViewer` monta o link “Ler Política de Privacidade / Ler Termos de Uso” sempre para `/politica-de-privacidade` ou `/termos-de-uso` (legado Olívio AI), inclusive quando renderiza as minutas MOY. O rodapé MOY aponta para as minutas `-moy`. O usuário pode transitar de um documento MOY para um documento Olívio AI sem aviso.
6. **Status do Contrato `1.0-MOY` e dependência de marca Config.** `seed_moy_contract_version` cria a versão como `draft` por padrão e há comentário “INATIVO ATÉ APROVAÇÃO FINAL”; a ativação ocorre por rota administrativa que arquiva a versão ativa anterior. O código seleciona `assinatura-padrao-moy` somente quando `settings.BRAND_NAME == "moy"` (padrão de `config.py`: `"Moy IA"`), e `COMPANY_INFO`/`cancellation_rules` usam padrões/configuração (`SUPPORT_EMAIL`, `BRAND_NAME`, `FRONTEND_BASE_URL`). Antes de publicar, confirmar variáveis de ambiente produtivas e o registro da versão. (O histórico registra que a produção não possui `1.0-MOY` e opera outra versão MOY; não revalidado nesta rodada.)
7. **Marca residual “Moy IA” em artefatos da contratação MOY.** O checkbox do modal de contratação diz “Contrato de Prestação de Serviços do Moy IA”; o resumo do PDF gerado em `contracts_service.py` usa “(Moy IA)”; o título do template ainda diz “POR ASSINATURA” embora os planos sejam de pagamento único por período determinado. Ajustar texto/identidade na nova versão, sem alterar `1.0-MOY` já versionada.
8. **Canal de suporte/privacidade divergente e pendente.** A minuta MOY propõe `suporte@moy.ia.br` e WhatsApp `+54 9 11 6888-8202`, ambos com ativação “pendente de confirmação”. O código padrão de `SUPPORT_EMAIL` é `suporte@olivio.com.br`; `privacy.py` responde/exporta com `suporte@olivio.com.br`; `cancellation_rules` do preview usa `suporte@olivio.com.br`; o template `1.0-MOY` substitui ocorrências para `suporte@moy.ia.br`; a página de assinatura exibe ambos os conceitos. É necessário definir e testar o canal oficial antes de qualquer publicação.
9. **Trial sem documento e com limites não divulgados.** O backend concede 168 h uma única vez por CPF, exigindo CPF no cadastro, sem cartão, sem cobrança automática, com cotas reduzidas (1 edital, 2 redações/mês, 3 BancaDNA/mês; sem áudio/voz/Raio-X completo/previsão de nota). Nenhum documento MOY rege o trial; o link de `/planos` ainda afirma “Teste todas as ferramentas por 7 dias sem cartão”, divergente dos limites reais.
10. **“Ilimitado” vs. uso justo.** O frontend (`plan-offers.ts`, `/planos`) anuncia “Editais e concursos ILIMITADOS”, “Correção de Redação e Discursivas ilimitada”; o backend (`PLAN_TIERS`) aplica uso justo de 60 redações/mês e 150 BancaDNA/mês no Anual; o contrato dinâmico usa `public_plan_limits` e mostra os tetos. Alinhar a comunicação e o contrato para não haver promessa de ilimitado contrariada por cota.
11. **Pausa anual sem cláusula contratual específica.** O plano Anual promete “1 pausa de 30 dias pós-prova”; o backend implementa `/subscriptions/pause` e `/subscriptions/resume` (1 uso, até 30 dias, extensão do vencimento pelos dias pausados). O contrato `1.0-MOY` apenas menciona a pausa dentro dos benefícios dinâmicos, sem regras; os Termos MOY não tratam do tema.
12. **Desconto PIX 1× por CPF não explicitado nos documentos MOY.** A FAQ pública informa “válido 1× por CPF”; o backend (`contracts.py/_offer`) verifica contratos confirmados com desconto e `pix_discount_usages` por usuário/CPF e passa a cobrar valor cheio nas contratações seguintes; contrato cl. 10 só remete a “regras previamente informadas”. Explicitar a regra no contrato/Termos para transparência.
13. **Cancelamento contratual sem implementação completa.** Contrato cl. 22 promete cancelamento “simples e intuitivo na área Minha Assinatura” com protocolo e confirmação. No frontend, o botão apenas faz `setCancelModalOpen(true)` e não há modal nem chamada a `/privacy/me/cancel-subscription` no arquivo; o endpoint existente registra a solicitação, mas não altera o status da assinatura. O snapshot comercial ainda menciona `suporte@olivio.com.br`. Não publicar Termos/Política descrevendo cancelamento imediato na área autenticada enquanto o fluxo não estiver operacional ou ajustar o texto ao procedimento efetivamente disponível.
14. **Arrependimento e marco temporal divergente.** Contrato cl. 23 conta 7 dias da contratação ou do início da disponibilização; Termos legados cl. 6 falam em contratação ou recebimento do serviço; o endpoint verifica `active_sub.starts_at`; no aceite/preview contratual, `starts_at` e `expires_at` são calculados com `now` antes da confirmação financeira; a cláusula 7 diz início na data prevista ou na efetiva confirmação financeira. É necessário alinhar o cálculo de vigência e o texto jurídico (revisão jurídica) e ajustar o fluxo técnico se o proprietário optar pela contagem a partir da confirmação.
15. **Reembolso não automatizado e sem política operacional.** O gateway atual declara `automated_refund_supported=False`; o endpoint de cancelamento/arrependimento só registra protocolo e evento; o contrato promete restituição integral em 7 dias pelo mesmo meio ou PIX. Não há documento com prazo operacional, responsável, forma de solicitação, comprovante, tratamento de chargeback ou regra pós-7 dias; a resposta do endpoint ainda usa e-mail Olívio. Definir fluxo manual e prazos antes da publicação comercial.
16. **IA: documentos desatualizados e lista de provedores incompleta.** Minuta MOY diz IA inativa; Termos MOY não têm cláusula de IA; contrato cl. 13 é genérico; política legada cita apenas Gemini. O código orquestra Ollama/Qwen/BGE-M3 local, Gemini, Groq via LiteLLM, NVIDIA Nemotron Lightning/Parse (flags de staging) e gateway LiteLLM. A política comercial precisa descrever categorias de dados enviadas, finalidades, provedores efetivamente ativos em produção, transferência internacional, retenção/treinamento e limitações; a lista deve ser confirmada pelo proprietário/técnica antes de publicar.
17. **Privacidade incompatível com a operação comercial.** A minuta MOY descreve apenas navegação pública, cookies, contato por mailto e verificador de contrato, pois pressupõe módulos inativos. A operação comercial armazena cadastro (nome, e-mail, CPF/CPF HMAC, senha hash), dados educacionais, interações de IA, contratos/aceites, dados financeiros/pagamentos, consentimentos e solicitações LGPD. A política comercial precisa substituir esse escopo e refletir os documentos que o backend realmente registra.
18. **Direitos dos titulares e exclusão de conta com lacunas.** O backend oferece exportação (`/privacy/me/export`), solicitações por categoria, preferências e exclusão de conta; a exclusão encerra assinaturas ativas, revoga consentimentos, registra protocolo e altera apenas `full_name`, `email`, `cpf` e `is_active` em `users`, retornando mensagem de “dados pessoais anonimizados”. Os demais registros vinculados ao `user_id` (estudos, contratos, eventos, etc.) não são eliminados/anonimizados no endpoint; a política não pode prometer eliminação total sem definir/implementar esse escopo. Também não foi localizado encarregado (DPO) nominado nem prazos concretos de retenção/backup.
19. **Cookies/tracking.** A minuta MOY afirma GTM/Google Ads desativados; o layout só os carrega quando `NEXT_PUBLIC_ENABLE_TRACKING=true` e `NEXT_PUBLIC_MOY_INSTITUTIONAL` não é `true`. Se o lançamento comercial ativar tracking, a política e o banner de consentimento precisam ser atualizados e as preferências precisam refletir a realidade. Confirmar as variáveis de ambiente produtivas antes de publicar.
20. **Integridade e versionamento.** O seed do contrato recusa publicar `1.0-MOY` se o hash divergir (`b82d4f10…`). Qualquer ajuste de texto deve gerar **nova versão** em `contract_versions` (rascunho → revisão → publicação), arquivando a anterior sem sobrescrever; a versão `1.0-MOY` atual deve permanecer intacta. Para Termos/Privacidade, o backend tem rota administrativa que arquiva a versão ativa e cria nova versão com hash, mas as minutas MOY do frontend ainda não estão persistidas no backend; publicar apenas no frontend sem atualizar o backend manteria a divergência de aceites.

---

## 5. Cláusulas que ainda descrevem a MOY como indisponível comercialmente

- **Termos MOY `1.0-MOY (Institucional)`**
  - Introdução: “Na presente fase de lançamento institucional, o site tem caráter exclusivamente informativo. Funcionalidades de cadastro de conta, teste gratuito de 7 dias, contratação de assinaturas, checkout e cobrança ainda não estão disponíveis e serão liberadas apenas no lançamento comercial, regido por versão específica destes Termos.”
  - Seção 2 (“Escopo da Fase Institucional”): limita o visitante a consultar informações, visualizar planos informativos, gerenciar cookies, verificar contrato e contatar canais; não menciona conta, trial ou assinatura.
  - Seção 3 (“Planos Informativos e Lançamento Comercial”): afirma que valores/descontos são informativos e que a disponibilidade de trial, assinaturas, checkout e regras finais de cartão, parcelamento, renovação, cancelamento e reembolso ocorrerá somente na abertura comercial.
- **Política de Privacidade MOY `1.0-MOY (Institucional)`**
  - Introdução: “Nesta fase institucional ... não estão ativos os módulos de cadastro de conta, teste gratuito, assinaturas, processamento de pagamento (checkout) nem geração de conteúdo por inteligência artificial para alunos.”
  - Seção 2 (“Dados Efetivamente Tratados Nesta Fase”): descreve somente registros de navegação, cookies, contato por link e verificador de contrato.
  - Seção 4 (“Processamento pela MOY IA na futura operação comercial”): “Os recursos comerciais da MOY IA permanecem inativos nesta fase institucional...”; informa que fornecedores/armazenamento/internacionalização serão informados antes da ativação.
  - Seção 3: declara GTM/Google Ads desativados “nesta versão institucional”.
- **Frontend / landing / FAQ**
  - `frontend/src/app/(public)/planos/page.tsx`: subtítulo “O teste gratuito e as assinaturas serão liberados no lançamento comercial”; em contraste, a FAQ de pagamento afirma que aceita PIX via AbacatePay.
  - `frontend/src/components/moy/lab/landing-06e/moy-faq-cta-sections.tsx`: “As assinaturas ainda não estão disponíveis e serão liberadas no lançamento comercial da MOY, sem data anunciada nesta fase.”; “A confirmar para a MOY: condições de pagamento no cartão de crédito, parcelamento, renovação, cancelamento e reembolso.”
  - `frontend/src/lib/landing-features.ts` (config `/teste-gratis`): descrição SEO “Conheça a proposta da MOY e fale com nossa equipe para acompanhar o lançamento comercial...”, embora o restante da página anuncie cadastro e 7 dias grátis.
  - Componentes de hero/propostas (`human-editorial-hero.tsx`, `proposal-e-motion.tsx`, `proposal-f-immersive.tsx`): avisos de que o período gratuito estará disponível “em breve”/“na versão completa”.
  - Páginas `/termos-de-uso-moy` e `/politica-de-privacidade-moy`: metadados “Minuta ... institucional”, `robots: noindex, nofollow`, `publishedAt: A definir`.
- **Documentos legados Olívio AI `1.0`**: não há frase de indisponibilidade comercial, mas descrevem marca/site/canal Olívio e cláusulas genéricas de renovação recorrente, não a operação MOY por pagamento único.

---

## 6. Propostas de atualização documental (rascunhos — NÃO publicar)

> **Advertência:** as propostas abaixo são documentos de trabalho para aprovação do proprietário e posterior revisão jurídica. Não alteram os arquivos vigentes, não foram gravadas no backend e contêm marcadores `[DEFINIR]`/`{{...}}` onde existe decisão pendente. Nenhuma regra comercial nova deve ser considerada aprovada por aparecer neste rascunho.

### 6.1 Regras de governança e versionamento propostas

1. **Preservar `1.0-MOY`**: não editar `STANDARD_CONTRACT_MOY_V1_TEMPLATE` em lugar que altere o hash `b82d4f10…`; criar nova versão contratual (número a definir, ex.: `1.1-MOY` ou `2.0-MOY`) como `draft`, revisar, aprovar e só então publicar via fluxo administrativo auditado, arquivando a anterior sem sobrescrever. Manter o template histórico `assinatura-padrao` intacto.
2. **Unificar os documentos de Termos/Privacidade**: uma única fonte canônica por documento, com mesmo título/versão/hash no frontend e em `legal_documents` (backend), referenciada pelo contrato (`terms_version`/`privacy_version`). Não reutilizar as rotas legadas Olívio AI para aceite MOY; definir se `/termos-de-uso` e `/politica-de-privacidade` passarão a exibir a versão MOY aprovada ou se o fluxo MOY apontará exclusivamente para `/termos-de-uso-moy`/`/politica-de-privacidade-moy`.
3. **Publicação somente após aprovação**: proprietário aprova os textos; revisão jurídica valida; só então publicar novas versões e definir `requires_reacceptance`/comunicação. Registrar data de vigência real (substituir “A definir”).
4. **Corrigir antes ou junto da publicação**: canal oficial de suporte/privacidade; link do modal de contratação e cadastro; numeração/identidade “MOY”; botão e fluxo de cancelamento; resposta do endpoint de arrependimento; versões/hashes; lista de provedores de IA; política de retenção/exclusão.
5. **Não publicar** os documentos institucionais como se fossem comerciais; eles podem ser mantidos como histórico/arquivo após a nova versão.

### 6.2 Proposta de alterações para nova versão do Contrato (sem alterar `1.0-MOY`)

| Cláusula | Ajuste proposto | Fundamento/evidência |
|---|---|---|
| Título e cl. 1–2 | Avaliar trocar “por assinatura” por “por período determinado” ou definir “assinatura” como acesso pago não recorrente; garantir preenchimento de `{{nome_fantasia}}` como MOY/Mind Over Yesterday, `{{site_empresa}}` `https://moy.ia.br`, `{{email_empresa}}` canal oficial confirmado. | Planos são `pagamento_unico`/`auto_renew=False`; `COMPANY_INFO` depende de configuração. |
| Cl. 6 | Explicitar PIX via AbacatePay em parcela única; cartão somente se habilitado e com valor total/parcelas/créscimos exibidos antes da confirmação; desconto PIX condicionado à elegibilidade e informado como válido uma única vez por CPF. | `plan_pricing.py`, `contracts.py/_offer`, FAQ. |
| Cl. 7 | Alinhar o marco inicial e o cálculo de término com o comportamento efetivo após confirmação financeira; revisar com jurídico se o período começa na contratação ou na confirmação/disponibilização. | Preview grava `starts_at=now`; cl. 7 admite confirmação financeira; endpoint CDC usa `active_sub.starts_at`. |
| Cl. 8–10 | Manter ausência de renovação automática; manter cl. 9 condicional ao cartão; incluir regra de 1× por CPF no desconto PIX. | Backend sem renovação; `full` em `_offer`. |
| Cl. 11, 21, 28, 30 | Unificar canal oficial em `{{email_empresa}}`/placeholders preenchidos pelo backend, sem hardcode divergente. | `cancellation_rules` hardcoded Olívio; template substitui para Moy. |
| Cl. 13 | Atualizar descrição de IA para refletir processamento local e provedores especializados efetivamente ativos, remetendo à Política de Privacidade comercial; manter vedação a dados sensíveis/segredos. | `ai_orchestrator.py`; minuta MOY inativa; política legada incompleta. |
| Cl. 20 e nova cláusula de limites/pausa | Explicitar cotas por plano, uso justo (Anual: até 60 redações/mês e 150 BancaDNA/mês; Semestral 8/30; Trimestral 2/0) e regras da pausa anual (1 pausa de até 30 dias, com extensão do vencimento pelos dias pausados), conforme backend. | `PLAN_TIERS`; `/subscriptions/pause` e `/resume`. |
| Cl. 22–24 | Adequar cancelamento ao fluxo realmente disponível (protocolo; sem cobrança futura por pagamento único); definir canal; manter 7 dias de arrependimento com reembolso integral; definir procedimento operacional/prazo e regra pós-7 dias com revisão jurídica. | Endpoint registra protocolo sem cancelar/estornar; `automated_refund_supported=False`; ausência de política autônoma. |
| Cl. 27 | Referenciar as versões e URLs canônicas aprovadas (`{{terms_version}}`/`{{privacy_version}}`), corrigindo a divergência entre versão do backend e página `/politica-de-privacidade-moy`. | `privacy_service.py` semeia versão `1.0`; minuta MOY é `1.0-MOY`; template usa URL `-moy`. |
| Nova cláusula de trial (ou remissão aos Termos) | Definir que o teste gratuito de 7 dias é regido pelos Termos de Uso, tem duração de 168 h, uma concessão por CPF, sem cartão/cobrança automática e com limites informados; não se confunde com plano pago. | `auth.py`, `access_control.py`, `PLAN_TIERS["TRIAL"]`. |
| Termos do contrato/aceite | Ajustar checkbox e resumo do PDF para marca MOY e versão contratual correta; preservar hash/versão aceitos. | `contract-checkout-modal.tsx` e `contracts_service.py` com “Moy IA”. |

### 6.3 Proposta de Termos de Uso — MOY (fase comercial) — RASCUNHO

> **RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica.** Versão sugerida: `[DEFINIR: ex. 1.1-MOY]`. Substituir `{{canal_suporte}}` pelo canal oficial confirmado.

**TERMOS DE USO — MOY (Mind Over Yesterday)**

1. **Identificação do responsável e aceite.** A MOY (Mind Over Yesterday) é uma iniciativa digital de tecnologia educacional acessível em `https://moy.ia.br`, operada por Olivio Pereira Ferreira, CNPJ 39.936.344/0001-42, com endereço em Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB. O cadastro, o uso da plataforma e a contratação de planos implicam aceite expresso destes Termos e ciência da Política de Privacidade. A contratação de planos pagos é destinada a maiores de 18 anos ou legalmente capazes; menores observarão as autorizações e proteções legais aplicáveis. Canal oficial: `{{canal_suporte}}` (confirmar ativação e recebimento antes de publicar).
2. **Escopo da plataforma.** A MOY oferece ambiente digital de apoio à preparação para concursos públicos, incluindo organização de estudos, edital verticalizado, cronograma, questões comentadas, caderno de erros, flashcards, Vade Mecum, simulados, resumos, correção de redações/discursivas e ferramentas assistidas por inteligência artificial, conforme o plano ou período gratuito e as funcionalidades efetivamente disponibilizadas.
3. **Cadastro e conta.** O usuário deve fornecer informações verdadeiras, completas e atualizadas, incluindo CPF válido quando exigido para cadastro, elegibilidade do teste gratuito e contratação. A conta é pessoal e intransferível. O usuário é responsável por manter credenciais em segurança, não compartilhar acesso indevidamente, atualizar seus dados e comunicar suspeita de acesso não autorizado pelo canal oficial.
4. **Período gratuito de 7 dias.** A conta elegível recebe um único período gratuito de 7 dias (168 horas), sem exigência de cartão de crédito e sem cobrança automática ao término, limitado a uma concessão por CPF, conforme validação do backend. O teste observa os limites vigentes da modalidade gratuita, incluindo 1 edital ativo, até 2 correções de redação/discursivas por mês e até 3 gerações de questões inéditas BancaDNA por mês, não incluindo recursos de áudio, voz, Raio-X completo da banca ou previsão de desempenho em PDF. Ao final do prazo, o acesso gratuito expira sem cobrança automática e o histórico pedagógico permanece associado à conta, observada a legislação aplicável e a Política de Privacidade. A elegibilidade é decidida pelo servidor.
5. **Planos, preços e pagamento.** Os planos vigentes são: Trimestral — 3 meses (90 dias), referência R$ 129,90, PIX elegível R$ 123,40 (5% de desconto); Semestral — 6 meses (180 dias), referência R$ 239,90, PIX elegível R$ 220,71 (8%); Anual — 12 meses (365 dias), referência R$ 399,90, PIX elegível R$ 359,91 (10%). Os descontos PIX são condicionados à elegibilidade confirmada pelo servidor e informados como válidos uma única vez por CPF. O pagamento via PIX é processado pela AbacatePay em parcela única. A modalidade cartão de crédito somente será oferecida quando habilitada e após exibição prévia do valor total, número de parcelas e eventuais acréscimos; enquanto não habilitada, não integra a oferta. Os valores e condições aplicáveis são os exibidos na proposta/contrato aceitos no momento da contratação. Os planos são de pagamento único por período determinado, sem renovação automática e sem cobrança recorrente.
6. **Limites de uso e pausa.** A utilização observa os limites do plano e o uso justo informados antes da contratação e no contrato: Trimestral — 1 edital ativo, até 2 correções de redação/mês, sem BancaDNA; Semestral — até 3 editais simultâneos, até 8 correções/mês e até 30 questões BancaDNA/mês; Anual — editais simultâneos ilimitados, até 60 correções de redação/discursivas/mês e até 150 questões BancaDNA/mês em uso justo, além de 1 pausa de até 30 dias, que congela o acesso e estende o vencimento pelos dias efetivamente pausados quando retomado. O uso abusivo, automatizado não autorizado ou que comprometa a estabilidade do serviço pode ser limitado conforme estes Termos e a legislação.
7. **Cancelamento e direito de arrependimento.** Como os planos são de pagamento único e não possuem renovação automática, não há cobrança futura a cancelar. O usuário pode solicitar cancelamento na área de assinatura ou pelo canal oficial, recebendo protocolo. Em contratações realizadas pela internet, o consumidor pode exercer o direito de arrependimento no prazo de 7 dias corridos, nos termos do art. 49 do CDC, com restituição integral dos valores pagos, sem multas ou penalidades, independentemente da utilização prévia das funcionalidades digitais. Após o prazo legal, eventuais pedidos observarão a legislação consumerista e as condições aplicáveis. A política específica de cancelamento e reembolso integra estes Termos. [DEFINIR com o proprietário/jurídico: efeito do cancelamento sobre o acesso já pago; prazo operacional de reembolso; regra pós-7 dias; texto do marco inicial do prazo.]
8. **Utilização da inteligência artificial.** A MOY utiliza recursos de inteligência artificial para análise de editais, geração de questões, resumos, correção de redações e apoio pedagógico, podendo processar dados em infraestrutura local dedicada e/ou por provedores especializados contratados, conforme detalhado na Política de Privacidade. Conteúdos gerados por IA podem conter erros, imprecisões ou referências desatualizadas; o usuário deve confirmar informações em editais, leis, gabaritos e fontes oficiais. A plataforma não garante aprovação, classificação, nomeação, posse ou notas específicas. É vedado inserir senhas, dados bancários, dados pessoais sensíveis ou informações sigilosas de terceiros nos comandos de IA.
9. **Disponibilidade, manutenção e terceiros.** A MOY empregará esforços contínuos para manter o serviço disponível, podendo ocorrer interrupções temporárias por manutenção, atualizações, falhas de conectividade ou instabilidades de terceiros, observados os direitos legais do consumidor. A plataforma pode utilizar serviços de terceiros para IA, pagamentos, hospedagem, segurança e comunicação; a utilização não afasta as responsabilidades legalmente atribuídas à MOY.
10. **Propriedade intelectual.** A marca MOY, identidade visual, interfaces, código-fonte, metodologias e conteúdos originais pertencem à contratada. A contratação concede licença pessoal, limitada, não exclusiva e intransferível de uso. Materiais inseridos pelo usuário permanecem sob sua titularidade, autorizando o tratamento técnico necessário à execução das funcionalidades. É vedada revenda, cessão, compartilhamento comercial de credenciais, engenharia reversa ou extração automatizada não autorizada.
11. **Privacidade e proteção de dados.** O tratamento de dados pessoais observa a LGPD (Lei nº 13.709/2018), o Marco Civil da Internet (Lei nº 12.965/2014) e a Política de Privacidade MOY, que descreve dados tratados, finalidades, bases legais, compartilhamento, transferência internacional, segurança, retenção e direitos dos titulares. O canal de privacidade é `{{canal_suporte}}` (confirmar). O titular pode exercer os direitos do art. 18 da LGPD, inclusive acesso, correção, portabilidade, eliminação, revogação de consentimento e revisão de decisões automatizadas.
12. **Suspensão e encerramento.** O usuário pode solicitar o encerramento da conta pelos mecanismos da plataforma/canal oficial, cientes das consequências descritas na Política de Privacidade. A MOY pode suspender ou encerrar o acesso em casos comprovados de fraude, violação grave destes Termos, risco à segurança ou determinação legal/judicial, garantindo contraditório e comunicação quando cabível.
13. **Alterações, versionamento e histórico.** Estes Termos podem ser atualizados para refletir mudanças legais, técnicas ou operacionais, com indicação de nova versão e data de vigência; alterações relevantes serão comunicadas e não restringirão retroativamente direitos adquiridos. Documentos e contratos históricos, incluindo a versão `1.0-MOY (Institucional)` e os documentos Olívio AI `1.0`, permanecem preservados para auditoria e verificação de integridade.
14. **Legislação, foro e atendimento.** Aplica-se a legislação brasileira, em especial CDC, Código Civil, Marco Civil, LGPD e Decreto nº 7.962/2013. O consumidor pode buscar os canais oficiais, órgãos de defesa do consumidor ou o Poder Judiciário, preservado o foro legalmente competente. Atendimento: `{{canal_suporte}}` (confirmar) e suporte técnico na plataforma.

### 6.4 Proposta de Política de Privacidade — MOY (fase comercial) — RASCUNHO

> **RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica.** Versão sugerida: `[DEFINIR: ex. 1.1-MOY]`. Substituir `{{canal_privacidade}}` pelo canal oficial confirmado e completar os campos `[DEFINIR]`.

**POLÍTICA DE PRIVACIDADE — MOY (Mind Over Yesterday)**

1. **Controlador e canal.** Controlador: Olivio Pereira Ferreira, CNPJ 39.936.344/0001-42, Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB, domínio `https://moy.ia.br`. Canal de privacidade: `{{canal_privacidade}}` (confirmar ativação). `[DEFINIR: indicação de encarregado/DPO, se aplicável.]`
2. **Dados pessoais tratados.** A depender das funcionalidades utilizadas: (a) cadastrais: nome completo, e-mail, CPF e identificador HMAC do CPF, senha armazenada com hash, papel de acesso, data de criação/conta; (b) educacionais: concursos/editais, disciplinas, cronogramas, respostas a questões, simulados, redações, flashcards, mapas mentais, progresso e histórico de estudos; (c) interações com IA: comandos, perguntas, arquivos/documentos enviados, respostas geradas, preferências e contexto necessário; (d) financeiros e contratuais: plano, valor, status de pagamento, identificação da transação, histórico de cobranças, contrato, aceite, hash e documentos fiscais; (e) técnicos e de navegação: IP, data/hora, navegador, dispositivo, logs de autenticação e segurança, cookies; (f) consentimentos, preferências de comunicação, solicitações de titular e registros de atendimento.
3. **Finalidades e bases legais.** Os dados são tratados para criar/administrar contas, autenticar, disponibilizar funcionalidades contratadas, personalizar a experiência educacional, gerar conteúdos, processar contratos e pagamentos, atender suporte, prevenir fraudes, manter segurança, cumprir obrigações legais/fiscais e exercer direitos. As bases legais, conforme cada operação, são execução de contrato, cumprimento de obrigação legal/regulatória, legítimo interesse, consentimento e exercício regular de direitos (LGPD).
4. **Inteligência artificial e provedores.** A MOY pode processar dados necessários às funcionalidades de IA em infraestrutura local dedicada (runtime Ollama com modelos Qwen e embeddings BGE-M3) e por provedores especializados contratados, incluindo Google (Gemini) e Groq via gateway LiteLLM; integrações adicionais, como as de NVIDIA Nemotron em caráter experimental/staging, somente serão utilizadas conforme configuração e contratação vigentes. A lista efetiva de provedores ativos em produção, os dados enviados, a retenção, eventual treinamento e as garantias de transferência internacional devem ser confirmados antes da publicação. A MOY limitará o compartilhamento ao necessário à funcionalidade solicitada, adotará controles de segurança e não usará dados identificáveis para treinamento sem base legal e informação adequadas. O usuário não deve inserir senhas, dados bancários, dados sensíveis ou informações sigilosas de terceiros.
5. **Compartilhamento.** Os dados podem ser compartilhados estritamente quando necessário com provedores de IA, processamento de pagamentos (AbacatePay), hospedagem/infraestrutura e segurança (incluindo Cloudflare, conforme infraestrutura), e-mail transacional (Brevo SMTP 587) e prestadores contábeis/fiscais, além de autoridades quando houver obrigação legal ou determinação judicial. A MOY não comercializa dados pessoais.
6. **Transferência internacional.** Em razão de serviços tecnológicos internacionais, dados poderão ser processados fora do Brasil, observados os mecanismos legais da LGPD e da ANPD. `[DEFINIR: relação de transferências internacionais e salvaguardas contratuais por provedor.]`
7. **Cookies e tecnologias semelhantes.** Cookies essenciais são usados para autenticação, sessão, segurança e preferências básicas. Cookies não essenciais, de análise, personalização ou marketing dependem da base legal aplicável e do consentimento quando exigido, podendo ser gerenciados em `/preferencias-de-cookies`. O carregamento de Google Tag Manager/Google Ads depende das variáveis de ambiente e só ocorrerá conforme a configuração vigente e o consentimento aplicável; `[DEFINIR: confirmar se tracking estará ativo no lançamento comercial e atualizar esta seção/banner.]`
8. **Armazenamento e retenção.** Os dados são armazenados pelo período necessário às finalidades, ao cumprimento de obrigações legais/fiscais, aos prazos prescricionais, à prevenção de fraudes e ao exercício regular de direitos, observado o Marco Civil da Internet. Após o encerramento das finalidades, serão eliminados ou anonimizados, ressalvadas hipóteses legais de conservação; backups poderão permanecer por período limitado com acesso restrito. `[DEFINIR: prazos concretos por categoria, rotina de expurgo e retenção de backups.]`
9. **Segurança.** A MOY adota medidas técnicas e administrativas adequadas, incluindo controle de acesso, segregação de ambientes, proteção de credenciais, rotinas de backup, monitoramento e resposta a incidentes. Em incidentes relevantes, adotará as providências e comunicações exigidas pela LGPD/ANPD.
10. **Direitos dos titulares.** Nos termos da LGPD (art. 18), o titular pode solicitar confirmação de tratamento, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, informação sobre compartilhamento, revogação de consentimento, oposição e revisão de decisões automatizadas (art. 20), além de peticionar à ANPD. Solicitações podem ser feitas pelo canal `{{canal_privacidade}}` ou pelos mecanismos da Central de Privacidade; o backend registra protocolos com prazos internos de referência (15 dias para acesso/portabilidade/exclusão/revisão; 5 dias para correção/revogação; 7 dias para cancelamento/arrependimento). A confirmação de identidade poderá ser solicitada de forma proporcional.
11. **Exclusão da conta.** O usuário pode solicitar o encerramento da conta, com desativação do acesso, cancelamento/encerramento de assinaturas ativas, revogação de consentimentos opcionais, registro de protocolo e anonimização dos dados cadastrais diretos, preservados os registros necessários ao cumprimento de obrigações legais/fiscais e ao exercício de direitos. `[DEFINIR com jurídico/técnico: escopo de eliminação/anonimização dos demais registros vinculados e consequências detalhadas ao histórico de estudos.]`
12. **Crianças e adolescentes.** O tratamento de dados de crianças e adolescentes, quando permitido, observará o melhor interesse, as autorizações cabíveis e a LGPD; não serão solicitados dados além do necessário à finalidade legítima.
13. **Atualizações e documentos históricos.** Esta Política poderá ser atualizada com nova versão e data de vigência; alterações relevantes serão comunicadas e novo consentimento será solicitado quando necessário. Documentos históricos, incluindo a versão `1.0-MOY (Institucional)` e a Política Olívio AI `1.0`, permanecem preservados para auditoria.
14. **Contato.** Para exercer direitos, esclarecer dúvidas ou comunicar incidentes: `{{canal_privacidade}}` (confirmar) e suporte técnico na plataforma.

### 6.5 Proposta de Política de Cancelamento e Reembolso (documento novo) — RASCUNHO

> **RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica.** Não existe documento vigente equivalente; esta minuta apenas consolida regras já implementadas/documentadas e marca decisões abertas.

**POLÍTICA DE CANCELAMENTO E REEMBOLSO — MOY**

1. **Escopo.** Aplica-se aos planos Trimestral, Semestral e Anual da MOY, contratados por pagamento único e período determinado (90, 180 e 365 dias), sem renovação automática. O pagamento confirmado é processado via PIX/AbacatePay; a modalidade cartão somente se aplica quando habilitada e informada no checkout. `[DEFINIR: texto caso o cartão seja habilitado futuramente.]`
2. **Cancelamento.** Como não há renovação automática, o cancelamento não impede cobrança futura inexistente. O usuário pode solicitar o cancelamento na área de assinatura ou pelo canal `{{canal_suporte}}`, recebendo protocolo. A solicitação é registrada e tratada pelos canais oficiais; `[DEFINIR: manutenção do acesso até o fim do período pago ou outra regra; ajustar o fluxo do botão/endpoint antes de publicar.]`
3. **Direito de arrependimento (art. 49 do CDC).** Em contratação realizada pela internet, o consumidor pode desistir no prazo de 7 dias corridos, contados na forma do art. 49 do CDC e do contrato aplicável, com restituição integral dos valores pagos, sem multas ou penalidades, independentemente da utilização prévia das funcionalidades digitais. A solicitação pode ser feita pelo canal oficial/área de assinatura e recebe protocolo; o backend registra a solicitação sem negá-la automaticamente pelo uso. `[DEFINIR com o jurídico: redação final do marco inicial — contratação, disponibilização ou recebimento do serviço — e alinhar o cálculo técnico.]`
4. **Reembolso.** O reembolso integral do arrependimento será processado pelo mesmo meio de pagamento utilizado ou via PIX indicado pelo titular, observados os procedimentos do gateway. O estorno é operado manualmente pela equipe responsável, com registro de protocolo e comprovante; `[DEFINIR: prazo operacional de solicitação/análise/estorno e responsável.]` Após o prazo de 7 dias, eventuais pedidos observarão a proporcionalidade e a legislação consumerista aplicável, sem restrição de direitos em caso de falha na prestação do serviço. `[DEFINIR: critérios objetivos de análise pós-7 dias.]`
5. **Estorno, chargeback e falha de pagamento.** Eventos de estorno/chargeback comunicados pelo gateway são tratados de forma idempotente, com atualização de status e suspensão do acesso quando aplicável. O acesso depende da confirmação efetiva do pagamento. `[DEFINIR: fluxo de contestação e comunicação ao usuário.]`
6. **Registro e histórico.** Solicitações, protocolos, respostas e eventos ficam registrados para auditoria e cumprimento legal, preservados conforme a Política de Privacidade e as obrigações legais. Canais oficiais: `{{canal_suporte}}` (confirmar) e área autenticada da plataforma.

### 6.6 Pontos que dependem de decisão do proprietário e/ou revisão jurídica antes de publicar

1. Confirmar o **canal oficial** de suporte e privacidade (`suporte@moy.ia.br` vs. `suporte@olivio.com.br`) e se o WhatsApp `+54 9 11 6888-8202` permanece; testar recebimento e atualizar código/configuração, contrato, páginas e respostas do backend.
2. Definir **versão e estratégia de publicação** dos documentos: nova versão contratual (sem tocar `1.0-MOY`), versão `1.x-MOY` ou `2.0-MOY` dos Termos/Privacidade, `requires_reacceptance` e rotas canônicas; decidir o destino das rotas legadas `/termos-de-uso` e `/politica-de-privacidade`.
3. Aprovar **texto jurídico** do contrato revisado (cláusulas 6–10, 13, 20, 22–24, 27–28 e nova cláusula de trial/pausa), em especial o marco inicial do prazo de arrependimento e a regra pós-7 dias.
4. Decidir **cartão de crédito**: manter apenas PIX no lançamento ou habilitar cartão após validação de conta/chaves/tarifas/parcelamento; se habilitar, atualizar documentos e checkout.
5. Definir **regras operacionais de cancelamento e reembolso**: efeito no acesso já pago, prazo/responsável pelo estorno manual, comprovante e fluxo de chargeback; corrigir o botão/endpoint de cancelamento ou ajustar o texto ao procedimento disponível.
6. Confirmar **provedores de IA ativos em produção**, dados enviados, retenção/treinamento, transferência internacional e se integrações NVIDIA/LiteLLM estarão ativas; completar a Política de Privacidade e o contrato.
7. Definir **retenção, backups, encarregado/DPO (se aplicável) e escopo de eliminação/anonimização** na exclusão de conta; alinhar o texto ao que o backend efetivamente executa.
8. Confirmar **variáveis de ambiente** (`BRAND_NAME=MOY`, `BRAND_LEGAL_NAME`, `BRAND_CNPJ`, `SUPPORT_EMAIL`, `FRONTEND_BASE_URL`, `NEXT_PUBLIC_MOY_INSTITUTIONAL`, `NEXT_PUBLIC_ENABLE_TRACKING`) e revisar textos de marca “Moy IA” no modal/PDF.
9. Aprovar **comunicação comercial** alinhada aos limites reais (trial, uso justo 60/150, pausa anual, 1× CPF no desconto PIX) e remover afirmações de indisponibilidade das páginas comerciais.

---

## Apêndice A — Textos integrais dos documentos legados Olívio AI `1.0` (frontend)

**Fonte:** `frontend/src/lib/legal-documents.ts`. Servidos em `/termos-de-uso` e `/politica-de-privacidade`; preservados aqui para comparação integral.

### A.1 Termos de Uso — Olívio AI `1.0`

**Título:** TERMOS DE USO — OLÍVIO AI  
**Versão:** 1.0  
**Publicação:** 5 de dezembro de 2026  
**Última atualização:** 5 de dezembro de 2026

Seja bem-vindo ao Olívio AI!

Estes Termos de Uso estabelecem as condições de acesso e utilização da plataforma Olívio AI, disponível em https://olivio.com.br.

Ao criar uma conta e utilizar nossos serviços, você declara estar ciente destes Termos de Uso e da nossa Política de Privacidade.

#### 1. Sobre o Olívio AI

O Olívio AI é uma plataforma digital de tecnologia educacional que utiliza inteligência artificial para auxiliar estudantes e candidatos na preparação para concursos públicos, processos seletivos e outras avaliações.

A plataforma disponibiliza ferramentas de aprendizagem, organização dos estudos, análise de editais, geração de questões, simulados, flashcards, acompanhamento de desempenho e outros recursos educacionais, conforme as funcionalidades disponíveis e o plano contratado.

O Olívio AI é uma iniciativa independente, sem vínculo institucional com bancas examinadoras, órgãos públicos ou entidades organizadoras de concursos, salvo quando expressamente informado.

#### 2. Cadastro e conta de usuário

Para utilizar determinadas funcionalidades, o usuário deverá criar uma conta e fornecer informações verdadeiras, completas e atualizadas.

O usuário é responsável por:

- Manter suas credenciais de acesso em segurança;
- Não compartilhar indevidamente sua conta com terceiros;
- Atualizar suas informações cadastrais;
- Comunicar imediatamente qualquer suspeita de acesso não autorizado;
- Utilizar a plataforma de acordo com estes Termos e com a legislação vigente.

As contas são pessoais e intransferíveis, salvo quando expressamente autorizada outra modalidade de utilização.

A contratação de planos pagos é destinada a pessoas maiores de 18 anos ou legalmente capazes. O acesso de menores de idade, quando permitido, deverá observar as autorizações e medidas de proteção exigidas pela legislação aplicável.

#### 3. Utilização da inteligência artificial

O Olívio AI utiliza tecnologias de inteligência artificial para analisar informações, produzir conteúdos educacionais, identificar padrões de provas, elaborar estratégias de estudo e oferecer recomendações personalizadas.

O usuário reconhece que conteúdos gerados por inteligência artificial podem apresentar erros, imprecisões, interpretações inadequadas, informações desatualizadas ou referências incorretas.

Embora sejam empregados esforços para melhorar continuamente a qualidade e a confiabilidade das informações, não é possível garantir a exatidão absoluta de todos os conteúdos gerados.

Recomenda-se que informações relevantes sejam verificadas em fontes oficiais, especialmente:

- Editais e suas retificações;
- Legislações e normas;
- Gabaritos oficiais;
- Datas de inscrição e realização de provas;
- Resultados de concursos;
- Requisitos de participação;
- Critérios de classificação e aprovação.

Em caso de divergência, prevalecem os documentos e comunicados oficiais publicados pelos órgãos responsáveis.

As análises de tendências, padrões de bancas e probabilidades de incidência de conteúdos possuem caráter estimativo e educacional, não representando garantia de que determinado assunto ou questão será cobrado em uma prova futura.

#### 4. Finalidade educacional e ausência de garantia de aprovação

O Olívio AI constitui uma ferramenta de apoio à aprendizagem e à preparação para concursos.

A utilização da plataforma não garante:

- Aprovação em concursos públicos;
- Classificação em determinada posição;
- Nomeação ou posse em cargo público;
- Obtenção de notas específicas;
- Acerto integral de questões;
- Correspondência exata entre simulados e provas oficiais.

O desempenho do candidato depende de diversos fatores, incluindo dedicação, preparação individual, conhecimentos prévios, condições pessoais e critérios estabelecidos pelas organizadoras dos certames.

Essa disposição não exclui a responsabilidade do Olívio AI pela adequada prestação dos serviços contratados.

#### 5. Planos, assinaturas e pagamentos

O Olívio AI poderá oferecer funcionalidades gratuitas e planos pagos, com diferentes períodos de vigência, benefícios, recursos e limites de utilização.

As condições comerciais, preços, formas de pagamento, periodicidade das cobranças e funcionalidades integrantes de cada plano serão apresentadas antes da conclusão da contratação.

Nos planos com renovação automática, o usuário será informado previamente sobre a recorrência das cobranças e poderá solicitar seu cancelamento pelos canais disponibilizados.

O processamento dos pagamentos poderá ser realizado por empresas especializadas, responsáveis pela operacionalização das respectivas transações financeiras.

Alterações de preços serão comunicadas previamente e não afetarão retroativamente os períodos já contratados e pagos.

Promoções e descontos poderão possuir condições e períodos específicos, devidamente informados no momento da oferta.

#### 6. Cancelamento e direito de arrependimento

O usuário poderá solicitar o cancelamento da assinatura por meio das funcionalidades disponíveis em sua conta ou pelos canais oficiais de atendimento.

O cancelamento de uma assinatura recorrente impedirá novas renovações, observadas as condições do plano contratado e a legislação aplicável.

Em contratações realizadas pela internet, o consumidor poderá exercer o direito de arrependimento no prazo legal de sete dias, contado da contratação ou do recebimento do serviço, conforme aplicável, nos termos do artigo 49 do Código de Defesa do Consumidor.

Nessa hipótese, os valores pagos serão integralmente restituídos, sem imposição de multas ou penalidades.

Após o prazo legal de arrependimento, eventuais restituições observarão as condições contratuais previamente informadas e os direitos assegurados pela legislação de defesa do consumidor.

Nenhuma disposição destes Termos restringe os direitos legalmente assegurados ao consumidor em casos de falha na prestação dos serviços.

#### 7. Utilização adequada da plataforma

É proibido utilizar o Olívio AI para:

- Praticar atividades ilícitas, fraudulentas ou abusivas;
- Compartilhar ou comercializar credenciais de acesso;
- Tentar acessar contas, bancos de dados ou áreas restritas sem autorização;
- Explorar vulnerabilidades ou comprometer a segurança da plataforma;
- Realizar extração automatizada não autorizada de conteúdos e informações;
- Reproduzir ou comercializar indevidamente conteúdos protegidos;
- Inserir arquivos maliciosos, códigos ou programas destinados a causar danos;
- Burlar mecanismos de pagamento ou limites de utilização;
- Violar direitos de propriedade intelectual;
- Utilizar a inteligência artificial para produzir conteúdos ilegais, discriminatórios ou prejudiciais a terceiros;
- Utilizar a plataforma para obter vantagens ilícitas durante provas ou avaliações.

O descumprimento destas condições poderá resultar em medidas proporcionais, incluindo advertência, suspensão ou encerramento da conta, respeitados os direitos do usuário e a legislação aplicável.

#### 8. Propriedade intelectual

A marca Olívio AI, sua identidade visual, interfaces, códigos-fonte, metodologias, funcionalidades, sistemas e conteúdos autorais encontram-se protegidos pela legislação aplicável à propriedade intelectual.

A contratação de uma assinatura concede ao usuário uma licença pessoal, limitada, não exclusiva e intransferível de utilização dos serviços disponibilizados.

Essa licença não implica transferência de titularidade sobre a tecnologia, a marca ou os demais elementos protegidos da plataforma.

Documentos oficiais, questões de concursos, legislações e outros materiais de terceiros permanecem sujeitos aos direitos de seus respectivos titulares e às condições legais de utilização.

O usuário poderá utilizar os materiais disponibilizados para seus estudos pessoais, observadas eventuais restrições específicas e os direitos de terceiros.

Os conteúdos inseridos pelo usuário permanecem sob sua titularidade ou de seus respectivos proprietários. Sua disponibilização à plataforma autoriza o tratamento necessário à execução das funcionalidades solicitadas, sem transferência automática de propriedade.

#### 9. Disponibilidade e manutenção

O Olívio AI buscará manter seus serviços disponíveis de forma contínua e segura.

Entretanto, poderão ocorrer interrupções temporárias decorrentes de:

- Manutenções preventivas ou corretivas;
- Atualizações tecnológicas;
- Instabilidades em serviços de terceiros;
- Falhas de conectividade;
- Incidentes de segurança;
- Eventos externos que afetem a infraestrutura.

Sempre que possível, manutenções programadas que provoquem indisponibilidade relevante serão comunicadas previamente.

Eventuais falhas serão tratadas de acordo com sua natureza, respeitando as obrigações contratuais e os direitos dos consumidores.

#### 10. Serviços e conteúdos de terceiros

A plataforma poderá utilizar serviços de terceiros para processamento de inteligência artificial, pagamentos, autenticação, comunicação, infraestrutura tecnológica e acesso a fontes externas de informação.

Links externos poderão estar sujeitos a condições de uso e políticas de privacidade próprias.

A utilização desses serviços não afasta as responsabilidades legalmente atribuídas ao Olívio AI perante seus usuários.

#### 11. Privacidade e proteção de dados

O tratamento de dados pessoais será realizado conforme a Política de Privacidade do Olívio AI e a Lei Geral de Proteção de Dados Pessoais — Lei nº 13.709/2018.

O usuário não deverá inserir informações pessoais sensíveis, documentos confidenciais ou dados de terceiros sem autorização e necessidade legítima.

#### 12. Suspensão e encerramento da conta

O usuário poderá solicitar o encerramento de sua conta pelos canais oficiais de atendimento.

O Olívio AI poderá suspender ou restringir contas em situações relacionadas a:

- Fraudes;
- Violações destes Termos;
- Ameaças à segurança;
- Determinação judicial ou administrativa;
- Inadimplência, observadas as condições contratuais;
- Utilização comprovadamente abusiva dos serviços.

Sempre que possível e adequado, serão informados os motivos da medida adotada e disponibilizados meios de contestação.

#### 13. Alterações nos Termos de Uso

Estes Termos poderão ser atualizados para refletir mudanças na legislação, nas funcionalidades, nos serviços ou nas condições operacionais da plataforma.

Alterações relevantes serão comunicadas por meios adequados, especialmente quando afetarem direitos e obrigações do usuário.

As atualizações não poderão restringir retroativamente direitos adquiridos nem modificar unilateralmente as condições de períodos já contratados em prejuízo do consumidor.

#### 14. Legislação aplicável

Estes Termos são regidos pela legislação brasileira, especialmente pelo Código de Defesa do Consumidor, pelo Marco Civil da Internet, pela Lei Geral de Proteção de Dados Pessoais e pelas demais normas aplicáveis.

Eventuais controvérsias poderão ser solucionadas pelos canais de atendimento, pelos órgãos de proteção ao consumidor ou pelo Poder Judiciário, respeitado o direito do consumidor de utilizar o foro legalmente competente.

#### 15. Atendimento e contato

Para esclarecimentos, solicitações, reclamações, cancelamentos ou informações relacionadas a estes Termos de Uso, entre em contato:

Olívio AI

Site: https://olivio.com.br

E-mail: suporte@olivio.com.br

Identificação do fornecedor:

Razão social: Olivio Pereira Ferreira

CNPJ: 39.936.344/0001-42

Endereço empresarial: Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa - PB

*Olívio AI — Tecnologia e inteligência artificial a serviço da sua preparação.*


### A.2 Política de Privacidade — Olívio AI `1.0`

**Título:** POLÍTICA DE PRIVACIDADE — OLÍVIO AI  
**Versão:** 1.0  
**Publicação:** 5 de dezembro de 2026  
**Última atualização:** 5 de dezembro de 2026

O Olívio AI valoriza a privacidade, a segurança e a transparência no tratamento dos dados pessoais de seus usuários.

Esta Política de Privacidade apresenta como os dados pessoais poderão ser coletados, utilizados, armazenados, compartilhados e protegidos durante a utilização da plataforma disponível em https://olivio.com.br.

Nosso compromisso é tratar os dados pessoais de forma responsável, em conformidade com a Lei Geral de Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018), com o Marco Civil da Internet (Lei nº 12.965/2014) e com as demais normas aplicáveis.

#### 1. Controlador dos dados pessoais

O responsável pelas decisões relacionadas ao tratamento dos dados pessoais no âmbito da plataforma Olívio AI é:

Nome comercial: Olívio AI.

Razão social: Olivio Pereira Ferreira

CNPJ: 39.936.344/0001-42

Endereço empresarial: Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa PB

Site: https://olivio.com.br.

Canal de privacidade: suporte@olivio.com.br

#### 2. Dados pessoais coletados

A coleta de dados pessoais poderá variar conforme as funcionalidades utilizadas pelo usuário e os serviços contratados.

##### 2.1. Dados cadastrais

Poderemos coletar:

- Nome completo;
- Endereço de e-mail;
- Número de telefone, quando informado;
- Informações de autenticação;
- Fotografia de perfil, quando disponibilizada;
- CPF, quando necessário para fins fiscais, contratuais ou financeiros;
- Informações relacionadas ao plano contratado.

##### 2.2. Dados educacionais e de aprendizagem

Para oferecer experiências de estudo personalizadas, poderemos tratar:

- Concursos de interesse;
- Disciplinas e conteúdos estudados;
- Preferências de aprendizagem;
- Objetivos educacionais;
- Disponibilidade de horários;
- Histórico de estudos;
- Respostas a questões;
- Resultados de simulados;
- Desempenho por disciplina;
- Histórico de revisões;
- Interações com flashcards;
- Planos e metas de estudo;
- Indicadores de evolução educacional.

Essas informações permitem adaptar os recursos da plataforma às necessidades e aos objetivos de cada usuário.

##### 2.3. Dados de interação com inteligência artificial

Durante a utilização das ferramentas de inteligência artificial, poderão ser tratados:

- Perguntas e comandos enviados;
- Conversas com assistentes virtuais;
- Arquivos e documentos fornecidos pelo usuário;
- Solicitações de análise;
- Respostas geradas;
- Preferências de configuração;
- Informações necessárias à contextualização das interações.

Recomendamos que os usuários não incluam informações confidenciais, dados pessoais sensíveis ou informações de terceiros sem necessidade ou autorização adequada.

##### 2.4. Dados técnicos e de navegação

Poderemos coletar informações técnicas necessárias ao funcionamento, à segurança e à melhoria da plataforma, tais como:

- Endereço IP;
- Tipo de navegador;
- Sistema operacional;
- Informações sobre o dispositivo utilizado;
- Data e horário de acesso;
- Registros de autenticação;
- Páginas e funcionalidades acessadas;
- Informações sobre erros e falhas;
- Identificadores de sessão;
- Cookies e tecnologias semelhantes.

##### 2.5. Dados financeiros e de pagamento

Na contratação de serviços pagos, poderão ser tratados dados relacionados:

- Ao plano contratado;
- Ao valor da contratação;
- À situação do pagamento;
- À identificação da transação;
- Ao histórico de cobranças;
- À renovação ou ao cancelamento da assinatura;
- À emissão de documentos fiscais.

Os pagamentos poderão ser processados por prestadores especializados, sujeitos às suas próprias políticas de segurança e privacidade.

O Olívio AI não deverá solicitar senhas bancárias, códigos de segurança ou outras credenciais financeiras por canais informais de atendimento.

#### 3. Finalidades do tratamento dos dados

Os dados pessoais poderão ser utilizados para:

- Criar e administrar contas de usuários;
- Realizar autenticação e controle de acesso;
- Disponibilizar funcionalidades contratadas;
- Personalizar a experiência educacional;
- Elaborar planos de estudo;
- Recomendar conteúdos e atividades;
- Acompanhar o progresso de aprendizagem;
- Gerar questões, simulados e materiais educacionais;
- Processar assinaturas e pagamentos;
- Emitir documentos fiscais;
- Realizar atendimento e suporte técnico;
- Enviar comunicações operacionais;
- Informar sobre concursos, editais e atualizações;
- Melhorar o desempenho e a experiência de utilização da plataforma;
- Identificar e corrigir falhas;
- Prevenir fraudes e acessos indevidos;
- Proteger a infraestrutura tecnológica;
- Cumprir obrigações legais e regulatórias;
- Exercer regularmente direitos em processos administrativos, judiciais ou arbitrais.

Os dados serão tratados de acordo com as finalidades informadas e limitados ao que for necessário para sua realização.

#### 4. Bases legais para o tratamento

O tratamento dos dados pessoais será fundamentado nas hipóteses previstas na LGPD, conforme a natureza e a finalidade de cada operação.

As principais bases legais utilizadas poderão incluir:

##### Execução de contrato

Para disponibilizar serviços contratados, administrar contas, oferecer funcionalidades educacionais e processar assinaturas.

##### Cumprimento de obrigação legal ou regulatória

Para atender exigências fiscais, contábeis, administrativas e de conservação obrigatória de informações.

##### Legítimo interesse

Para atividades como segurança da plataforma, prevenção de fraudes, melhoria dos serviços e outras finalidades legítimas, desde que respeitados os direitos e as expectativas dos titulares.

##### Consentimento

Quando necessário, para determinadas comunicações promocionais, cookies não essenciais ou outras atividades específicas que dependam de autorização do titular.

##### Exercício regular de direitos

Para a defesa de direitos e interesses legítimos em procedimentos judiciais, administrativos ou arbitrais.

A aceitação desta Política de Privacidade não substitui a obtenção de consentimento específico quando este for exigido pela legislação.

#### 5. Utilização de inteligência artificial

O Olívio AI utiliza tecnologias de inteligência artificial próprias ou disponibilizadas por fornecedores especializados, incluindo serviços de processamento de linguagem natural, como a API Gemini, fornecida pelo Google.

Determinadas informações inseridas pelo usuário poderão ser encaminhadas a esses serviços com a finalidade de gerar respostas, analisar documentos, elaborar materiais educacionais e personalizar recomendações.

O tratamento deverá observar a necessidade, a finalidade, a segurança das informações e as condições contratuais aplicáveis aos fornecedores tecnológicos.

O Olívio AI buscará minimizar o compartilhamento de informações pessoais desnecessárias durante o processamento por inteligência artificial.

A eventual utilização de informações identificáveis para treinamento ou aprimoramento de modelos de inteligência artificial deverá observar as bases legais aplicáveis, as configurações efetivamente contratadas e as informações disponibilizadas aos titulares.

Informações anonimizadas poderão ser utilizadas para análises estatísticas, avaliação de desempenho e aprimoramento dos serviços, desde que não permitam identificar individualmente os usuários pelos meios razoavelmente disponíveis.

#### 6. Personalização e decisões automatizadas

A plataforma poderá utilizar mecanismos automatizados para analisar informações educacionais e recomendar:

- Conteúdos prioritários;
- Cronogramas de estudo;
- Atividades de revisão;
- Questões personalizadas;
- Simulados;
- Estratégias de aprendizagem;
- Áreas de conhecimento que necessitam de maior atenção.

Esses mecanismos possuem finalidade educacional e não representam decisões oficiais de aprovação, classificação ou seleção em concursos públicos.

Quando houver decisões tomadas exclusivamente com base em tratamento automatizado de dados pessoais que afetem os interesses do titular, este poderá solicitar sua revisão e informações sobre os critérios utilizados, nos termos do artigo 20 da LGPD.

#### 7. Compartilhamento de dados pessoais

O Olívio AI não comercializa dados pessoais de seus usuários.

Poderá ocorrer compartilhamento de informações estritamente necessárias com prestadores de serviços e parceiros tecnológicos, incluindo:

- Provedores de inteligência artificial;
- Serviços de processamento de pagamentos;
- Serviços de autenticação;
- Provedores de hospedagem e infraestrutura;
- Serviços de comunicação por e-mail;
- Ferramentas de atendimento ao usuário;
- Serviços de monitoramento e segurança;
- Prestadores de serviços contábeis e fiscais.

O compartilhamento deverá observar a finalidade correspondente, a base legal aplicável e medidas adequadas de segurança e confidencialidade.

Informações também poderão ser fornecidas a autoridades públicas quando houver obrigação legal, determinação judicial ou outra hipótese prevista na legislação.

#### 8. Transferência internacional de dados

Em razão da utilização de serviços tecnológicos fornecidos por empresas internacionais, determinados dados pessoais poderão ser processados ou armazenados fora do território brasileiro.

Quando houver transferência internacional de dados, serão observados os mecanismos autorizados pela LGPD e pela regulamentação da Agência Nacional de Proteção de Dados — ANPD.

O Olívio AI buscará utilizar fornecedores que ofereçam garantias adequadas de segurança, proteção e tratamento responsável das informações.

#### 9. Cookies e tecnologias semelhantes

A plataforma poderá utilizar cookies e tecnologias semelhantes para garantir seu funcionamento e melhorar a experiência de navegação.

##### Cookies essenciais

São utilizados para funcionalidades indispensáveis, como:

- Autenticação;
- Manutenção de sessões;
- Segurança;
- Preferências básicas;
- Disponibilidade dos serviços.

##### Cookies de desempenho e análise

Quando utilizados, permitem identificar padrões de navegação, avaliar o desempenho da plataforma e melhorar suas funcionalidades.

##### Cookies de personalização

Permitem armazenar preferências e adaptar a experiência de utilização.

##### Cookies de marketing

Quando utilizados, poderão auxiliar na análise de campanhas publicitárias e na apresentação de comunicações relacionadas aos interesses dos usuários.

Os cookies não essenciais dependerão da base legal apropriada e, quando exigido, de consentimento prévio.

O usuário poderá gerenciar suas preferências pelos mecanismos disponibilizados pela plataforma e pelas configurações do navegador.

#### 10. Comunicações e marketing

O Olívio AI poderá enviar comunicações relacionadas:

- À criação e segurança da conta;
- À recuperação de acesso;
- À confirmação de pagamentos;
- À situação das assinaturas;
- À atualização dos serviços;
- À publicação de novos concursos;
- À divulgação de editais;
- A lembretes de estudo;
- Às novidades da plataforma;
- A ofertas e campanhas promocionais.

As comunicações promocionais observarão a base legal aplicável e oferecerão mecanismos para descadastramento.

O usuário poderá cancelar o recebimento de mensagens promocionais sem prejuízo da utilização dos serviços contratados.

Comunicações essenciais relacionadas à segurança, aos pagamentos e à execução dos serviços poderão continuar sendo enviadas enquanto necessárias.

#### 11. Armazenamento e retenção dos dados

Os dados pessoais serão armazenados pelo período necessário ao cumprimento das finalidades que justificaram sua coleta.

A definição do prazo de retenção considerará:

- A duração da relação contratual;
- A necessidade de execução dos serviços;
- As obrigações legais e regulatórias;
- Os prazos prescricionais aplicáveis;
- A prevenção de fraudes;
- O exercício regular de direitos.

Quando aplicável, os registros de acesso à aplicação serão mantidos pelo período exigido pelo Marco Civil da Internet.

Após o encerramento das finalidades de tratamento, os dados serão eliminados ou anonimizados, ressalvadas as hipóteses legais que autorizem sua conservação.

Backups poderão permanecer armazenados temporariamente, conforme as políticas de retenção e segurança aplicáveis, com acesso restrito.

#### 12. Segurança das informações

O Olívio AI compromete-se a adotar medidas técnicas e administrativas adequadas à proteção dos dados pessoais contra acessos não autorizados, destruição, perda, alteração, comunicação ou tratamento inadequado.

Entre as medidas de proteção adotadas ou previstas, conforme a infraestrutura e os riscos identificados, poderão estar:

- Comunicação por protocolos seguros;
- Controle de acesso;
- Proteção de credenciais;
- Segregação de ambientes tecnológicos;
- Monitoramento de atividades suspeitas;
- Atualizações de segurança;
- Rotinas de backup;
- Restrição de privilégios administrativos;
- Mecanismos de prevenção de fraudes;
- Procedimentos de resposta a incidentes.

Nenhum ambiente tecnológico é absolutamente imune a riscos. Por isso, o Olívio AI buscará aperfeiçoar continuamente suas práticas de segurança.

Quando ocorrer incidente de segurança que possa acarretar risco ou dano relevante aos titulares, serão adotadas as providências e comunicações exigidas pela legislação e pela regulamentação aplicável.

#### 13. Direitos dos titulares

Nos termos da LGPD, o usuário poderá exercer, observadas as condições legais, os seguintes direitos:

- Confirmar a existência de tratamento de seus dados;
- Solicitar acesso aos dados pessoais;
- Corrigir informações incompletas, inexatas ou desatualizadas;
- Solicitar anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados irregularmente;
- Solicitar a portabilidade dos dados, conforme regulamentação aplicável;
- Solicitar a eliminação de dados tratados com fundamento no consentimento, ressalvadas as hipóteses legais de conservação;
- Obter informações sobre o compartilhamento de dados;
- Obter informações sobre a possibilidade de não fornecer consentimento e suas consequências;
- Revogar consentimentos concedidos;
- Opor-se a tratamentos realizados em desconformidade com a legislação;
- Solicitar a revisão de decisões exclusivamente automatizadas que afetem seus interesses;
- Apresentar petição perante a ANPD e os órgãos competentes de defesa do consumidor.

As solicitações poderão ser encaminhadas para suporte@olivio.com.br

Para proteger a privacidade e evitar fraudes, poderá ser solicitada a confirmação da identidade do requerente de forma proporcional à natureza da solicitação.

Os pedidos serão atendidos dentro dos prazos estabelecidos pela legislação aplicável.

#### 14. Exclusão da conta

O usuário poderá solicitar a exclusão de sua conta e dos dados pessoais associados.

A exclusão será realizada observando:

- As obrigações legais de conservação;
- A necessidade de manutenção de registros fiscais e financeiros;
- A prevenção de fraudes;
- O exercício regular de direitos;
- Os períodos necessários à eliminação segura de cópias de segurança.

A exclusão poderá ocasionar a perda de acesso ao histórico de estudos, às preferências, às atividades realizadas e aos materiais armazenados na conta.

O usuário será informado sobre as consequências relevantes da solicitação, quando aplicável.

#### 15. Privacidade de crianças e adolescentes

O Olívio AI é destinado prioritariamente a estudantes e candidatos à preparação para concursos e processos seletivos.

Caso a plataforma permita o acesso de crianças ou adolescentes, o tratamento de seus dados pessoais deverá observar o melhor interesse desses titulares, as autorizações cabíveis e as medidas de proteção previstas na LGPD e na legislação específica aplicável.

Não serão solicitadas informações de menores de idade além daquelas necessárias à finalidade legítima do serviço.

A identificação de tratamento inadequado de dados de crianças ou adolescentes será objeto de avaliação e das medidas corretivas pertinentes.

#### 16. Links e serviços externos

O Olívio AI poderá disponibilizar links para sites de bancas examinadoras, órgãos governamentais, instituições de ensino e outros serviços externos.

Esses ambientes poderão possuir práticas próprias de coleta e tratamento de dados.

Recomendamos a leitura das respectivas políticas de privacidade antes do fornecimento de informações pessoais em ambientes externos.

#### 17. Atualizações desta Política

Esta Política de Privacidade poderá ser atualizada para refletir alterações legislativas, mudanças tecnológicas, novas funcionalidades ou modificações nas operações de tratamento de dados pessoais.

A versão vigente será disponibilizada no site oficial, acompanhada da data de atualização.

Quando houver alterações relevantes, os usuários serão comunicados por meios adequados.

Sempre que necessário, será solicitado novo consentimento para operações que dependam dessa base legal.

#### 18. Canal de atendimento e privacidade

Para exercer seus direitos, esclarecer dúvidas, comunicar incidentes ou solicitar informações sobre o tratamento de dados pessoais, entre em contato:

Olívio AI

Site: https://olivio.com.br

E-mail: suporte@olivio.com.br

Assunto sugerido: Privacidade e Proteção de Dados — LGPD.

*Olívio AI — Inteligência artificial, educação, segurança e respeito à sua privacidade.*

