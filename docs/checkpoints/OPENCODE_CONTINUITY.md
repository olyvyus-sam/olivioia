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
- D3 (Banco de Questões) implementado e publicado no SHA `5c8853e1464cd7431789144cc222943e8aee19a8`.
- D4 (Sessões de Estudo) implementado nesta branch; suíte final
  `rip002c-suite-EJVN7zJq` com 477 aprovados, 0 falhas. Universalização D dos
  módulos pedagógicos prioritários concluída; pendente apenas revisão/homologação
  de produto em etapa própria.

## Regras operacionais

- Nunca alterar produção (`moy.ia.br`), banco de produção, DNS, Cloudflare,
  pagamentos, credenciais, MFA, `/gestao`, sidebar/layout, `globals.css` ou
  serviços da misscat.
- Push apenas em branches de desenvolvimento/homologação; sem force push, sem
  reescrita de histórico, sem merge/deploy em produção.
- Sem mocks/fake data para declarar conclusão; sem desabilitar testes.

## Etapa E — validação real (2027-01-01)

- Ambiente isolado em `moy-ai-shared-net` com PostgreSQL 16 descartável; sem
  produção e sem segredos em evidências.
- Verificados com chamadas reais: Ollama, BGE-M3, Qwen, Gemini, Groq via
  LiteLLM, LiteLLM gateway, NVIDIA Lightning, API das Questões (4 requisições,
  6 questões consumidas).
- NVIDIA Parse: timeout em tentativas de até 120 s; permanece desativado em
  staging (bloqueio registrado).
- Isolamento, proveniência, roteamento privado local e falhas/fallback: 9/9
  verificações em banco descartável + 4/4 verificações de isolamento/falha.
- Evidências em `docs/moy/evidence/stage_e_*_sanitized.json` e relatório em
  `docs/moy/MOY_RIP_002_E_VALIDACAO_REAL.md`.

## RIP-002-F · regressão de CI
Base f1dc1a5, branch fix/moy-rip-002-f-ci-isolation. Execução 53159941009
com 365 aprovações e três falhas de limitação de requisições na fase 5.
Execução 53159941088 aprovada. Clientes isolados por cenário, mantendo
o limite real. Verificação local com transporte ASGI e contador sintético
reproduziu a colisão e confirmou o isolamento. Validar a suíte no Actions
com PostgreSQL e Redis antes de liberar G/H.

9fc2a56 · Actions 53162558222 aprovado (160 SSOT, 59 frontend).
53162558174 passou paridade e 368 testes principais. SSOT 55/56,
checkout raso impediu git archive da base histórica. Base confirmada
como ancestral e 187 entradas recuperadas localmente. Alinhar checkout
backend à homologação SSOT e validar novamente até a suíte comercial.

1d529ce · 53163026962 falhou antes dos jobs. Consolidar as opções
do checkout no mesmo bloco, mantendo persist-credentials desativado.
