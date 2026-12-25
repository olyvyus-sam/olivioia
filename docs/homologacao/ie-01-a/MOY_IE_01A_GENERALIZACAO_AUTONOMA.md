# MOY IE-01-A — Generalização Autônoma

- Implementado em `backend/app/services/autonomous_hack_pipeline.py` (`run_autonomous_contest_pipeline`).
- Recebe PDFs reais de edital e anexo programático sem relatório pré-elaborado, extrai texto com sanitização contra *prompt injection*, identifica órgão, concurso, banca, cargos, áreas, modalidades de avaliação, eixos, tópicos, fontes, matriz de transposição provisória, armadilhas, prioridades e lacunas documentais.
- Suporte validado a múltiplas modalidades: `multipla_escolha_4`, `multipla_escolha_5`, `certo_errado`, `multipla_escolha_8`, `multipla_escolha_16`, `combinatoria`, `discursiva` e `prova_didatica` (exibida apenas quando `requires_didactic_exam=true`).
- Nunca herda autores, bibliografia, formato ou prioridades da UFRN para outros concursos.
