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

## RIP-002 G/H · homologação isolada
Branch qa/moy-rip-002-gh-evidencias, base 01b154d aprovada nos dois workflows.
PostgreSQL 16 temporário e API em rede interna, dados sintéticos. Firefox
autenticado mediu 11 rotas em 6 larguras (320, 360, 390, 768, 1366, 1920),
incluindo redirecionamento do tutor. 66 verificações de largura e renderização,
26 capturas. Foco inicial e nomes de botões em oito rotas. Sessão, gravação,
recarga, conclusão, salto, ensaio didático e rascunho de simulado exercitados.
O simulado utilizou fetch autenticado no navegador. Primeiro PATCH sem CSRF
foi recusado. Com CSRF, retomada e envio aprovados. Nenhum provedor externo
na rede do teste. Guia sem escopo liberado recebeu 422 e faltava aviso visível.
Correção local validada com Firefox, tsc e 59 testes Vitest. Evidências
restritas no misscat em staging/rip002gh-evidence. Validar CI desse commit,
Guia e Tutor com escopo apto, IA real e proveniência. Etapa H pendente.

## RIP-002 G/H — retomada Codex (2027-01-01)

- Código testado: `52300edb7c83e2705b695e094a10fb831befa02d`. Checkpoint/documentação publicada no commit `10d924beba1ab131bc6e1b76cd014dc50fd3d207` na branch `qa/moy-rip-002-gh-evidencias`; worktree ficou limpa após o commit.
- Manifesto inicial validado 116/116; após harness e evidências novas, manifesto em `staging/rip002gh-evidence/SHA256SUMS` validado integralmente. Logs com cabeçalhos de sessão foram redigidos. Ambiente QA: PG 16.16, 3 containers da rede `moygh01`, Next loopback 49397.
- CI: Actions `53167554631` Platform e `53167554629` SSOT passaram para `52300ed`; após o commit documental `10d924b`, `53204227979` Platform e `53204227883` SSOT também passaram.
- Matriz visual e interações anteriores preservadas. Harness corrigido em cópias privadas e validado sintaticamente; login read-only do runner atual não concluiu. Simulado teve draft/reload e submit via API chamada no contexto do navegador, mas não prova de correção pela UI.
- Existe 1 snapshot integralmente marcado VALIDATED e 1 matrícula agregada de escopo compatível; não foi confirmado que essa matrícula pertence à conta QA. A proveniência oficial e o tópico da conta ainda precisam ser verificados antes de usar IA. Nenhuma chamada real de IA/custo foi feita nesta retomada. QG-01 ainda repete consultas idênticas sequenciais; a ressalva permanece. NVIDIA Parse continua indisponível.
- Inspeção somente leitura encontrou identidade do container backend ativo diferente da tag local `moy-prod-backend:9c6657b`; a correspondência da versão SEC em produção não está ratificada. Evidência restrita sob `staging/rip002gh-evidence/PRODUCTION_READONLY.md`.
- Relatório: `docs/moy/MOY_RIP_002_GH_HOMOLOGACAO.md`. Parecer G/H NO-GO; não alterar produção nem iniciar cobrança/publicação.
- Próxima ação exata: revisar a origem do snapshot validado na fixture autorizada; preparar runner browser na rede de QA e testar Guia/Tutor com caminho de custo zero; depois consultar a leitura do simulado na UI. Manter produção somente leitura e encaminhar relatório para auditor independente.

### G/H · base 2a52f76 · NO-GO
- 1 PASS. Wrapper run-e2e-firefox.sh com verify-runner.cjs, Firefox 162 headless, autenticação 200, dashboard e sessão visíveis, zero pageerrors. Conservar cache PLAYWRIGHT_BROWSERS_PATH indicado no wrapper e pw-libs. Evidência privada retomada-ff/run.log. Manifesto próprio para capturas e logs fechados. next.private é dinâmico.
- 3 PASS parcial. Qwen 7B local em rede interna, modelos somente leitura, duas respostas corretas em 9,89 e 0,78 s e timeout controlado pelo cliente. local.sh e local.log. Falta persistência pela UI.
- 8 NVIDIA Parse — ADIADO POR DECISÃO ESTRATÉGICA DO PROPRIETÁRIO. Desativado e fora dos critérios G/H. Reavaliar após 30 dias de operação comercial efetiva pelos indicadores existentes de volume, sucesso, qualidade, digitalização, tempo, reprocessamento, recursos, custos e experiência. Preservar demais serviços NVIDIA.
- Próxima ação em 2. Vincular PDF oficial com origem verificada pelo fluxo normal da conta QA. Conferir matrícula, cargo, tópico e evidências.

G/H · e1c6f0a · NO-GO. Runner Firefox ratificado e ensaio persistido. Evidências privadas gh-next-review, incluindo comparação reproduzível do backend. Ver matriz incremental. Próxima ação vincular edital TCU pelo fluxo oficial e conferir tópico da matrícula de QA. Contrato Pro com proprietário. Preservar cache Firefox.

