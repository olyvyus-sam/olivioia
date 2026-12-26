"""
Dataset canônico verificado do caso de referência:
UFRN — Edital nº 151/2026-PROGESP — Professor Substituto — Ciências Sociais.

Todas as 15 seções do documento `Operacao_Hack_de_Banca_UFRN_151_2026.pdf` (44 páginas)
estão estruturadas com preservação integral das ressalvas bibliográficas, separação
EVIDÊNCIA / INFERÊNCIA / HIPÓTESE e sem invenção de enunciados oficiais históricos.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

SOURCE_PDF_SHA256 = "4a5818579cbcdd91fc4d9139246cd9ba57eede292f95e431ded1b3413ea4cad2"

UFRN_AXES = [
    {"code": "E1", "name": "Tradição do conflito", "target_questions": 4, "priority": "P2",
     "topics": ["Marx e Engels: classes, meios de produção e ideologia", "Weber: classe, status, partido e estratificação multidimensional", "Organizações como arenas de poder e mobilização", "Simmel e Coser: conflito, fronteiras e coesão"]},
    {"code": "E2", "name": "Tradição racional-utilitarista", "target_questions": 5, "priority": "P2",
     "topics": ["Dilema do prisioneiro e cooperação", "Mancur Olson: ação coletiva, carona e incentivos seletivos", "March e Simon: racionalidade limitada e satisficing", "Homans e Blau: teoria da troca, dependência e poder", "Limites do interesse individual e pontes com solidariedade"]},
    {"code": "E3", "name": "Tradição durkheimiana", "target_questions": 6, "priority": "P1",
     "topics": ["Duas linhagens durkheimianas: macrofuncionalismo e ritual/antropológica", "Rituais de interação, símbolos sagrados e fronteiras morais", "Marcel Mauss: circulação de dons e reciprocidade", "Durkheim: moral laica e espírito de disciplina (lições 1–4)", "Durkheim: vínculo coletivo e autonomia esclarecida (lições 4–8)", "Durkheim: família, escola e sanção moral (lições 9–18)"]},
    {"code": "E4", "name": "Tradição microinteracionista", "target_questions": 4, "priority": "P2",
     "topics": ["Cooley (eu refletido) e Mead (I, Me e outro generalizado)", "Blumer: interacionismo simbólico e processo interpretativo", "Schutz (fenomenologia) e Garfinkel (etnometodologia)", "Goffman: enquadramentos e rituais na fronteira das tradições"]},
    {"code": "E5", "name": "Epistemologia e metodologia", "target_questions": 5, "priority": "P1",
     "topics": ["Paugam cap. 1: afastar-se das prenoções e construir o objeto", "Lemieux (Paugam cap. 2): problematizar o evidente e dupla homogeneidade", "Paugam cap. 3: escolhas e limites do modo de objetivação", "Raymond Aron em Paugam cap. 3: neutralidade e equidade", "Durkheim e Weber: causalidade social, compreensão e tipos ideais"]},
    {"code": "E6", "name": "Sociologia clássica", "target_questions": 6, "priority": "P1",
     "topics": ["Matriz comparativa Marx, Durkheim e Weber (Sell caps. II–V)", "Marx em Sell: força de trabalho, mais-valia e fetichismo", "Durkheim em Sell: solidariedade mecânica/orgânica e anomia", "Weber em Sell: tipos ideais de ação social", "Weber em Sell: dominação legítima e burocracia", "Modernidade e política nos clássicos"]},
]

UFRN_PROFILE_METADATA: Dict[str, Any] = {
    "institution": "Universidade Federal do Rio Grande do Norte (UFRN)",
    "edital_number": "151/2026-PROGESP",
    "cargo": "Professor Substituto — Ciências Sociais",
    "area": "Ciências Sociais (DCS / CCHLA — Natal/RN)",
    "modalidade": "Magistério Superior — Professor Substituto/Temporário",
    "vagas_info": "1 vaga, 20h semanais (Mestrado ou Doutorado em Ciências Sociais, Sociologia ou Ciência Política)",
    "requires_written_exam": True,
    "requires_didactic_exam": True,
    "requires_discursive_exam": False,
    "requires_titles_exam": True,
    "source_document_name": "Operacao_Hack_de_Banca_UFRN_151_2026.pdf",
    "source_document_sha256": SOURCE_PDF_SHA256,
    "source_authority": "material_autoral_secundario",
    "evaluation_rules": {
        "edital_date": "2026-12-04",
        "evaluation_period": "25/01/2027 a 28/02/2027 (conferir calendário específico no SIGRH)",
        "written_exam_condition": "Obrigatória se mais de 12 candidatos inscritos; presencial, múltipla escolha, máximo de 4 horas.",
        "question_count_rule": "A ser definido pela comissão; itens de igual valor. (30 questões no simulado é projeto pedagógico, não previsão oficial.)",
        "minimum_score": 7.0,
        "rounding_rule": "Arredondamento do número de acertos válidos para cima a fim de garantir 70%.",
        "barrier_rule": "Até 5 aprovados para a didática por modalidade (ampla, PPIQ e PcD), respeitados empates na última colocação; sem transferência de vagas na barreira das cotas.",
        "weights_with_written": {"escrita": 30, "didatica": 60, "titulos": 10},
        "weights_without_written": {"didatica": 90, "titulos": 10},
        "didactic_duration_official": "45 a 60 minutos (ensaio recomendado: 50 minutos)",
        "didactic_rubric": {
            "plano_de_aula": 1.0,
            "aspectos_didatico_metodologicos": 6.0,
            "recursos": 1.0,
            "arguicao": 2.0,
            "total": 10.0,
            "nota_minima": 7.0,
        },
        "pedagogical_training_target": {"simulado_total": 30, "meta_acertos": 27, "minimo_pedagogico_referencia": 21},
        "status_verificacao_oficial": "Conferir quantidade definitiva de inscritos, eventual realização da prova escrita, retificações e calendário da área no SIGRH.",
    },
    "executive_synthesis": {
        "evidencia": (
            "O caderno de Ciências Sociais de 2023 (DCS 027/2023) revela 12 de 12 questões pedindo seleção de subconjunto exato de assertivas "
            "(10 com 4 assertivas/16 alternativas e 2 com 3 assertivas/8 alternativas; Q8 e Q12 anuladas). "
            "A prova complementar FACISA 020/2019 (Antropologia Social) tem 20 questões de 4 alternativas (Q2 anulada; 3 combinatórias). "
            "Não é legítimo atribuir o mesmo padrão à comissão de 2027 como certeza."
        ),
        "inferencia": (
            "A estratégia de maior aderência é preparar proposições teóricas atomizadas, corrigir falsas atribuições e treinar contrastes entre autores. "
            "O centro do programa de 2026 é a articulação entre as quatro tradições de Randall Collins, os clássicos (Sell) e a metodologia (Paugam)."
        ),
        "hipotese": (
            "A comissão poderá reutilizar a combinação de assertivas para examinar conflito, racionalidade e ação coletiva, solidariedade e rituais, "
            "interações, epistemologia e contrastes Marx-Durkheim-Weber. Nenhuma previsão implica certeza de cobrança."
        ),
    },
    "corpus_inventory": [
        {"edital": "027/2023 — Ciências Sociais, DCS", "role": "primario", "status": "Caderno original de 12 questões e ata retificada com gabarito; Q8 e Q12 anuladas."},
        {"edital": "020/2019 — Antropologia Social, FACISA", "role": "complementar", "status": "Caderno original de 20 questões e ficha de gabarito; Q2 anulada."},
        {"edital": "076/2023 — Ciências Sociais, DCS", "role": "excluido_sem_caderno", "status": "Gabarito/ata localizados, mas NÃO o caderno; excluído da análise temática e de frequência."},
        {"edital": "053/2024 — Ciências Sociais, DCS", "role": "sem_caderno_objetivo", "status": "Documentos de seleção/didática localizados, sem caderno objetivo verificável."},
        {"edital": "160/2025 e 115/2023 — Sociologia, FACISA", "role": "sem_caderno_objetivo", "status": "Documentos de seleção/didática, sem caderno objetivo verificável."},
        {"edital": "023/2024 — Fundamentos da Teoria Social", "role": "sem_caderno_objetivo", "status": "Documentos de seleção/didática, sem caderno objetivo verificável."},
        {"edital": "029/2019 e 033/2021 — Ciências Sociais", "role": "nao_recuperado", "status": "Registros identificados; caderno não recuperado (página 033/2021 apresentou falha)."},
    ],
    "historical_stats": {
        "warning": "As amostras DCS 027/2023 (primária) e FACISA 020/2019 (complementar) NÃO são agregadas como uma banca única. Frequências históricas NÃO representam probabilidades futuras.",
        "total_documental": {"aplicadas": 32, "validas": 29, "anuladas": 3},
        "papers": [
            {
                "paper_code": "DCS_027_2023",
                "label": "DCS 027/2023 (Primária)",
                "aplicadas": 12,
                "validas": 10,
                "validas_pct": 83.3,
                "anuladas": 2,
                "anuladas_pct": 16.7,
                "anuladas_itens": ["Q8", "Q12"],
                "combinatorias_total": "12/12 (100%)",
                "combinatorias_validas": "10/10 (100%)",
                "formato_4_16": "10/12 (83,3%)",
                "formato_3_8": "2/12 (16,7%)",
                "formato_4_ad": "0",
                "thematic_frequencies": [
                    {"theme": "Weber — burocracia, método", "questions": "1, 4", "total": 2, "valid": 2},
                    {"theme": "Estado e formação; contratualismo", "questions": "2, 7, 8", "total": 3, "valid": 2},
                    {"theme": "Agência, estrutura e figuração", "questions": "5, 6", "total": 2, "valid": 2},
                    {"theme": "Durkheim — método, educação e moral", "questions": "3, 11, 12", "total": 3, "valid": 2},
                    {"theme": "Reconhecimento e desigualdades", "questions": "9, 10", "total": 2, "valid": 2},
                ],
                "authors_non_exclusive": [
                    {"author": "Durkheim", "total": 3, "valid": 2},
                    {"author": "Weber", "total": 2, "valid": 2},
                    {"author": "Elias", "total": 2, "valid": 2},
                    {"author": "Giddens", "total": 2, "valid": 2},
                    {"author": "Bourdieu", "total": 1, "valid": 1},
                    {"author": "Hobbes", "total": 1, "valid": 1},
                    {"author": "Rousseau", "total": 1, "valid": 0},
                    {"author": "Nancy Fraser", "total": 1, "valid": 1},
                    {"author": "Patricia Hill Collins", "total": 1, "valid": 1},
                ],
            },
            {
                "paper_code": "FACISA_020_2019",
                "label": "FACISA 020/2019 (Complementar)",
                "aplicadas": 20,
                "validas": 19,
                "validas_pct": 95.0,
                "anuladas": 1,
                "anuladas_pct": 5.0,
                "anuladas_itens": ["Q2"],
                "combinatorias_total": "3/20 (15%)",
                "combinatorias_validas": "2/19 (10,5%)",
                "formato_4_16": "0",
                "formato_3_8": "0",
                "formato_4_ad": "20/20 (100%)",
                "thematic_frequencies": [
                    {"theme": "Antropologia da saúde, cuidado e SUS", "questions": "1,3,4,5,7,11,18,19,20", "total": 9, "valid": 9},
                    {"theme": "Alteridade, método e teoria antropológica", "questions": "2, 6", "total": 2, "valid": 1},
                    {"theme": "Diferença, gênero, raça", "questions": "8, 9, 10", "total": 3, "valid": 3},
                    {"theme": "Família e parentesco", "questions": "12, 14, 17", "total": 3, "valid": 3},
                    {"theme": "Corpo e dor", "questions": "13, 15, 16", "total": 3, "valid": 3},
                ],
                "authors_non_exclusive": [
                    {"author": "Cinthya Sarti", "total": 3, "valid": 3},
                    {"author": "David Le Breton", "total": 2, "valid": 2},
                    {"author": "Esther Jean Langdon", "total": 2, "valid": 2},
                    {"author": "Laplantine", "total": 1, "valid": 0},
                    {"author": "Pellon", "total": 1, "valid": 1},
                    {"author": "Malinowski", "total": 1, "valid": 1},
                    {"author": "Woolf/Bourdieu", "total": 1, "valid": 1},
                    {"author": "Roberto DaMatta", "total": 1, "valid": 1},
                    {"author": "Lévi-Strauss", "total": 1, "valid": 1},
                ],
            },
        ],
    },
    "dna_mechanisms": [
        {"mechanism": "Combinação exaustiva de conjuntos", "evidence": "DCS Q1-12", "recommended_training": "Julgar V/F de cada assertiva antes de olhar as letras."},
        {"mechanism": "Referência textual explícita", "evidence": "Q1, Q3-9", "recommended_training": "Ler argumentos completos nas obras, não decorar frases soltas."},
        {"mechanism": "Troca da unidade explicativa", "evidence": "Q3, Q6, Q10", "recommended_training": "Identificar indivíduo, relação, fato social, classe ou instituição."},
        {"mechanism": "Inversão ou deslocamento causal", "evidence": "Q2, Q7", "recommended_training": "Separar condição, causa, consequência e finalidade."},
        {"mechanism": "Absolutização", "evidence": "Q4, Q5, Q10", "recommended_training": "Testar advérbios absolutos (totalmente, exclusivamente, sempre) à luz da teoria."},
        {"mechanism": "Falsa dicotomia", "evidence": "Q5, Q9, Q10", "recommended_training": "Reconhecer articulações e níveis analíticos não redutíveis."},
        {"mechanism": "Conceitos vizinhos", "evidence": "Q1, Q4, Q8", "recommended_training": "Diferenciar propriedade/controle, ideal analítico/normativo, soberania/governo."},
        {"mechanism": "Alteração mínima decisiva", "evidence": "Q11", "recommended_training": "Desconfiar de adjetivo ou verbo que inverte o sentido da definição."},
        {"mechanism": "Aplicação contextual", "evidence": "FACISA Q4, Q11, Q18", "recommended_training": "Transferir o mecanismo teórico para caso empírico novo."},
    ],
    "resolution_method": [
        "1. Circule o autor e o recorte: obra, tradição ou problema.",
        "2. Julgue cada assertiva independentemente. Sublinhe o predicado decisivo e quantificadores; não decida pelo vocabulário familiar.",
        "3. Anote a sequência V/F. Reconstitua o subconjunto e só então procure a alternativa correspondente. Confira se o comando pede corretas ou incorretas.",
        "4. Em dúvida, escreva o contraste em uma frase: por que a relação proposta não pertence ao autor? Revise questões com duas assertivas incertas antes de finalizar.",
    ],
    "study_plan_template": {
        "session_minutes_default": 120,
        "session_breakdown": [
            {"block": "Leitura analítica", "minutes": 45},
            {"block": "Contrastes conceituais", "minutes": 30},
            {"block": "Questões e recuperação ativa", "minutes": 30},
            {"block": "Caderno de erros", "minutes": 15},
        ],
        "spaced_reviews_hours": [24, 72, 168],
        "cycles": [
            {"week": 1, "written_focus": "Sell caps. II–IV (fichas comparativas e análises históricas Q1, Q3, Q4, Q11); Collins cap. 1 (Conflito).", "didactic_product": "Aula 1: Estado e Sociedade nos clássicos e contemporâneos (Marx, Weber, Durkheim)."},
            {"week": 2, "written_focus": "Collins caps. 2 e 3 (Racional-utilitarista e Durkheimiana); Durkheim lições 1–8; treino de 4 assertivas.", "didactic_product": "Aula 6: Sociedade e Educação (plano de aula e exemplos)."},
            {"week": 3, "written_focus": "Collins cap. 4 (Microinteracionista); Paugam caps. 1–3; exercícios de epistemologia e objetivação.", "didactic_product": "Aulas 2 e 4: Metodologia das Ciências Sociais; Epistemologia e Metodologia."},
            {"week": 4, "written_focus": "Revisão integrada dos 6 eixos; simulado de 30 questões e caderno de erros; releitura dirigida.", "didactic_product": "Aulas 3 e 5: Modernidade/Agência/Estrutura; Reconhecimento/Desigualdades/Diversidade + ensaios cronometrados de 50 min."},
        ],
    },
    "official_links": [
        {"label": "Edital 151/2026 — Vaga Ciências Sociais (SIGRH)", "url": "https://sigrh.ufrn.br/publico/concursos/354/vaga/4843?previousLink=em-andamento"},
        {"label": "Edital 027/2023 — Ciências Sociais DCS (SIGRH)", "url": "https://sigrh.ufrn.br/publico/concursos/272/vaga/3620?previousLink=em-andamento"},
        {"label": "Edital 020/2019 — Antropologia Social FACISA (SIGRH)", "url": "https://sigrh.ufrn.br/publico/concursos/230/vaga/2671?previousLink=em-andamento"},
        {"label": "Edital 076/2023 — Ciências Sociais DCS (SIGRH)", "url": "https://sigrh.ufrn.br/publico/concursos/279/vaga/3737?previousLink=em-andamento"},
    ],
    "validation_summary": {
        "total_verified": 30,
        "options_16_count": 25,
        "options_8_count": 5,
        "unique_key_verified": True,
        "no_duplicate_subsets": True,
        "limitations": "Unicidade combinatória demonstrável matematicamente; não constitui teste-piloto psicométrico nem parecer de comissão examinadora.",
    },
}

UFRN_BIBLIOGRAPHY = [
    {
        "source_code": "COLLINS_2009",
        "author": "Randall Collins",
        "author_role": "autor",
        "title": "Quatro tradições sociológicas",
        "required_edition": "Vozes, 2009",
        "consulted_edition": "Vozes, 2009, trad. Raquel Weiss, ISBN 978-85-326-3852-6 (cópia OCR revisada)",
        "publisher": "Vozes",
        "isbn": "978-85-326-3852-6",
        "coverage_status": "integral",
        "covered_chapters": ["Prólogo (p. 13)", "Cap. 1 Conflito (p. 49)", "Cap. 2 Racional-utilitarista (p. 107)", "Cap. 3 Durkheimiana (p. 157)", "Cap. 4 Microinteracionista (p. 205)", "Epílogo (p. 245)"],
        "missing_chapters": [],
        "edition_caveat": "Edição de 2009 consultada via cópia digitalizada com OCR; evitam-se citações literais sem conferência visual. ATENÇÃO: Randall Collins NÃO é Patricia Hill Collins.",
        "thesis": "Reconstrução histórico-intelectual da sociologia como campo de quatro tradições duráveis que atravessam autores e instituições, com fronteiras porosas.",
        "key_concepts": ["Classes, status, partido", "Dilema do prisioneiro, carona, satisficing", "Duas linhagens durkheimianas e rituais", "Self (I/Me), significados, tipificações, enquadramentos"],
        "traps": ["Confundir Randall Collins com Patricia Hill Collins", "Reduzir desigualdade a renda", "Igualar racionalidade individual a ótimo coletivo", "Tratar tradição durkheimiana como apenas macro"],
        "directed_reading": "Prólogo (p. 13), Cap. 1 (p. 51–105), Cap. 2 (p. 107–156), Cap. 3 (p. 157–204), Cap. 4 (p. 205–243), Epílogo (p. 245).",
        "axes_mapped": ["E1", "E2", "E3", "E4"],
        "external_verification_url": None,
    },
    {
        "source_code": "SELL_2010_VS_2018",
        "author": "Carlos Eduardo Sell",
        "author_role": "autor",
        "title": "Sociologia clássica: Marx, Durkheim e Weber",
        "required_edition": "Vozes, 2018 (exigida no edital)",
        "consulted_edition": "2ª edição, Vozes, 2010, ISBN 978-85-326-3905-9 (DIFERENTE da edição 2018 exigida)",
        "publisher": "Vozes",
        "isbn": "978-85-326-3905-9",
        "coverage_status": "parcial_edicao_divergente",
        "covered_chapters": ["Cap. I Origens (p. 15)", "Cap. II Marx (p. 37)", "Cap. III Durkheim (p. 77)", "Cap. IV Weber (p. 105)", "Cap. V Comparação (p. 145)"],
        "missing_chapters": ["Diferenças editoriais/paginação específicas da edição 2018 não conferidas diretamente"],
        "edition_caveat": "RESSALVA DE EDIÇÃO: A edição consultada foi a 2ª edição de 2010 (Vozes), DIFERENTE da edição de 2018 exigida no edital. Conceitos confrontados com a estrutura oficial da Vozes, sem presumir equivalência exata de paginação com 2018.",
        "thesis": "Comparação sistemática de Marx, Durkheim e Weber em três planos: teoria sociológica, interpretação da modernidade e teoria política.",
        "key_concepts": ["Relações de produção, mais-valia, fetichismo", "Fato social, solidariedade mecânica/orgânica, anomia", "Ação social, tipos ideais, dominação legítima, burocracia"],
        "traps": ["Determinismo econômico mecânico em Marx", "Confundir solidariedade orgânica com ausência de conflito/anomia", "Confundir tipo ideal com ideal moral"],
        "directed_reading": "Cap. II (p. 40–66), Cap. III (p. 80–98), Cap. IV (p. 107–144), Cap. V (p. 145–164) — paginação da edição 2010.",
        "axes_mapped": ["E1", "E3", "E5", "E6"],
        "external_verification_url": "https://www.livrariavozes.com.br/sociologiaclassica8532639054/p",
    },
    {
        "source_code": "DURKHEIM_1934_FR",
        "author": "Émile Durkheim",
        "author_role": "autor",
        "title": "A educação moral (L'éducation morale)",
        "required_edition": "Edipro, 2018 (exigida no edital)",
        "consulted_edition": "Original francês Félix Alcan (1934), Les Classiques des sciences sociales (18 lições publicadas)",
        "publisher": "Félix Alcan (consultada) / Edipro (exigida)",
        "isbn": None,
        "coverage_status": "integral_original_frances",
        "covered_chapters": ["Lição 1: Moral laica", "Lições 2–4: Espírito de disciplina", "Lições 4–6: Vínculo aos grupos", "Lições 7–8: Autonomia da vontade", "Lições 9–10: Família e escola", "Lições 11–13: Sanção escolar", "Lições 14–16: Altruísmo e meio escolar", "Lições 16–18: Ciências, estética e história"],
        "missing_chapters": ["Paginação e escolhas terminológicas específicas da tradução Edipro 2018 não consultadas"],
        "edition_caveat": "RESSALVA DE TRADUÇÃO/EDIÇÃO: Consultado no original francês (Félix Alcan, 1934, Les Classiques des sciences sociales). NÃO há equivalência presumida de paginação ou escolhas terminológicas com a edição Edipro 2018. O artigo secundário sobre Durkheim/Piaget não substitui a obra.",
        "thesis": "A moral laica fundamenta-se sociologicamente em três elementos complementares: espírito de disciplina, vínculo aos grupos sociais e autonomia esclarecida da vontade.",
        "key_concepts": ["Moral laica", "Espírito de disciplina (regularidade + autoridade)", "Vínculo aos grupos", "Autonomia esclarecida", "Sanção escolar não expiatória"],
        "traps": ["Confundir disciplina com mero hábito privado", "Confundir autonomia com ausência de norma", "Associar sanção escolar a castigo corporal"],
        "directed_reading": "Lições 1–8 (elementos da moralidade) e lições 9–18 (constituição escolar e sanções) no original francês.",
        "axes_mapped": ["E3", "E5", "E6"],
        "external_verification_url": "https://classiques.uqam.ca/classiques/Durkheim_emile/education_morale/education_morale.pdf",
    },
    {
        "source_code": "PAUGAM_2015_PART1",
        "author": "Serge Paugam",
        "author_role": "coordenador",
        "title": "A pesquisa sociológica",
        "required_edition": "Vozes, 2015 (coord. Serge Paugam — edital grafa erroneamente 'PAUGAN')",
        "consulted_edition": "Vozes, 2015, trad. Francisco Morás, ISBN 978-85-326-4918-8 — SOMENTE Parte I (Capítulos 1 a 3)",
        "publisher": "Vozes",
        "isbn": "978-85-326-4918-8",
        "coverage_status": "parcial_critica",
        "covered_chapters": ["Cap. 1 — Afastar-se das prenoções (Serge Paugam, p. 17)", "Cap. 2 — Problematizar (Cyril Lemieux, p. 33)", "Cap. 3 — Escolha e limites do modo de objetivação (Serge Paugam, p. 53)"],
        "missing_chapters": [
            "Capítulos 4 a 10 (Técnicas de pesquisa: amostragem, questionário, entrevista, observação, arquivos, redes)",
            "Capítulos 11 a 17 (Métodos de análise: etnográfico, estatístico, espaço social, tipo ideal, longitudinal, comparação)",
            "Capítulos 18 a 20 (Restituição dos resultados: escrita e comunicação)",
        ],
        "edition_caveat": "LACUNA CRÍTICA DE COBERTURA: Somente a Parte I (Capítulos 1 a 3) foi consultada integralmente. Capítulos 4 a 20 são conhecidos APENAS pelo sumário editorial e NÃO foram analisados. Nenhuma questão ou afirmação do Tutor deve atribuir teses dos capítulos 4 a 20 sem obtenção prévia do texto integral. Nota: grafia correta é PAUGAM (com M), coordenador.",
        "thesis": "A pesquisa sociológica exige romper com prenoções e encomendas institucionais, problematizar o evidente com dupla homogeneidade (horizontal e vertical) e escolher conscientemente o modo de objetivação.",
        "key_concepts": ["Ruptura com prenoções", "Construção do objeto vs encomenda institucional", "Dupla homogeneidade (Lemieux)", "Objetivação e equidade (Raymond Aron)"],
        "traps": ["Confundir tema administrativo com objeto sociológico", "Confundir simetria explicativa com igualdade de frequências", "Confundir rigor científico com neutralidade valorativa absoluta"],
        "directed_reading": "Parte I (caps. 1–3, pp. 17–64). Capítulos 4–20 pendentes de obtenção documental.",
        "axes_mapped": ["E5", "E6"],
        "external_verification_url": "https://www.serge-paugam.fr/a-pesquisa-sociologica--id414.html",
    },
]

UFRN_TRANSPOSITION = [
    (1, "Q1/Q10: troca de categoria e modelo aditivo", "DCS 027/2023 Q1, Q10", "E1", "Collins cap. 1 (p. 49–105); Sell II e IV", "Quatro assertivas sobre classe, status, partido e organização.", "Introduzir renda como única dimensão e conflito como sempre desagregador."),
    (2, "Q2/Q7: comparação causal", "DCS 027/2023 Q2, Q7", "E2", "Collins cap. 2 (p. 107–156)", "Dilema do prisioneiro, troca, racionalidade limitada e carona.", "Trocar ótimo individual por ótimo coletivo; propor incentivos como garantia automática."),
    (3, "Q3/Q11: definição invertida", "DCS 027/2023 Q3, Q11", "E3", "Collins cap. 3 (p. 157–204); Durkheim lições 2–8", "Julgar solidariedade, rituais e elementos da moral laica.", "Confundir autonomia esclarecida com ausência de norma ou hábito com disciplina."),
    (4, "Q5/Q6: nível de análise e reflexividade", "DCS 027/2023 Q5, Q6", "E4", "Collins cap. 4 (p. 205–243)", "Comparar I/Me, significado em Blumer, tipificações e etnometodologia.", "Reduzir self à biologia ou tornar ordem mero resultado de imposição macro."),
    (5, "Q3/Q4: epistemologia e método", "DCS 027/2023 Q3, Q4", "E5", "Paugam caps. 1–3; Sell III/IV", "Caso de pesquisa e assertivas sobre prenoções, simetria e objetivação.", "Trocar tema por objeto; confundir rigor com neutralidade absoluta."),
    (6, "Q1/Q3/Q4/Q11: autores e mecanismos", "DCS 027/2023 Q1, Q3, Q4, Q11", "E6", "Sell II–V; Collins 1 e 3", "Quatro proposições comparando relações de produção, fatos sociais, ação social e burocracia.", "Trocar tipo ideal por ideal moral ou reduzir poder a dominação legítima."),
    (7, "FACISA Q4/Q14: estranhamento e aplicação", "FACISA 020/2019 Q4, Q14 (complementar)", "E5", "Paugam caps. 1–2", "Cenário de pesquisa separando categoria administrativa de objeto sociológico.", "Deixar de investigar o fenômeno tido por normal."),
    (8, "Q9/Q10: articulação não redutiva", "DCS 027/2023 Q9, Q10", "E1", "Collins caps. 1, 3, 4", "Discriminar conflito, solidariedade e significação em um mesmo caso.", "Forçar oposição absoluta entre dimensões interdependentes."),
]

UFRN_TRAPS = [
    (1, "Marx: classe × renda", "A posição nas relações de produção é central; renda não define isoladamente classe.", "E1", "Sell II; Collins 1"),
    (2, "Weber: classe × status × partido", "Oportunidades de mercado, honra social e ação organizada pelo poder não coincidem necessariamente.", "E1", "Collins 1; Sell IV"),
    (3, "Marx: força de trabalho × trabalho", "O trabalhador vende capacidade de trabalhar; apropriação do excedente relaciona-se à exploração capitalista.", "E6", "Sell II"),
    (4, "Conflito × desintegração", "Conflito pode reforçar fronteiras e coesão intragrupo; cuidado com advérbios absolutos (todo/sempre).", "E1", "Collins 1"),
    (5, "Racionalidade individual × resultado coletivo", "Escolhas individualmente racionais podem gerar resultado coletivo inferior.", "E2", "Collins 2"),
    (6, "Maximização × satisfação (satisficing)", "Limites de informação e cálculo motivam busca de solução suficiente, não otimização exaustiva.", "E2", "Collins 2"),
    (7, "Solidariedade mecânica × orgânica", "Semelhança versus diferenciação/interdependência; orgânica não significa ausência de anomia.", "E6", "Sell III; Collins 3"),
    (8, "Função × causa", "A função de um fenômeno não explica automaticamente sua origem; investigação causal é distinta.", "E3", "Sell III"),
    (9, "Disciplina × hábito", "Autoridade e regularidade social não se reduzem a repetição ou frequência individual.", "E3", "Durkheim, lições 2–3"),
    (10, "Autonomia × ausência de norma", "Aceitar esclarecidamente as razões sociais das normas não é inventá-las livremente à vontade.", "E3", "Durkheim, lições 7–8"),
    (11, "Ritual × rotina instrumental", "Ritual pode gerar solidariedade e símbolos coletivos; nem toda rotina instrumental produz isso.", "E3", "Collins 3"),
    (12, "I × Me (Mead)", "I é a resposta do sujeito às atitudes organizadas do grupo; Me é a dimensão incorporada dessas atitudes.", "E4", "Collins 4"),
    (13, "Significado × essência da coisa", "Significação emerge na interação e pode ser reinterpretada (Blumer).", "E4", "Collins 4"),
    (14, "Fenomenologia × etnometodologia", "Schutz: mundo vivido, tipificações e intersubjetividade; Garfinkel: produção cotidiana da inteligibilidade.", "E4", "Collins 4"),
    (15, "Tipo ideal × ideal moral", "Ferramenta analítica de acentuação e comparação, nunca prescrição normativa.", "E6", "Sell IV; Paugam 3"),
    (16, "Prenoção × hipótese", "Prenoção é evidência aparente/julgamento prévio; hipótese é construção investigável e revisável.", "E5", "Paugam 1–2"),
    (17, "Normal × inexplicável", "Normal e anômalo devem receber explicação sociológica simétrica (dupla homogeneidade).", "E5", "Lemieux, Paugam 2"),
    (18, "Neutralidade × objetivação", "Reconhecer limites e valores não torna impossível a investigação rigorosa (equidade em Aron).", "E5", "Paugam 3; Sell IV"),
    (19, "Randall Collins × Patricia Hill Collins", "São autores diferentes. A bibliografia de 2026 indica Randall Collins; Patricia Hill Collins apareceu em 2023 e subsidia D5.", "E1", "Edital 151/2026 vs DCS 027/2023"),
]

UFRN_PRIORITIES = [
    (1, "P1", "Marx, Durkheim e Weber; comparação dos três; tradição durkheimiana e moral", "Cobertura direta E3/E6; três questões durkheimianas e duas weberianas em 2023, reforçadas por Sell e Durkheim.", ["E3", "E6"], 12),
    (2, "P1", "Epistemologia, construção do objeto, tipos ideais, prenoções, causalidade e objetivação", "E5; Q3/Q4 históricas; ponte direta para Sell, Paugam e dois temas didáticos (D2 e D4).", ["E5"], 5),
    (3, "P2", "Conflito: classes, estratificação multidimensional, ideologia, organizações, Simmel/Coser", "E1 explícito; conecta Q1/Q2/Q9/Q10 e clássicos; Marx obrigatório mesmo ausente nominalmente em 2023.", ["E1"], 4),
    (4, "P2", "Racional-utilitarista: ação coletiva, troca, jogos, limites da racionalidade", "E2 explícito, capítulo inteiro de Collins; forte potencial de inversão causal (como Q7).", ["E2"], 5),
    (5, "P2", "Microinteracionismo: Mead, Blumer, Schutz, Garfinkel, Goffman", "E4 explícito; alta diferenciação por conceitos próximos, articulando E3 e Q5/Q6.", ["E4"], 4),
    (6, "P3", "Genealogias e exemplos de aplicações em Collins; teorias políticas clássicas", "Aderência aos eixos e ampliação de capacidade comparativa após consolidar mecanismos.", ["E1", "E2", "E3", "E4"], None),
    (7, "P4", "Diálogos com Giddens, Elias, Fraser, Patricia Hill Collins e diferenças", "Relevantes ao histórico de 2023 e à prova didática (D3, D5); não substituem as referências escritas.", ["E1", "E4"], None),
    (8, "P5", "Minúcias da antropologia da saúde, parentesco e etnomedicina da FACISA", "Baixa aderência direta à prova escrita atual. Estudar apenas mecanismos úteis de interpretação, sem abandonar eixos oficiais.", ["E5"], None),
]

DIDACTIC_RUBRIC = {
    "plano_de_aula": 1.0,
    "aspectos_didatico_metodologicos": 6.0,
    "recursos": 1.0,
    "arguicao": 2.0,
    "total": 10.0,
    "nota_minima": 7.0,
    "duracao_oficial_min": "45–60 minutos",
    "duracao_ensaio_alvo_min": 50,
    "aviso_avaliacao_ia": "Qualquer feedback ou pontuação gerada por IA constitui ESTIMATIVA PEDAGÓGICA de treino, NUNCA nota oficial da banca examinadora.",
}

UFRN_DIDACTIC_THEMES = [
    {
        "theme_number": 1,
        "title": "Estado e Sociedade nos clássicos e contemporâneos",
        "reusable_written_core": "Marx (Estado, classes e dominação), Durkheim (grupos intermediários, moral e regulação), Weber (monopólio legítimo da coerção, dominação legal-racional e burocracia).",
        "specific_complement": "Diálogos pertinentes com Elias (monopólio fiscal/coercitivo), Bourdieu (capital simbólico estatal), Giddens e contratualistas (Hobbes/Rousseau), sem torná-los única bibliografia.",
        "lesson_plan_template": {
            "objetivos": ["Comparar concepções de Estado em Marx, Durkheim e Weber", "Discutir formação estatal moderna em perspectiva contemporânea", "Aplicar categorias a um caso brasileiro de políticas públicas"],
            "cronograma_50min": ["0–5 min: Problematização inicial", "5–20 min: Matriz clássica (Marx, Durkheim, Weber)", "20–35 min: Diálogos contemporâneos (Elias/Bourdieu/Giddens)", "35–45 min: Estudo de caso e mediação conceitual", "45–50 min: Síntese e verificação de aprendizagem"],
            "recursos": ["Quadro comparativo estruturado", "Excertos selecionados de Sell e Weber", "Roteiro de discussão com caso empírico"],
            "avaliacao": "Questão problematizadora oral + síntese comparativa de 3 critérios.",
        },
        "script_outline": ["Abertura com pergunta geradora sobre legitimidade estatal", "Contraste Marx (classe/aparelho) vs Weber (burocracia/legitimidade) vs Durkheim (regulação/grupos intermediários)", "Transição para formação histórica do Estado-nação", "Fechamento conectando teoria e ensino de graduação"],
        "support_materials": ["Sell (2010), caps. II–V", "Collins (2009), cap. 1", "Análises históricas DCS 027/2023 Q1, Q2, Q7, Q8"],
        "arguicao_questions": [
            "Como você diferencia a explicação marxiana do Estado da análise weberiana da dominação legal-racional sem caricaturar nenhum dos dois autores?",
            "Por que escolher determinados contemporâneos (Elias, Bourdieu) em uma aula de 50 minutos para graduação?",
            "Como adaptar esta aula para turmas introdutórias versus turmas avançadas de Ciências Sociais?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
    {
        "theme_number": 2,
        "title": "Metodologia das Ciências Sociais",
        "reusable_written_core": "Paugam caps. 1–3 (ruptura com prenoções, problematização, objetivação), Sell caps. III–IV (método em Durkheim e Weber).",
        "specific_complement": "Técnicas de campo, articulação quanti-quali e leitura complementar (explicitando que Paugam caps. 4–20 requerem obtenção documental adicional).",
        "lesson_plan_template": {
            "objetivos": ["Distinguir tema social, encomenda institucional e objeto sociológico", "Apresentar a dupla homogeneidade de Lemieux", "Discutir escolha e limites dos modos de objetivação"],
            "cronograma_50min": ["0–5 min: Caso de encomenda institucional (evasão)", "5–20 min: Prenoções e construção do objeto (Paugam cap. 1)", "20–35 min: Problematização e simetria (Lemieux cap. 2)", "35–45 min: Modos de objetivação e limites (cap. 3)", "45–50 min: Síntese e exercício aplicado"],
            "recursos": ["Fluxograma Tema -> Problema -> Objeto -> Evidência", "Caso empírico universitário", "Quadro comparativo de técnicas"],
            "avaliacao": "Reformulação de um tema de senso comum em pergunta sociológica pesquisável.",
        },
        "script_outline": ["Partir de demanda real (ex.: evasão escolar)", "Mostrar por que técnica de coleta não substitui problematização", "Ilustrar simetria explicativa (normal e excepcional)", "Fechar com vigilância epistemológica"],
        "support_materials": ["Paugam (2015), Parte I (caps. 1–3)", "Sell (2010), caps. III–IV"],
        "arguicao_questions": [
            "Qual a diferença entre encomenda institucional e construção sociológica do objeto em Paugam?",
            "Como explicar a dupla homogeneidade de Cyril Lemieux com um exemplo acessível a calouros?",
            "Como articular métodos quantitativos e qualitativos sem ecletismo metodológico?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
    {
        "theme_number": 3,
        "title": "Modernidade, Agência e Estrutura",
        "reusable_written_core": "Sell caps. II–V (modernidade nos clássicos), Collins caps. 1 e 4 (conflito e microinteracionismo).",
        "specific_complement": "Giddens (dualidade da estrutura e reflexividade), Norbert Elias (figuração e interdependência), debates contemporâneos de agência.",
        "lesson_plan_template": {
            "objetivos": ["Situar o problema agência-estrutura nos clássicos", "Explicar superação de dualismos em Giddens e Elias", "Conectar microinteração e estruturas modernas"],
            "cronograma_50min": ["0–5 min: Dilema agência vs estrutura no cotidiano", "5–20 min: Clássicos e modernidade (Sell)", "20–35 min: Microinteração (Mead, Blumer, Goffman) e sínteses (Giddens, Elias)", "35–45 min: Aplicação a instituição moderna", "45–50 min: Síntese e verificação"],
            "recursos": ["Diagrama dualismo vs dualidade", "Quadro comparativo clássico-contemporâneo"],
            "avaliacao": "Análise breve de um fenômeno institucional identificando constrangimentos e agência.",
        },
        "script_outline": ["Diferenciar dualismo de dualidade da estrutura", "Articular figuração (Elias) e reflexividade (Giddens)", "Mostrar continuidades com Mead, Blumer e Goffman", "Fechar com implicações empíricas"],
        "support_materials": ["Sell (2010), cap. V", "Collins (2009), caps. 1 e 4", "Análises históricas DCS 027/2023 Q5 e Q6"],
        "arguicao_questions": [
            "Qual a diferença precisa entre dualismo e dualidade da estrutura em Giddens?",
            "Como Norbert Elias evita reificar a sociedade como sistema fechado sem cair no individualismo?",
            "Onde Goffman se situa na tensão entre ordem interacional e estruturas macrossociais?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
    {
        "theme_number": 4,
        "title": "Epistemologia e Metodologia",
        "reusable_written_core": "Durkheim (fatos sociais como coisas, causalidade), Weber (objetividade, relação com valores, tipos ideais), Paugam caps. 1–3 (Aron: equidade vs neutralidade).",
        "specific_complement": "Explicação versus compreensão, reflexividade e exemplos empíricos de investigação.",
        "lesson_plan_template": {
            "objetivos": ["Contrastar explicação causal (Durkheim) e compreensão interpretativa (Weber)", "Diferenciar neutralidade absoluta de equidade/objetivação", "Demonstrar o uso analítico do tipo ideal"],
            "cronograma_50min": ["0–5 min: O problema da objetividade nas Ciências Sociais", "5–20 min: Durkheim — ruptura com prenoções e causalidade social", "20–35 min: Weber — relevância cultural e tipos ideais", "35–45 min: Paugam/Aron — equidade e limites da objetivação", "45–50 min: Síntese crítica"],
            "recursos": ["Tabela explicação vs compreensão", "Excertos sobre tipo ideal e equidade"],
            "avaliacao": "Identificação de 3 erros epistemológicos em hipóteses de pesquisa simuladas.",
        },
        "script_outline": ["Desmontar o mito da neutralidade absoluta sem cair no relativismo", "Mostrar tipo ideal como ferramenta analítica, não ideal moral", "Articular Durkheim, Weber e Paugam/Aron"],
        "support_materials": ["Paugam (2015), caps. 1–3", "Sell (2010), caps. III–IV", "Análises históricas DCS 027/2023 Q3 e Q4"],
        "arguicao_questions": [
            "Por que Weber rejeita que a ciência empírica estabeleça fins normativos últimos?",
            "Como Raymond Aron, reconstruído por Paugam, diferencia equidade de neutralidade absoluta?",
            "Em que sentido tratar fatos sociais como 'coisas' em Durkheim é uma postura metodológica e não ontológica?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
    {
        "theme_number": 5,
        "title": "Reconhecimento, desigualdades e diversidade",
        "reusable_written_core": "Classes, estratificação multidimensional (Weber/Collins cap. 1), conflito e símbolos/fronteiras (Collins cap. 3).",
        "specific_complement": "Nancy Fraser (redistribuição e reconhecimento), Patricia Hill Collins (opressões interligadas / interseccionalidade), gênero e raça.",
        "lesson_plan_template": {
            "objetivos": ["Distinguir diferença de desigualdade social", "Articular redistribuição e reconhecimento em Nancy Fraser", "Apresentar interseccionalidade sem modelo meramente aditivo"],
            "cronograma_50min": ["0–5 min: Diferença vs desigualdade", "5–20 min: Estratificação multidimensional (Marx, Weber, Collins)", "20–35 min: Nancy Fraser e Patricia Hill Collins", "35–45 min: Análise de caso brasileiro (raça, gênero, classe)", "45–50 min: Síntese e verificação"],
            "recursos": ["Quadro redistribuição × reconhecimento", "Nota explícita distinguindo Randall Collins de Patricia Hill Collins"],
            "avaliacao": "Discussão de caso distinguindo dimensão político-econômica e cultural-simbólica.",
        },
        "script_outline": ["Separar diferença cultural de hierarquia/desigualdade", "Confrontar falsa oposição entre classe e reconhecimento (Fraser)", "Explicar constituição mútua de opressões (Patricia Hill Collins)"],
        "support_materials": ["Collins (2009), cap. 1", "Análises históricas DCS 027/2023 Q9 e Q10; FACISA Q8–Q10"],
        "arguicao_questions": [
            "Por que Nancy Fraser recusa tratar redistribuição e reconhecimento como mutuamente excludentes?",
            "Qual a crítica de Patricia Hill Collins aos modelos meramente aditivos de opressão?",
            "Como articular estratificação weberiana (classe, status, partido) com debates contemporâneos sobre diversidade?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
    {
        "theme_number": 6,
        "title": "Sociedade e Educação",
        "reusable_written_core": "Durkheim (A educação moral — lições 1–18): moral laica, espírito de disciplina, vínculo aos grupos, autonomia esclarecida, família vs escola e sanção moral.",
        "specific_complement": "Desenvolvimento histórico da escola pública, desigualdades educacionais (credenciais em Collins cap. 2) e práticas didáticas.",
        "lesson_plan_template": {
            "objetivos": ["Analisar a educação como fato social e socialização metódica", "Explicar os 3 elementos da moral laica em Durkheim", "Discutir papel específico da escola diante da família e das desigualdades"],
            "cronograma_50min": ["0–5 min: Educação como fato social", "5–20 min: Os três elementos da moral laica (lições 1–8)", "20–35 min: Família, escola e sanção não expiatória (lições 9–16)", "35–45 min: Escola, credenciais e desigualdades", "45–50 min: Síntese e verificação"],
            "recursos": ["Esquema dos 3 elementos da moral", "Quadro família × escola em Durkheim"],
            "avaliacao": "Análise de situação escolar distinguindo autoridade moral de punição arbitrária.",
        },
        "script_outline": ["Diferenciar educação moral laica de catequese religiosa", "Articular disciplina, apego ao grupo e autonomia esclarecida", "Mostrar por que Durkheim rejeita castigo corporal"],
        "support_materials": ["Durkheim, L'éducation morale (1934 FR), lições 1–18", "Análises históricas DCS 027/2023 Q11 e Q12"],
        "arguicao_questions": [
            "Como Durkheim concilia disciplina moral e autonomia da vontade sem contradição?",
            "Qual a função específica da escola pública em relação à família em A educação moral?",
            "Por que a sanção escolar em Durkheim não deve ser entendida como sofrimento expiatório?",
        ],
        "rubric": DIDACTIC_RUBRIC,
    },
]

UFRN_DOCUMENTARY_GAPS = [
    {
        "gap_code": "GAP_PAUGAM_CAPS_4_20",
        "category": "bibliografia",
        "title": "Serge Paugam — Capítulos 4 a 20 não consultados",
        "description": "O arquivo disponibilizado de A pesquisa sociológica (Vozes, 2015) cobre integralmente apenas a Parte I (capítulos 1 a 3). Os capítulos 4 a 20 (técnicas de pesquisa, métodos de análise e restituição) são conhecidos apenas pelo sumário editorial.",
        "affected_scope": ["Paugam caps. 4-20", "técnicas de pesquisa", "amostragem", "questionário", "entrevista", "observação", "arquivos", "redes", "análise estatística", "restituição"],
        "recommended_action": "Obter o texto integral dos capítulos 4 a 20 de Paugam (2015) e ingeri-lo na Biblioteca antes de gerar questões ou pedir explicações aprofundadas desses capítulos.",
    },
    {
        "gap_code": "GAP_SELL_EDICAO_2018",
        "category": "edicao",
        "title": "Carlos Eduardo Sell — Edição consultada (2010) difere da exigida (2018)",
        "description": "A obra Sociologia clássica foi consultada na 2ª edição (Vozes, 2010, ISBN 978-85-326-3905-9), enquanto o edital 151/2026 exige a edição de 2018. Não se presume equivalência literal de paginação.",
        "affected_scope": ["Sell 2018", "paginação Sell 2018"],
        "recommended_action": "Conferir eventuais revisões textuais e paginação na edição de 2018 da Editora Vozes.",
    },
    {
        "gap_code": "GAP_DURKHEIM_EDIPRO_2018",
        "category": "edicao",
        "title": "Émile Durkheim — Original francês (1934) sem equivalência de paginação com Edipro 2018",
        "description": "A educação moral foi estudada pelo original francês (Félix Alcan, 1934, 18 lições publicadas). Não houve cotejo palavra por palavra com a tradução Edipro 2018 exigida no edital.",
        "affected_scope": ["Durkheim Edipro 2018", "paginação Edipro"],
        "recommended_action": "Referenciar por número de lição e conceito; consultar a edição Edipro 2018 se necessitar de tradução específica de termos.",
    },
    {
        "gap_code": "GAP_CADERNO_076_2023",
        "category": "prova_historica",
        "title": "Caderno de prova DCS 076/2023 ausente e cadernos integrais pendentes para resolução",
        "description": "Do edital DCS 076/2023 recuperou-se apenas gabarito/ata, sem o caderno de questões (excluído das estatísticas). Além disso, as 32 análises históricas de 027/2023 e 020/2019 estão registradas como auditoria analítica, não como enunciados oficiais para resolução sem recuperação dos cadernos originais.",
        "affected_scope": ["076/2023", "caderno 076/2023", "enunciados originais 2023", "motivos oficiais de anulação"],
        "recommended_action": "Solicitar à secretaria do DCS os cadernos completos, gabaritos finais e decisões públicas de recursos das seleções anteriores.",
    },
    {
        "gap_code": "GAP_SIGRH_CALENDARIO_INSCRITOS",
        "category": "calendario_oficial",
        "title": "Número oficial de inscritos, retificações e calendário da área no SIGRH",
        "description": "A obrigatoriedade da prova escrita depende de haver mais de 12 candidatos inscritos. A contagem oficial de inscritos, comissão específica e cronograma detalhado (período previsto 25/01–28/02/2027) devem ser conferidos diretamente no SIGRH.",
        "affected_scope": ["quantidade de inscritos", "calendário oficial", "comissão examinadora", "retificações"],
        "recommended_action": "Consultar periodicamente https://sigrh.ufrn.br/publico/concursos/354/vaga/4843?previousLink=em-andamento e registrar retificações.",
    },
]


def load_ufrn_canonical_json() -> Dict[str, Any]:
    """Carrega o JSON canônico verificado (30 questões inéditas + 32 análises históricas)."""
    candidates = [
        Path(__file__).resolve().parent.parent / "data" / "ufrn_151_2026_canonical.json",
        Path(__file__).resolve().parent / "ufrn_151_2026_canonical.json",
    ]
    for path in candidates:
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
    raise FileNotFoundError(f"ufrn_151_2026_canonical.json não encontrado em {[str(c) for c in candidates]}")
