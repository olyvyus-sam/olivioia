# MOY_QG_01_REGRESSAO.md

**Etapa:** MOY-QG-01 — Verificação de Regressão e Preservação de Produção

## 1. Isolamento Total Comprovado
- **Produção (`olivio.com.br` / `/home/olyvyus/concurso-ia` / `concurso-postgres`):** **0 arquivos alterados, 0 containers reiniciados, 0 consultas de escrita**.
- **Worktree isolado:** `/home/olyvyus/moy/staging/src-question-gateway` (`feat/moy-question-gateway-api-das-questoes`).
- **Banco isolado:** `moy_qg01_preview` em `olivio-test-pg`, Alembic `001 -> 017` aplicado integralmente sem erro.
- **Caso UFRN/Ciências Sociais:** preservado integralmente (`multipla_escolha_8`, `multipla_escolha_16`, `combinatoria` e `ufrn_151_2026_canonical.json` intactos).
- **Inventário de IA:** preservado integralmente (Gemini, Groq gratuito, Qwen 7B/1.5B, Ollama, BGE-M3, NVIDIA Nemotron Lightning/Parse, LiteLLM; zero Grok xAI).
