# MOY_QG_01_GENERALIZACAO.md

**Etapa:** MOY-QG-01 — Teste Positivo de Generalização (Banca e Área Distintas da UFRN)

## 1. Concurso / Recorte Selecionado
- **Banca:** FGV (`bancaId=1`, 27.601 questões no catálogo aberto)
- **Áreas testadas:** Direito Constitucional (`materiaId=5`) e Direito da Criança e do Adolescente (`materiaId=68`) — 100% isolado da UFRN.

## 2. Evidência Real Ponta a Ponta
1. **Hack de Banca (FGV + Direito Constitucional):** `/questoes/contagem?bancaId=1&materiaId=5&agruparPor=topico` → `11` questões, classificado honestamente como `hipotese` (`< 15`), `0` questões descontadas da cota.
2. **Busca e Normalização (FGV + ECA):** `4` questões reais de 2026 recuperadas (`46300`, `46313`, `46367`, `46341`), sanitizadas, validadas (`valid`) e cacheadas por 30 dias.
3. **Recuperação por ID com Cache:** `get_question_by_id(46341)` → `cache_hit: true` (`0 req / 0q`).
4. **Correção Sob Demanda + Cache de Gabarito:**
   - 1ª chamada `/questoes/46341/gabarito` → `answer_key: "d"`, `is_annulled: false`, `cache_hit: false` (`1 req / 1q`).
   - 2ª chamada `/questoes/46341/gabarito` → `answer_key: "d"`, `cache_hit: true` (`0 req / 0q`).
   - Histórico ID-only gravado em `external_question_user_history` (`history_id: 11395080-6505-4c0f-bd6f-0a4e239d8657`).
5. **Motor de Seleção Híbrida (`POST /api/v1/question-gateway/select`):** retornou `3` questões FGV do cache válido (`external_cache_count: 3, external_live_count: 0, provider_status: not_needed`).
