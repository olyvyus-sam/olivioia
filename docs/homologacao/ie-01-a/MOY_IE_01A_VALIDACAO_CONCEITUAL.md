# MOY IE-01-A — Validação Adversarial Conceitual (5 Dimensões)

- Toda questão gerada registra separadamente 5 dimensões em `moy_adversarial_validations.checks_detail`:
  1. `structural` (formato, duplicidade textual e semântica BGE-M3)
  2. `mathematical` ($2^n$ subconjuntos exaustivos ou unicidade de alternativas)
  3. `documentary` (referência verificável e bloqueio de capítulos fora de cobertura)
  4. `conceptual` (auditoria independente por modelo distinto do gerador — Groq gratuito / NVIDIA Lightning / Qwen local)
  5. `pedagogical` (clareza do comando e distratores)
- **Comportamento fail-closed comprovado:** quando o revisor independente retornou vazio antes do ajuste de budget de tokens de raciocínio, todas as 4 questões candidatas foram **bloqueadas (`verdict=blocked`)**, nunca publicadas silenciosamente. Após correção, 4/4 novas questões foram aprovadas nas 5 dimensões.
