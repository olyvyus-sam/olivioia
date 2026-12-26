# MOY — CONSOLIDAÇÃO: INVENTÁRIO OFICIAL E HOMOLOGAÇÃO FUNCIONAL DAS IAs

**Data:** 2026-12-25  
**Política:** Preservar Groq gratuito, Gemini, Qwen 1.5B, Qwen 7B, Ollama, BGE-M3, NVIDIA Nemotron Lightning, NVIDIA Nemotron Parse e LiteLLM. **xAI Grok permanentemente excluído.** Zero contratações pagas.

---

## 1. Provas Funcionais Reais Executadas nesta Consolidação (Seção 11)

| Provedor / Modelo | Runtime / Gateway | Teste Real Executado | Status | Latência / Métricas | Evidência Funcional |
|---|---|---|---|---|---|
| **Qwen 7B** (`qwen2.5:7b-instruct-q4_K_M`) | `concurso-ollama` (local CPU) | Classificação conceitual estruturada JSON sobre fato social em Durkheim | **APROVADO** | `75.133 ms` (cold load CPU), `HTTP 200`, `eval_count=37`, RAM Ollama `5.83GiB/10GiB` | Retornou JSON válido confirmando coercitividade, exterioridade e generalidade do fato social |
| **NVIDIA Nemotron 3.5 Lightning** (`nvidia/nemotron-3.5-lightning-30b-a3b`) | NVIDIA NIM API (conteúdo público autorizado) | Revisão adversarial conceitual real de questão pública UFRN (Collins — Tradição do Conflito) | **APROVADO** | `11.553 ms`, `ok=true`, `297 chars` | Retornou auditoria estruturada JSON confirmando assertivas I e II frente a Collins (Marx, Weber, Simmel) |
| **Groq Gratuito** (`olivio-groq`) | `concurso-litellm` | Auditoria conceitual de 10 lotes (30 questões UFRN) + circuit breaker HTTP 429 | **APROVADO** | `1.241 ms` a `20.412 ms` por lote | 30/30 questões auditadas com JSON estruturado sem exceder cota gratuita |
| **Gemini** (`gemini-2.5-flash`) | Google GenAI API | Geração pedagógica fundamentada (4 novas questões UFRN + CPNU 2) | **APROVADO** | Ver `docs/homologacao/ie-01-a/MOY_IE_01A_ORQUESTRACAO_IA.md` | 4 questões inéditas geradas e aprovadas em 5 dimensões |
| **BGE-M3** (`bge-m3:latest`) + **Qwen 1.5B** | `concurso-ollama` | Embeddings 1024-d deduplicação semântica + classificação rápida | **APROVADO** | Ver `MOY_IE_01A_ORQUESTRACAO_IA.md` | Deduplicação semântica ativa (`cosine >= 0.88`) |
| **NVIDIA Nemotron 3.5 Parse** (`nvidia/nemotron-3.5-parse`) | NVIDIA NIM API (`POST` multipart) | `POST` real com página 1 renderizada (PNG 150 DPI e 120 DPI) do PDF público `edital_cpnu_govbr.pdf` | **REPROVADO / PENDÊNCIA REAL** | Timeout em `30.650 ms` (padrão) e `90.637 ms` (estendido) — `NvidiaParseTimeoutError` | **Não** considerado aprovado (HTTP 405 anterior descartado). Ingestão mantém fallback local (`pypdf`/`pdfplumber`) como primário seguro até diagnóstico do endpoint NIM Parse. |
| **xAI Grok** | — | Asserção automatizada `test_grok_excluded` | **REMOVIDO** | N/A | Zero referências operacionais ou pendência de `XAI_API_KEY` |

---

## 2. Limitações Operacionais Registradas Honestamente
- **Qwen 7B em CPU** tem latência de ~75s em *cold start*; deve ser reservado a tarefas assíncronas/offline (extração/classificação em background), mantendo `qwen2.5:1.5b` / `olivio-groq` para caminhos síncronos.
- **NVIDIA Nemotron 3.5 Parse** permanece em quarentena funcional (*fail-closed* para fallback local) devido ao timeout real em `90s` na chamada `POST`.
