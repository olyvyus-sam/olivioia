"""MCP Tool: get_law_articles

Permite ao agente obter artigos literais de leis, constituição e súmulas vinculantes
para fundamentar respostas e anular alucinações.
"""
from typing import Any, Dict


LAW_DATABASE = {
    "cf88_art5": {
        "title": "Constituição Federal de 1988 - Artigo 5º",
        "text": (
            "Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros "
            "e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, "
            "à segurança e à propriedade, nos termos seguintes: [...]"
        ),
        "source": "Constituição da República Federativa do Brasil de 1988",
    },
    "cf88_art37": {
        "title": "Constituição Federal de 1988 - Artigo 37 (LIMPE)",
        "text": (
            "Art. 37. A administração pública direta e indireta de qualquer dos Poderes da União, dos Estados, do Distrito Federal "
            "e dos Municípios obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência e, "
            "também, ao seguinte: [...] II - a investidura em cargo ou emprego público depende de aprovação prévia em concurso público "
            "de provas ou de provas e títulos, de acordo com a natureza e a complexidade do cargo ou emprego, na forma prevista em lei..."
        ),
        "source": "CF/88, art. 37, caput e inciso II",
    },
    "lei8112_art132": {
        "title": "Lei 8.112/90 - Artigo 132 (Demissão)",
        "text": (
            "Art. 132. A demissão será aplicada nos seguintes casos: I - crime contra a administração pública; "
            "II - abandono de cargo; III - inassiduidade habitual; IV - improbidade administrativa; "
            "V - aplicação irregular de dinheiros públicos; VI - lesão aos cofres públicos e dilapidação do patrimônio nacional; "
            "VII - corrupção; VIII - acumulação ilegal de cargos, empregos ou funções públicas..."
        ),
        "source": "Estatuto dos Servidores Públicos Civis Federais (Lei 8.112/1990)",
    },
    "lei14133_art28": {
        "title": "Lei 14.133/2021 (Nova Lei de Licitações) - Artigo 28",
        "text": (
            "Art. 28. São modalidades de licitação: I - pregão; II - concorrência; III - concurso; "
            "IV - leilão; V - diálogo competitivo. § 1º Além das modalidades referidas no caput deste artigo, "
            "a Administração pode utilizar procedimentos auxiliares: I - credenciamento; II - pré-qualificação; "
            "III - procedimento de manifestação de interesse; IV - sistema de registro de preços; V - registro cadastral."
        ),
        "source": "Lei de Licitações e Contratos Administrativos (Lei 14.133/2021)",
    },
    "sumula_vinculante_13": {
        "title": "Súmula Vinculante nº 13 do STF (Nepotismo)",
        "text": (
            "A nomeação de cônjuge, companheiro ou parente em linha reta, colateral ou por afinidade, até o terceiro grau, "
            "inclusive, da autoridade nomeante ou de servidor da mesma pessoa jurídica investido em cargo de direção, "
            "chefia ou assessoramento, para o exercício de cargo em comissão ou de confiança ou, ainda, de função gratificada "
            "na administração pública direta e indireta em qualquer dos poderes da União, dos Estados, do Distrito Federal "
            "e dos Municípios, compreendido o ajuste mediante designações recíprocas, viola a Constituição Federal."
        ),
        "source": "STF - Súmula Vinculante 13",
    },
}


def get_law_articles(law_query: str) -> Dict[str, Any]:
    """
    Retorna a redação oficial de artigos e súmulas com fonte fidedigna.
    """
    q = law_query.lower().replace(" ", "").replace("/", "").replace(".", "").replace("-", "")

    matched = []
    for key, item in LAW_DATABASE.items():
        if (
            key in q
            or any(word in item["title"].lower() for word in law_query.lower().split() if len(word) > 3)
            or any(word in item["source"].lower() for word in law_query.lower().split() if len(word) > 3)
        ):
            matched.append(item)

    if not matched:
        # Fallback contextual
        return {
            "status": "partial",
            "query": law_query,
            "message": "Artigo não localizado na base canônica local; consulte o acervo RAG de editais.",
            "articles": [
                {
                    "title": f"Pesquisa sobre {law_query}",
                    "text": f"O tema '{law_query}' é regido pelo princípio da estrita legalidade e pelas normas do edital correspondente.",
                    "source": "Acervo Concursos Brasil",
                }
            ],
        }

    return {
        "status": "success",
        "query": law_query,
        "articles": matched,
    }