### G/H · Antigravity candidate `feat/moy-rip-002-gh-antigravity` · NO-GO (aguardando auditoria Codex)
- Branch isolada criada a partir de `19dc21b` (`qa/moy-rip-002-gh-evidencias` preservada intacta).
- Correções publicadas: `37936b8` (SSOT TCU Cebraspe + `parsed.year` + rollback seguro), `447d80f` (QG-01 dedup sequencial 60s), `b719d20` (reconciliação CSRF `32d7b86`).
- SSOT TCU AUFC 2025 legitimamente `VALIDATED` (16 disciplinas, 284+ tópicos, origem HTTPS Cebraspe verificada), Guia/Tutor/Simulado/Sessão validados em Firefox, API das Questões Pro validada (4/250 reqs, 33/200 questões, limite oficial 20.000 confirmado), NVIDIA Parse `DEFERRED`.
- Qualidade: `tsc`, `eslint`, `vitest`, `next build` e pytest aprovados. Evidências privadas em `/home/olyvyus/moy/staging/rip002gh-antigravity-evidence/` com `SHA256SUMS`. Próxima ação: auditoria independente pelo Codex.

## RIP-002 G/H — correção QG-01 (OpenCode, 2027-01-02)

- Branch isolada `fix/moy-rip-002-gh-opencode` a partir de `69a4a2e`; worktree `staging/rip002gh-opencode`; branches/evidências Antigravity e Codex preservadas.
- Commit de código `6fb6c7c`: admissão de cota antes do reuso do cache sequencial (TTL 60s/128 entradas), `reserve_burst=False` apenas no acerto de cache sem chamada externa, contabilização de cache hit/falha e isolamento por processo preservados; testes de expiração, cota de questões, instâncias distintas e concorrência.
- Suítes obrigatórias locais em PostgreSQL/Redis descartáveis: `test_commercial_access.py` 34 passed; `test_moy_rip_001.py` + `test_question_gateway.py` 41 passed; `test_evidence_validation.py` + `test_ssot_phase01_integration.py` 128 passed. Total 203 passed, 0 failed, 0 skipped. Evidências restritas em `staging/rip002gh-opencode-evidence` com `SHA256SUMS`.
- Actions no SHA `6fb6c7c`: Platform run 53287437531 **success**; SSOT run 53287437608 **success**.
- Log antigo `m9_backend_pytest.log`: 48 erros (32 commercial + 13 RIP-001 + 3 D21) e 5 falhas por ambiente sem banco/API/frontend/`ENVIRONMENT=test`; 5 skips eram os 5 testes de `test_plan_entitlements.py` sem env. Reexecutados com ambiente correto.
- Segurança: 32 caminhos backend — 23 idênticos ao SEC e 9 divergentes (8 da base + gateway QG-01); 24/8 era o estado em `37936b8`. 18 commits produtivos preservados na branch de produção; `merge-tree` aponta 4 conflitos (`contracts.py`, `catalog_pipeline.py`, contratos/page.tsx, summary-studio-tools.tsx). Equivalência produtiva e integração seguem pendentes.
- NVIDIA Parse continua DEFERRED. Status comercial NO-GO até auditoria independente Codex e autorização do proprietário. Relatório: `docs/moy/MOY_RIP_002_GH_CORRECAO_OPENCODE.md`.
- Próxima ação: auditar o tip com os dois workflows do mesmo SHA; proprietário confirmar contrato de cache Pro/30 dias e autorizar ensaio isolado dos 18 commits/restauração. Não fazer merge/deploy.

## RIP-002 G/H — reconciliação dos 18 commits produtivos (2027-01-02)

- Branch isolada `fix/moy-rip-002-integrated-candidate` a partir de `713b8fb`; merge controlado de `9c6657b` em `513fe04`; correções de integração em `5f3f7b7`; branch aprovada `fix/moy-rip-002-gh-opencode` preservada.
- Quatro conflitos resolvidos semanticamente (`contracts.py`, `catalog_pipeline.py`, `summary-studio-tools.tsx`, `contratos/page.tsx`); matriz dos 18 commits e dos 32 caminhos de segurança no relatório `docs/moy/MOY_RIP_002_GH_RECONCILIACAO_INTEGRADA.md`.
- Regressão local no SHA `5f3f7b7` em PostgreSQL 16/Redis descartáveis: 482 testes backend aprovados (371 principal + 56 SSOT + 55 comercial/plataforma), paridade ORM PASS, migrações `027_contract_schema`, frontend `tsc`/lint/59 Vitest/build PASS. Ensaio `021`→`027` com MFA/assinaturas sintéticas, dump/restauração de 117 tabelas e downgrade para `021` aprovados.
- Relatório publicado na branch; produção intocada; NVIDIA Parse `DEFERRED`; status comercial **NO-GO** até auditoria independente do Codex e autorização do proprietário. Confirmar workflows Platform/SSOT no SHA final.
