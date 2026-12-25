# MOY IE-01-A — Geração Real de Questões Inéditas

- Prompt versionado: `MOY_QGEN_V1.0`.
- Deduplicação dupla: hash textual SHA-256 + similaridade de cosseno via embeddings reais **BGE-M3 (1024 dimensões)** no Ollama local (limiar de bloqueio `>= 0.90`).
- **Cenário A — UFRN 151/2026 (Eixo E1 — Conflito):**
  - Gerador: `gemini / gemini-flash-lite-latest` (`6307 ms`) | Revisor independente: `groq_free / olivio-groq`.
  - 2 questões inéditas reais aprovadas e persistidas (`6d7285e8-96bd-4528-a53d-52b5ca359d9f`, `702b886b-e233-41a2-96d0-4387588b3e5e`), cossenos BGE-M3 `0.5855` e `0.6868` (sem duplicidade com as 30 importadas).
- **Cenário B — CPNU 2 / ENAP 114/2025 (FGV — 5 alternativas):**
  - Gerador: `gemini / gemini-flash-lite-latest` (`3576 ms`) | Revisor independente: `groq_free / olivio-groq`.
  - 2 questões inéditas reais aprovadas e persistidas (`35597fc0-c802-4850-a4d9-05da4d4191e9`, `bc48a8e9-265f-43e2-a3f8-3199e14ed2f0`), cossenos BGE-M3 `0.0` e `0.714`.
