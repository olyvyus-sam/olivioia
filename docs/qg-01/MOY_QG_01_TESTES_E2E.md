# MOY_QG_01_TESTES_E2E.md

**Etapa:** MOY-QG-01 — Testes Automatizados, HTTP E2E e Playwright Chromium

## 1. Pytest Unitário e de Contrato (`backend/tests/test_question_gateway.py`)
- **Resultado:** **8/8 PASSED** em `0.45s` (HTML sanitizer/XSS, SSRF guard, secret masking, prompt injection, 30d license guard, structural validator/formats 4/5/8/16/CE, taxonomy eligibility, burst limiter & singleflight coalescing).

## 2. Live HTTP E2E (`moy-qg-backend-preview` — `127.0.0.1:8056`)
- `unauth_admin_status`: `401` | `unauth_search_status`: `401` | `student_rbac_blocked_status`: `403`
- `admin_providers_status`: `200` (`situation: "período experimental"`)
- `student_answer_46341_status`: `200` (`grading_status: "correta"`, `cache_hit: true`)
- `student_select_fgv_status`: `200` (`total_selected: 3`, `external_cache_count: 3`)
- `authorial_blocks_student_private_status`: `403`

## 3. Playwright Real em Chromium (`mcr.microsoft.com/playwright/python:v1.52.0-noble`)
- **Resultado:** **`all_passed: true`**, `console_errors: []`, `page_errors: []`.
- **Evidências visuais capturadas em `misscat:/home/olyvyus/moy/staging/qg01_pw_evidence/`:**
  - `01_control_center_provedores.png` (100 KB) — valida `Plano contratado: PRO`, `Plano atualmente ativo: TESTE`, `Situação: período experimental`, cota diária `481 / 500`, zero vazamento de chave.
  - `02_student_question_gateway.png` (148 KB) — valida renderização `.questao` HTML sanitizada, 4 alternativas, correção `CORRETA` (`cache_hit=True`), 0 tags `<script>`.
