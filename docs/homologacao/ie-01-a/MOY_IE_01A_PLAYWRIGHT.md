# MOY IE-01-A — Relatório de Homologação Playwright E2E

- **Runner isolado:** `mcr.microsoft.com/playwright/python:v1.52.0-noble` (Chromium `136.0.7103.25`, `--shm-size=512m`, rede `olivio-test-net`).
- **Teste negativo controlado (`--negative-control`):** `NEGATIVE_CONTROL_EXIT_CODE=1` (comprovou falha real com exit code != 0).
- **Execução completa (`pw_ie01a_full_e2e.js`):** **`exit code = 0`**, **15/15 asserções de jornada = `true`**, **5/5 viewports (`1920x1080`, `1366x768`, `1024x768`, `768x1024`, `390x844`) com `horizontal_overflow_px = 0`**.
- **Screenshots gerados em `/home/olyvyus/moy/staging/ie01a_pw_evidence/`:** `01_raiox_ufrn_overview.png`, `02_raiox_cpnu2_isolated.png`, `03_simulado_8_options.png`, `04_simulado_resultado.png`, `05_prova_didatica.png`.

```json
{
  "base_url": "http://moy-journey-preview-guard:80",
  "negative_control": false,
  "journeys": {
    "raiox_ufrn_overview": true,
    "raiox_historical_32": true,
    "raiox_transposition_traps": true,
    "raiox_bibliography_caveats": true,
    "raiox_tutor_gap_guard": true,
    "raiox_ai_matrix_no_grok": true,
    "raiox_switch_to_cpnu2_no_ufrn_leak": true,
    "simulado_no_key_leak_before_submit": true,
    "simulado_draft_persisted_after_reload": true,
    "simulado_8_options_rendered": true,
    "simulado_new_generated": true,
    "simulado_submit_and_diagnosis": true,
    "didactic_6_themes_and_rubric": true,
    "didactic_timer_persisted_after_reload": true,
    "didactic_rehearsal_saved_and_non_official_disclaimer": true
  },
  "viewports": {
    "1920x1080": {
      "horizontal_overflow_px": 0,
      "ok": true
    },
    "1366x768": {
      "horizontal_overflow_px": 0,
      "ok": true
    },
    "1024x768": {
      "horizontal_overflow_px": 0,
      "ok": true
    },
    "768x1024": {
      "horizontal_overflow_px": 0,
      "ok": true
    },
    "390x844": {
      "horizontal_overflow_px": 0,
      "ok": true
    }
  },
  "console_errors": [
    "Failed to fetch RSC payload for http://moy-journey-preview-guard/flashcards. Falling back to browser navigation. TypeError: Failed to fetch\n    at f (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:45596)\n    at http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:59136\n    at Object.u [as task] (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:31948)\n    at c.s (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:32653)\n    at c.enqueue (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:32078)\n    at s (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:59099)\n    at i (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:58639)\n    at a (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:65458)\n    at f (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:1:75372)\n    at Object.action (http://moy-journey-preview-guard/_next/static/chunks/141-2f69202209530f49.js:2:7106)"
  ],
  "screenshots": [
    "01_raiox_ufrn_overview.png",
    "02_raiox_cpnu2_isolated.png",
    "03_simulado_8_options.png",
    "04_simulado_resultado.png",
    "05_prova_didatica.png"
  ]
}
```
