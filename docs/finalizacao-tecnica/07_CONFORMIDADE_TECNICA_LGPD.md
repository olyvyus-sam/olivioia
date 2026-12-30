# 07 — Conformidade Técnica LGPD

## Mecanismos técnicos existentes

- Central de Privacidade e endpoints autenticados de visão geral, aceite de documentos, exportação, exclusão e solicitações de titular, com protocolos e SLA por categoria.
- Registro de consentimento/aceite com documento, versão e hash; verificação de documentos apresentados no aceite de usuários pré-existentes via `needs_document_acknowledgement` e `record_user_acceptance(origin="existing_user_banner")`.
- Regras de cancelamento/arrependimento e reembolso manual refletidas em serviço e testes D21.
- Canais oficiais confirmados pelo responsável agora publicados no código: `suporte@moy.ia.br` (suporte) e `privacidade@moy.ia.br` (privacidade/LGPD), incluindo API de privacidade, páginas públicas, rodapé e tela de manutenção.

## Limites e bloqueios

- Os textos jurídicos no repositório continuam sendo **rascunhos** (`1.1-MOY-DRAFT`, `1.0-MOY-DRAFT`) com marcadores abertos e sem aprovação técnica publicável por versão/hash. A confirmação do responsável sobre a revisão jurídica não supre a ausência dos artefatos finais aprovados.
- Não foi ativada nenhuma versão jurídica real nem publicado contrato comercial em produção.
- O Responsável/Encarregado e fluxo externo de incidentes não foram validados em ambiente produtivo nesta rodada; o canal de privacidade está publicado, mas o recebimento real não foi testado.
- Exportação/exclusão e prazos de retenção foram preservados no código herdado; não houve teste destrutivo com dados reais.

**Conclusão:** conformidade técnica **parcial**. A publicação dos canais foi concluída no código; a conformidade documental e produtiva permanece bloqueada até entrega dos textos finais aprovados e validação independente.
