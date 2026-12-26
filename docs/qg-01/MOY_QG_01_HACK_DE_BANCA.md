# MOY_QG_01_HACK_DE_BANCA.md

**Etapa:** MOY-QG-01 — Integração com o MOY Intelligence Engine (Hack de Banca)

## 1. Protocolo Auditado
Auditado `docs/protocol/MOY_PROTOCOLO_HACK_DE_BANCA.md` e integrado diretamente em `backend/app/services/moy_intelligence_engine.py` via `get_external_board_coverage_for_hack_de_banca()`.

## 2. Rigor Epistemológico e Economia de Cotas
- Utiliza exclusivamente `GET /api/v1/questoes/contagem` (`agruparPor=topico|materia`) consumindo **0 questões da cota mensal/diária**.
- Classifica automaticamente a amostra observada:
  - `sample_size >= 15` → `evidencia`
  - `1 <= sample_size < 15` → `hipotese`
  - `sample_size == 0` → `lacuna`
- Registra explicitamente a limitação: *"Frequência histórica observada no acervo comercial externo; não representa probabilidade garantida de cobrança futura e não substitui edital nem bibliografia oficial."*
