"""
Fonte única de verdade (backend) para os documentos jurídicos da MOY.

Os documentos comerciais abaixo são RASCUNHOS (`status="draft"`), pendentes de
aprovação do proprietário e revisão jurídica. Eles nunca são retornados como
ativos por `/privacy/documents/active` e não podem ser publicados enquanto
contiverem marcadores abertos (`{{...}}` ou `[DEFINIR`).

Versões históricas preservadas (não alterar):
- Contrato `1.0-MOY` em `contracts_service.STANDARD_CONTRACT_MOY_V1_TEMPLATE`
  (SHA-256 `b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349`).
- Termos/Política institucionais `1.0-MOY (Institucional)` no frontend
  (`frontend/src/lib/legal-documents-moy.ts`).
- Seeds históricos `1.0` "Moy IA" em `privacy_service.py` e documentos legados
  Olívio AI `1.0` no frontend (`frontend/src/lib/legal-documents.ts`).
"""
from __future__ import annotations

import hashlib
from typing import Any, Dict, List


def compute_document_sha256(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


MOY_TERMS_COMMERCIAL_DRAFT_CONTENT = """# TERMOS DE USO — MOY (Mind Over Yesterday)

> RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica. Versão sugerida: [DEFINIR: ex. 1.1-MOY]. Substituir {{canal_suporte}} pelo canal oficial confirmado.

1. **Identificação do responsável e aceite.** A MOY (Mind Over Yesterday) é uma iniciativa digital de tecnologia educacional acessível em https://moy.ia.br, operada por Olivio Pereira Ferreira, CNPJ 39.936.344/0001-42, com endereço em Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB. O cadastro, o uso da plataforma e a contratação de planos implicam aceite expresso destes Termos e ciência da Política de Privacidade. A contratação de planos pagos é destinada a maiores de 18 anos ou legalmente capazes; menores observarão as autorizações e proteções legais aplicáveis. Canal oficial: `{{canal_suporte}}` (confirmar ativação e recebimento antes de publicar).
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
14. **Legislação, foro e atendimento.** Aplica-se a legislação brasileira, em especial CDC, Código Civil, Marco Civil, LGPD e Decreto nº 7.962/2013. O consumidor pode buscar os canais oficiais, órgãos de defesa do consumidor ou o Poder Judiciário, preservado o foro legalmente competente. Atendimento: `{{canal_suporte}}` (confirmar) e suporte técnico na plataforma."""

MOY_PRIVACY_COMMERCIAL_DRAFT_CONTENT = """# POLÍTICA DE PRIVACIDADE — MOY (Mind Over Yesterday)

> RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica. Versão sugerida: [DEFINIR: ex. 1.1-MOY]. Substituir {{canal_privacidade}} pelo canal oficial confirmado e completar os campos [DEFINIR].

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
14. **Contato.** Para exercer direitos, esclarecer dúvidas ou comunicar incidentes: `{{canal_privacidade}}` (confirmar) e suporte técnico na plataforma."""

MOY_CANCELLATION_REFUND_DRAFT_CONTENT = """# POLÍTICA DE CANCELAMENTO E REEMBOLSO — MOY

> RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica. Não existe documento vigente equivalente; esta minuta apenas consolida regras já implementadas/documentadas e marca decisões abertas.

1. **Escopo.** Aplica-se aos planos Trimestral, Semestral e Anual da MOY, contratados por pagamento único e período determinado (90, 180 e 365 dias), sem renovação automática. O pagamento confirmado é processado via PIX/AbacatePay; a modalidade cartão somente se aplica quando habilitada e informada no checkout. `[DEFINIR: texto caso o cartão seja habilitado futuramente.]`
2. **Cancelamento.** Como não há renovação automática, o cancelamento não impede cobrança futura inexistente. O usuário pode solicitar o cancelamento na área de assinatura ou pelo canal `{{canal_suporte}}`, recebendo protocolo. A solicitação é registrada e tratada pelos canais oficiais; `[DEFINIR: manutenção do acesso até o fim do período pago ou outra regra; ajustar o fluxo do botão/endpoint antes de publicar.]`
3. **Direito de arrependimento (art. 49 do CDC).** Em contratação realizada pela internet, o consumidor pode desistir no prazo de 7 dias corridos, contados na forma do art. 49 do CDC e do contrato aplicável, com restituição integral dos valores pagos, sem multas ou penalidades, independentemente da utilização prévia das funcionalidades digitais. A solicitação pode ser feita pelo canal oficial/área de assinatura e recebe protocolo; o backend registra a solicitação sem negá-la automaticamente pelo uso. `[DEFINIR com o jurídico: redação final do marco inicial — contratação, disponibilização ou recebimento do serviço — e alinhar o cálculo técnico.]`
4. **Reembolso.** O reembolso integral do arrependimento será processado pelo mesmo meio de pagamento utilizado ou via PIX indicado pelo titular, observados os procedimentos do gateway. O estorno é operado manualmente pela equipe responsável, com registro de protocolo e comprovante; `[DEFINIR: prazo operacional de solicitação/análise/estorno e responsável.]` Após o prazo de 7 dias, eventuais pedidos observarão a proporcionalidade e a legislação consumerista aplicável, sem restrição de direitos em caso de falha na prestação do serviço. `[DEFINIR: critérios objetivos de análise pós-7 dias.]`
5. **Estorno, chargeback e falha de pagamento.** Eventos de estorno/chargeback comunicados pelo gateway são tratados de forma idempotente, com atualização de status e suspensão do acesso quando aplicável. O acesso depende da confirmação efetiva do pagamento. `[DEFINIR: fluxo de contestação e comunicação ao usuário.]`
6. **Registro e histórico.** Solicitações, protocolos, respostas e eventos ficam registrados para auditoria e cumprimento legal, preservados conforme a Política de Privacidade e as obrigações legais. Canais oficiais: `{{canal_suporte}}` (confirmar) e área autenticada da plataforma."""


DRAFT_LEGAL_DOCUMENTS: List[Dict[str, Any]] = [
    {
        "identifier": "MOY-TERMOS-USO-COMERCIAL",
        "doc_type": "terms_of_use",
        "version": "1.1-MOY-DRAFT",
        "title": "Termos de Uso — MOY (fase comercial) — RASCUNHO",
        "content_markdown": MOY_TERMS_COMMERCIAL_DRAFT_CONTENT,
        "change_summary": "Rascunho comercial D2.1 consolidando regras de trial, planos, uso justo, pausa, cancelamento, IA e canais pendentes.",
        "history": "Proposto na revisão documental D2 (29/12/2026) e consolidado como fonte única backend D2.1. Não publicado; aguarda aprovação do proprietário e revisão jurídica.",
        "status": "draft",
        "requires_reacceptance": True,
        "supersedes_version": None,
    },
    {
        "identifier": "MOY-POLITICA-PRIVACIDADE-COMERCIAL",
        "doc_type": "privacy_policy",
        "version": "1.1-MOY-DRAFT",
        "title": "Política de Privacidade — MOY (fase comercial) — RASCUNHO",
        "content_markdown": MOY_PRIVACY_COMMERCIAL_DRAFT_CONTENT,
        "change_summary": "Rascunho comercial D2.1 com inventário de dados, provedores de IA, retenção e transferência internacional marcados para decisão.",
        "history": "Proposto na revisão documental D2 (29/12/2026) e consolidado como fonte única backend D2.1. Não publicado; aguarda aprovação do proprietário, confirmação de provedores ativos e revisão jurídica.",
        "status": "draft",
        "requires_reacceptance": True,
        "supersedes_version": None,
    },
    {
        "identifier": "MOY-POLITICA-CANCELAMENTO-REEMBOLSO",
        "doc_type": "cancellation_refund",
        "version": "1.0-MOY-DRAFT",
        "title": "Política de Cancelamento e Reembolso — MOY — RASCUNHO",
        "content_markdown": MOY_CANCELLATION_REFUND_DRAFT_CONTENT,
        "change_summary": "Documento novo D2.1 consolidando escopo, cancelamento, arrependimento art. 49 CDC, reembolso manual e registro.",
        "history": "Proposto na revisão documental D2 (29/12/2026) e consolidado como fonte única backend D2.1. Não publicado; aguarda decisões operacionais e revisão jurídica.",
        "status": "draft",
        "requires_reacceptance": False,
        "supersedes_version": None,
    },
]

for _doc in DRAFT_LEGAL_DOCUMENTS:
    _doc["content_sha256"] = compute_document_sha256(_doc["content_markdown"])


LEGAL_DOC_TYPES = ("terms_of_use", "privacy_policy", "cancellation_refund")

UNRESOLVED_MARKERS = ("{{", "}}", "[DEFINIR")


def draft_manifest() -> List[Dict[str, Any]]:
    """Manifesto sanitizado (sem conteúdo integral) para igualdade backend/frontend."""
    return [
        {
            "identifier": d["identifier"],
            "doc_type": d["doc_type"],
            "version": d["version"],
            "title": d["title"],
            "content_sha256": d["content_sha256"],
            "status": d["status"],
            "requires_reacceptance": d["requires_reacceptance"],
        }
        for d in DRAFT_LEGAL_DOCUMENTS
    ]


def has_unresolved_markers(content: str) -> bool:
    return any(marker in content for marker in UNRESOLVED_MARKERS)


def has_publication_approval(kind: str, version: str, content: str) -> bool:
    """Deployment supplies owner-approved SHA-256 values by document type and version."""
    from app.core.config import settings

    digest = settings.MOY_LEGAL_APPROVALS.get(kind, {}).get(version)
    return digest == compute_document_sha256(content)
