# MOY IE-01-A — Auditoria de Segurança e Privacidade

- **Autorização administrativa:** `POST /api/v1/intelligence/ufrn/import` e `GET /api/v1/intelligence/control-center/summary` retornam **`HTTP 403 Forbidden`** para contas `STUDENT` (testado via curl ao vivo e pytest).
- **Vinculação segura de estudante:** `POST /api/v1/intelligence/contests/{exam_id}/enroll` permite vincular conta sem modificar dados compartilhados e sem sobrescrever concurso primário silenciosamente.
- **Proteção de gabaritos:** `GET /api/v1/intelligence/simulations/{id}` omite `correct_option` e `is_true` até `status == completed`.
- **Isolamento entre contas (anti-IDOR):** acesso cruzado de usuário 2 ao simulado do usuário 1 retorna `HTTP 404`.
- **Proteção SSRF:** `validate_safe_public_url` bloqueia `169.254.169.254`, `127.0.0.1`, redes privadas RFC1918, `localhost` e esquemas não-HTTP(S).
- **Defesa contra Prompt Injection:** sanitização determinística + instrução de sistema tratando trechos de PDF como dados não confiáveis.
