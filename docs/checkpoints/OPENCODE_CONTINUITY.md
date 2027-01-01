# OpenCode — Continuidade MOY (checkpoint)

Atualizado em 2027-01-01.

## Estado publicado

- `fix/moy-sec-rip-001-isolamento-pedagogico` publicada em
  `git@github.com:olyvyus-sam/olivioia.git` no SHA
  `e049dec75db30970fe0343ce00918df0f056f99d` (auditoria independente GO para
  publicação e início de D em staging; NO-GO para produção). Relatório:
  `docs/moy/MOY_SEC_RIP_001_AUDITORIA.md`.
- Evidência da suíte de auditoria: `rip002c-suite-GSwV3gcH` (473 aprovados);
  frontend Vitest 10 arquivos / 59 testes e `tsc --noEmit` exit 0.

## Branch em andamento

- `feat/moy-rip-002-d1-guia-tutor` derivada da branch de segurança auditada.
- D1 (Guia de Estudo + Tutor Virtual) implementado, testado (475 aprovados) e
  publicado no SHA `b6164c6e23a1a975eeac03315474a54f8bd1b638`.
- D2 (Prova Didática) implementado e publicado no SHA `0b2d4e9967a7ebe867536f6f37c5dfbf6c8aec39`.
- D3 (Banco de Questões) implementado nesta branch.
- Próxima microetapa: D4 Sessões de Estudo, com testes PostgreSQL descartável e
  sem serviços pagos novos.

## Regras operacionais

- Nunca alterar produção (`moy.ia.br`), banco de produção, DNS, Cloudflare,
  pagamentos, credenciais, MFA, `/gestao`, sidebar/layout, `globals.css` ou
  serviços da misscat.
- Push apenas em branches de desenvolvimento/homologação; sem force push, sem
  reescrita de histórico, sem merge/deploy em produção.
- Sem mocks/fake data para declarar conclusão; sem desabilitar testes.
