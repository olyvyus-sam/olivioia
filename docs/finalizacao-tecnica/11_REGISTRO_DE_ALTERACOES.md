# 11 — Registro de Alterações

## Código — commit `0906849e134367237006aef0960ff370c95f5118`

Mensagem: `feat(moy): publish owner-confirmed support and privacy channels`

Arquivos alterados (11):

- `backend/app/services/commercial_rules.py`: canais oficiais confirmados (`confirmed`/`published=True`) para suporte e privacidade, com endereços `suporte@moy.ia.br` e `privacidade@moy.ia.br`.
- `backend/app/api/v1/endpoints/privacy.py`: visão geral de privacidade passa a expor o contato confirmado e o contato de suporte.
- `frontend/src/lib/contact.ts`: publica `CONTACT_EMAIL` e `PRIVACY_EMAIL`; modo de entrega passa a `mailto`; adiciona modo de suporte `email`.
- `frontend/src/components/modals/contact-modal.tsx`: remove bloqueio de homologação, informa que o envio ocorre no cliente de e-mail e não armazena mensagens.
- `frontend/src/app/(public)/contato/page.tsx`: exibe canais oficiais e inclui e-mail no JSON-LD.
- `frontend/src/app/(public)/privacidade-e-dados/page.tsx`: publica canal oficial de privacidade.
- `frontend/src/components/layout/technical-support-trigger.tsx`: suporte técnico aponta para `mailto:suporte@moy.ia.br`.
- `frontend/src/app/manutencao/page.tsx`: passa o canal oficial de suporte à tela de manutenção.
- `frontend/src/components/moy/lab/landing-06f/moy-footer.tsx`: remove rótulo “em homologação”.
- `frontend/src/lib/__tests__/contact.test.ts`: atualiza testes para canais confirmados e `mailto` funcional.
- `backend/tests/test_d21_legal_governance_cancellation.py`: atualiza expectativa para canais confirmados, preservando regras de planos/trial/contrato.

## Documentação

- Criados os 16 documentos em `docs/finalizacao-tecnica/`.
- Atualizado `AGENT_HANDOFF.md` com o estado desta retomada (commit documental seguinte).
- Evidências novas armazenadas fora do repositório em `integration/finalizacao-tecnica-20261230/` com `SHA256SUMS`.
- Evidências e documentos jurídicos existentes de D2.4 foram preservados; nenhum rascunho jurídico foi preenchido ou publicado.

## O que não foi alterado

- `main`, produção, containers/volumes produtivos, regras comerciais/legais, textos jurídicos, MFA/CSRF/RBAC, integrações reais e cobrança/estorno.
- Nenhum push, merge ou deploy.
