# MOY_GESTAO_ETAPA_01A_PERFORMANCE.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Performance e Limites Computacionais (`misscat`)

---

## 1. Comparação Baseline (Etapa 00) vs. Etapa 01-A

| Métrica (`misscat`) | Baseline (2026-12-24 22:14) | Etapa 01-A (2026-12-25 09:27) | Variação / Avaliação |
|---|---|---|---|
| **Load Average (20 threads)** | `0.36, 0.51, 0.54` | `0.87, 0.69, 0.70` | Saudável (< 5% da capacidade) |
| **RAM Usada / Disponível** | `10 GiB` / `12 GiB` | `11 GiB` / `11 GiB` | Impacto mínimo (+1 GiB durante build) |
| **Swap (4.0 GiB)** | `4.0 GiB` usado (99.7%) | `4.0 GiB` usado (99.9%) | **Alerta preexistente do servidor** (monitorar na Etapa 05) |
| **Disco (`/`, 232 GiB)** | `188 GiB` (85%, 34G livres) | `187 GiB` (85%, 34G livres) | Sem crescimento líquido de disco |
| **`moy-cc-backend-preview`** | N/A | `0.15% CPU`, `107.5 MiB RAM` | Consumo muito baixo |
| **Inferência Ollama `qwen2.5:1.5b`** | Não medida | `4.923 ms` (cold load + resposta `OK`) | Operacional dentro dos limites de RAM |
