# MOY — CONSOLIDAÇÃO: COMPLEMENTAÇÃO DO CASO UFRN (EDITAL 151/2026-PROGESP)

**Data:** 2026-12-25  
**Concurso de Referência:** UFRN — Edital 151/2026-PROGESP — Professor Substituto — Ciências Sociais  
**Conta de Referência do Proprietário:** 100% preservada e intocada

---

## 1. Cobertura Real da API das Questões Pro para UFRN / Ciências Sociais

Executada via `MoyQuestionGatewayService.count_questions` (0 questões consumidas da cota):

| Consulta Real | IDs Taxonômicos | Total Real | Latência | Interpretação Honesta |
|---|---|---|---|---|
| **Banca COMPERVE (UFRN) — todas as matérias** | `banca_id=149` (`COMPERVE (UFRN)`) | **117 questões** | `169 ms` | Outras disciplinas/cargos da COMPERVE |
| **COMPERVE (UFRN) + Sociologia** | `banca_id=149`, `materia_id=50` | **0 questões** | `186 ms` | **Cobertura zero** para UFRN/COMPERVE Sociologia/Ciências Sociais |
| **Sociologia Geral (todas as bancas)** | `materia_id=50` | **224 questões** | `188 ms` | Questões genéricas de outras bancas — **NÃO** substituem a bibliografia oficial UFRN |

### Decisões Obrigatórias Mantidas
- **NÃO** substituir a bibliografia oficial do Edital 151/2026 (Collins 2009, Durkheim original francês, Sell 2010 vs 2018, Paugam caps. 1–3) por questões genéricas de Sociologia.
- **NÃO** remover nenhuma das **5 lacunas documentais** da UFRN (incluindo Paugam caps. 4–20 não analisados e cadernos originais integrais pendentes).
- Preservar integralmente: 32 análises históricas (12 DCS + 20 FACISA, 29 válidas + 3 anuladas), 30 questões inéditas canônicas (25 de 16 alternativas + 5 de 8 alternativas; gabarito `H D C N E F B G A E I K G F D O K C J A B F J E M C D B A I`), 2 novas questões inéditas geradas por IA (`6d7285e8-...`, `702b886b-...`), 6 eixos e 6 temas didáticos.

---

## 2. Auditoria Conceitual e 5-Dimensões das 30 Questões Inéditas Importadas (Seção 10)

Executada auditoria integral sobre todas as 30 questões de `backend/app/data/ufrn_151_2026_canonical.json` combinando validação determinística (`validate_combinatorial_question_math` + checagem de referências e escopo Paugam caps. 1–3) e auditoria conceitual independente via Groq gratuito (`olivio-groq` via LiteLLM, 10 lotes de 3 questões; evidência em `/home/olyvyus/moy/staging/ie01a_pw_evidence/ufrn_30_audit_evidence.json`):

| Dimensão | Resultado | Detalhamento |
|---|---|---|
| **1. Structural** | **30 / 30 (100%)** | Enunciado, 3 ou 4 assertivas e 8 ou 16 alternativas completos |
| **2. Mathematical** | **30 / 30 (100%)** | Subconjunto 2^n exaustivo e correspondência exata com gabarito `H D C N E F B G A E I K G F D O K C J A B F J E M C D B A I` |
| **3. Documentary** | **30 / 30 (100%)** | Todas possuem `source_reference` explícita, justificativa >= 40 chars e **0 violações** de Paugam capítulos 4–20 |
| **4. Conceptual (Groq Free)** | **30 / 30 (100%)** | Revisor independente confirmou veracidade das assertivas frente a Collins, Durkheim, Marx, Weber, Sell e Paugam caps. 1–3 |
| **5. Pedagogical (Audit Note)** | **12 / 30** no prompt resumido | Nos 18 itens sinalizados pelo Groq (`"answer key ambiguous/unclear"`), o motivo auditado foi omissão do mapa `correct_subset_label` (letra → subconjunto) no payload enviado ao revisor — não erro de gabarito, pois a correspondência matemática foi 30/30 validada deterministicamente. Comportamento *fail-closed* preservado. |
