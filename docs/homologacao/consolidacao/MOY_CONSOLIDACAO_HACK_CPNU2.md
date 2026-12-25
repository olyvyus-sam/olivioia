# MOY — CONSOLIDAÇÃO: COMPLEMENTAÇÃO DO CASO CPNU 2 (FGV — BLOCO 9 REGULAÇÃO)

**Data:** 2026-12-25  
**Concurso Real Preservado:** CPNU 2 — Edital ENAP nº 114/2025 — Banca FGV — Bloco 9 (Regulação)  
**IDs Persistidos em Preview (`moy_journey_staging_db`):** `exam_id=50ba7864-a278-4032-a55e-3f68bb86fdd1`, `profile_id=f75c924d-70d2-40a6-8eb4-c760cde83918`

---

## 1. Investigação Real de Cobertura na API das Questões Pro (via MOY Question Gateway)

Executada via `MoyQuestionGatewayService.count_questions` (consumo: **0 questões** da cota mensal; 4 requisições leves de contagem; `questions_remaining: 4.977` preservado):

| Consulta Real (`CanonicalSearchFilters`) | IDs Taxonômicos Resolvidos | Total Real no Acervo | Latência | Classificação Honesta |
|---|---|---|---|---|
| **CNU + FGV + 2025** (`cpnu2_enap_2025`) | `instituicao_id=1203` (CNU), `banca_id=1` (FGV), `anos=[2025]` | **59 questões** | `164 ms` | **Mesmo concurso (CNU 2025 / FGV)** — requer filtragem por cargo/Bloco 9 antes de assumir cobertura integral do Bloco 9 |
| **CNU (todos os anos)** (`cpnu2_enap_all_years`) | `instituicao_id=1203` (CNU) | **59 questões** | `192 ms` | Mesmo concurso (CNU / FGV) |
| **FGV + termo `"regulação"`** (`cpnu2_fgv_regulacao_q`) | `banca_id=1` (FGV), `q="regulação"` | **27.531 questões** | `173 ms` | **Mesma banca (FGV)** — útil para perfil de banca, distratores e incidência de estilo FGV, **NÃO** para declarar como histórico específico do CPNU 2 |
| **FGV + Direito Administrativo** (`cpnu2_fgv_dir_adm`) | `banca_id=1` (FGV), `materia_id=4` | **27 questões** | `168 ms` | **Mesma banca / disciplina afim** |

---

## 2. Diferenciação Rigorosa de Origem e Decisão Sobre `GAP_HISTORICAL_PAPERS_PENDING`

1. **Questões do próprio concurso:** 59 questões reais de CNU/FGV 2025 localizadas no acervo licenciado.
2. **Questões da mesma banca (FGV):** 27.531 questões disponíveis sob demanda (cache máximo 30 dias, sem armazenamento permanente nem treinamento de IA).
3. **Questões inéditas geradas e validadas em 5 dimensões (IE-01-A):** 2 questões inéditas persistidas (`35597fc0-505c-414b-9e69-e2829b1d4234` e `bc48a8e9-a424-4dc7-b84c-11ab851dc61e`).
4. **Decisão sobre `GAP_HISTORICAL_PAPERS_PENDING`:** **PRESERVADA como parcialmente coberta (`pending_bloco9_verification`)**. Embora existam 59 questões CNU/FGV 2025 na API das Questões, não há comprovação ainda de que correspondam integralmente aos cadernos definitivos do **Bloco 9 (Regulação)** com gabarito definitivo e questões anuladas discriminadas. Nenhuma cobertura foi inventada.
5. **Isolamento UFRN:** 0 referências a UFRN, COMPERVE, Collins, Durkheim, Sell ou Paugam no perfil CPNU 2.
