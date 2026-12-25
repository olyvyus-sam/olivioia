# MOY_QG_01_SEGURANCA.md

**Etapa:** MOY-QG-01 — Auditoria de Segurança

## 1. Controles Verificados por Testes Automatizados e HTTP Real
- **Credencial (`API_DAS_QUESTOES_API_KEY`):** exclusivamente no backend (`moy-question-gateway-preview.env`, `chmod 600`), zero `NEXT_PUBLIC_`, mascarada (`qdq...6Xrb`), sanitizada em logs e erros (`sanitize_secret()`). Verificada ausência total da chave nos JSONs, logs e DOM do Playwright.
- **Autenticação e RBAC (HTTP real em `127.0.0.1:8056`):**
  - Sem token em `/admin/providers` → **HTTP 401**
  - Sem token em `/search` → **HTTP 401**
  - Token de estudante em `/admin/providers` → **HTTP 403**
  - Token admin em `/admin/providers` → **HTTP 200**
- **Anti-XSS e Anti-SSRF (`sanitizer.py`):** allowlist restrita de tags HTML; remove `<script>`, `<iframe>`, `onerror`, `javascript:`, `data:` e IPs privados (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`).
- **Defesa contra Prompt Injection:** `wrap_untrusted_question_for_ai()` neutraliza instruções maliciosas em enunciados externos antes de qualquer chamada a IA.
- **Exposição de Gabaritos:** `GET /search` e `GET /questions/{provider}/{id}` omitem `answer_key` (`include_answer=False`).
