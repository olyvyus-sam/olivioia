# MOY IE-01-A — Auditoria Adversarial Inicial

- **Data:** 25/12/2026 | **Ambiente de Preview:** `http://100.79.16.96:3062` | **Produção (`concurso-*`):** Intacta (`Up 2 weeks (healthy)`).
- **Commits preservados no remoto (`origin/feat/moy-intelligence-engine-hack-de-banca`):**
  - `4226ae057bbd14b357e589dbaf22071a4f9c4f2d`
  - `d02e1edc67ba4faa43c2d208f6b19b2dffd1fff9`
- **Achados P0 identificados na auditoria adversarial e corrigidos nesta etapa:**
  1. `MoyRaioXHub` estava posicionado em ramo auxiliar de `inteligencia-banca/page.tsx` — corrigido para o retorno principal da página e comprovado em Chromium 136.
  2. `POST /api/v1/intelligence/ufrn/import` permitia chamada por estudante — restringido a `ADMIN` (`HTTP 403` para estudante) e botão UFRN oculto para estudantes.
  3. Adaptador `grok_xai` (xAI) removido integralmente; **Groq gratuito (`olivio-groq` via LiteLLM)** integrado e testado ao vivo (`HTTP 200`, `561 ms`).
  4. Bloqueio de Playwright em `olivio-codex` resolvido via runner isolado `mcr.microsoft.com/playwright/python:v1.52.0-noble` (Chromium `136.0.7103.25`, `--shm-size=512m`) com teste negativo comprovado (`exit code = 1`).
  5. Generalização autônoma demonstrada em concurso real externo (**CPNU 2 / Edital ENAP nº 114/2025 — Banca FGV**) e geração real de questões inéditas com revisão conceitual independente + deduplicação semântica BGE-M3.
