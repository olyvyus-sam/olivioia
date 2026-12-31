# HANDOFF_CODEX.md — MOY-FIX-01 + MOY-RIP-001

## Estado deste checkout

- Diretório de trabalho real desta sessão: `/home/olyvyus/moy/workspace/olivioia`
  (cópia integral do snapshot `/tmp/opencode/moy-d21`, o único código disponível;
  o worktree original `/home/olyvyus/moy/staging/src-commercial-landing-p0` não existia).
- Git original ausente. Git portátil em `/tmp/opencode/gitroot/usr/bin/git`.
  Repositório local inicializado com baseline `060a61d` em `main` e branch de trabalho:
  `fix/moy-simulados-inteligencia-pedagogica-universal`. **Sem remote**, portanto sem push.
  O baseline é um snapshot; o SHA histórico `e3012a3` não pôde ser verificado.
- Node portátil: `/tmp/opencode/node/bin` (v20.18.1). Python: `/tmp/opencode/venv`
  com `backend/requirements.txt` instalado. Sem Docker/PostgreSQL/credenciais.
- Produção `moy.ia.br` não foi alterada; nenhum merge/deploy/force push foi feito.

## Entregue (código)

Backend:
- `app/services/pedagogical_retrieval.py`: núcleo MOY-RIP-001 (L1–L5, cenários A–F,
  proveniência, validação, dedup, cache de evidências, circuit breaker, cobertura).
- `app/api/v1/endpoints/simulated_exams.py`: criação via RIP, `mode`, status, rascunho
  (`PATCH /{id}/progress`), conclusão marca `completed`, histórico com `completed_at`,
  `GET /attempts/{attempt_id}/review`, `POST /{id}/retry`, expiração de licença.
- `app/api/v1/endpoints/questions.py` + `schemas/question.py`: contagens reais em
  `/questions/exams-summary`; `QuestionRead` com origem/fonte.
- `models/question.py` + `alembic/versions/026_simulated_exam_mode_progress.py`: `mode`.
- `license_guard.py`: purga de espelhos externos expirados (>30 dias).
- `summary_generator.py` + `endpoints/flashcards.py`: enriquecimento RIP e fallback
  interpretativo rotulado.
- Testes: `backend/tests/test_moy_rip_001.py` (16 passando).

Frontend:
- `src/app/(dashboard)/simulados/page.tsx`: contadores/erros por aba, criação sem
  bloqueio por acervo vazio, mensagens de progresso, Atualizar com feedback, confirmação
  de exclusão, rascunho/retomada, revisão de tentativa, refazer via retry.
- `src/components/modals/question-runner-modal.tsx` + `src/types/question-modal.ts`:
  respostas/tempo iniciais e autosave (`onExamProgress`).
- `npx tsc --noEmit` OK; `npx vitest run` 58/58 OK.

Docs: `docs/moy/MOY_RIP_001.md`, `MOY_FIX_01_SIMULADOS.md`,
`MOY_RIP_001_MATRIZ_INTEGRACAO.md`; `AGENTS.md` atualizado.

## Testes executados (evidência real)

```bash
cd /home/olyvyus/moy/workspace/olivioia/backend
/tmp/opencode/venv/bin/python -m pytest tests/test_moy_rip_001.py -q -o asyncio_mode=auto
# 16 passed

cd ../frontend && export PATH=/tmp/opencode/node/bin:$PATH
npx tsc --noEmit        # OK
npx vitest run          # 10 files, 58 tests passed

# suíte completa backend (ambiente SQLite, sem stack):
/tmp/opencode/venv/bin/python -m pytest tests -q -o asyncio_mode=auto \
  --ignore=tests/test_ssot_phase01_integration.py
# 226 passed, 144 failed, 32 errors — falhas majoritariamente ambientais/pré-existentes
# (testes que esperam servidor em 127.0.0.1:8000, Postgres, DDL PostgreSQL e relógio/dados).
```

## Limitações / não feito (não declarar como concluído)

- Sem chamadas reais à API das Questões nem aos provedores de IA (sem credenciais/stack);
  integração coberta por mocks + fluxo ASGI. Validar em staging com orçamento/cota.
- Sem E2E Playwright/screenshots desktop-mobile; sem build `next build` completo.
- RIP conectado diretamente a Simulados, Resumos e Flashcards. Demais módulos
  (Guia, Tutor, Banco, Combinatório 8/16, Prova Didática, etc.) estão inventariados
  na matriz como planejados/parciais — não foram todos migrados nesta sessão.
- Migração `026` não aplicada em PostgreSQL real.
- Suíte backend completa tem falhas pré-existentes/ambientais; não foram mascaradas.

## Próximo passo exato (Codex)

1. Levar o diff ao repositório real, aplicar `alembic upgrade head` em staging
   descartável e rodar a suíte backend completa no CI oficial (Postgres + servidor).
2. Configurar `API_DAS_QUESTOES_API_KEY` em staging e executar um simulado real
   (pool interno vazio) verificando proveniência, cota e expiração; repetir com
   provedores de IA e cenário F (indisponibilidade total).
3. Migrar os módulos restantes da matriz para `pedagogical_retrieval` e adicionar
   testes de cada um; adicionar testes E2E de `/simulados` (desktop/mobile).
4. Abrir PR da branch `fix/moy-simulados-inteligencia-pedagogica-universal` para
   revisão; não fazer merge/deploy sem autorização.

## Prompt de transferência

"Continue a partir de HANDOFF_CODEX.md no checkout indicado. Leia
docs/moy/MOY_RIP_001.md e docs/moy/MOY_RIP_001_MATRIZ_INTEGRACAO.md. Preserve o
baseline e faça commits pequenos. Execute os testes do handoff, aplique a migração
026 em staging descartável, conecte os módulos restantes da matriz ao
pedagogical_retrieval sem duplicar lógica e sem novos serviços pagos. Nunca use
Grok. Não faça merge/deploy. Atualize este handoff ao atingir 15% de contexto."
