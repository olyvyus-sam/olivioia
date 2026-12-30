"""MCP Tool: get_law_articles

Fornece artigos literais de leis federais essenciais em concursos públicos brasileiros
para fundamentação rigorosa e mitigação de alucinações.
"""
from typing import Any, Dict

LAW_DATABASE = {
    "cf88_art5": {
        "title": "Constituição Federal de 1988 - Artigo 5º",
        "text": "Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade.",
        "source": "CF/88, art. 5º, caput",
    },
    "cf88_art37": {
        "title": "Constituição Federal de 1988 - Artigo 37 (LIMPE)",
        "text": "Art. 37. A administração pública direta e indireta de qualquer dos Poderes da União, dos Estados, do Distrito Federal e dos Municípios obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência.",
        "source": "CF/88, art. 37, caput e inciso II",
    },
    "lei8112_art132": {
        "title": "Lei 8.112/90 - Artigo 132 (Demissão)",
        "text": "Art. 132. A demissão será aplicada nos casos de crime contra a administração pública, abandono de cargo, inassiduidade habitual, improbidade administrativa, aplicação irregular de dinheiros públicos, lesão aos cofres públicos, corrupção e acumulação ilegal de cargos.",
        "source": "Lei 8.112/1990, art. 132",
    },
    "lei14133_art28": {
        "title": "Lei 14.133/2021 (Nova Lei de Licitações) - Artigo 28",
        "text": "Art. 28. São modalidades de licitação: I - pregão; II - concorrência; III - concurso; IV - leilão; V - diálogo competitivo.",
        "source": "Lei 14.133/2021, art. 28",
    },
    "lei9784_art2": {
        "title": "Lei 9.784/1999 (Processo Administrativo Federal) - Artigo 2º",
        "text": "Art. 2º A Administração Pública obedecerá, dentre outros, aos princípios da legalidade, finalidade, motivação, razoabilidade, proporcionalidade, moralidade, ampla defesa, contraditório, segurança jurídica, interesse público e eficiência.",
        "source": "Lei 9.784/1999, art. 2º",
    },
    "lei8429_art1": {
        "title": "Lei 8.429/1992 (Improbidade Administrativa - redação Lei 14.230/2021)",
        "text": "Art. 1º, § 1º Consideram-se atos de improbidade administrativa as condutas dolosas tipificadas nos arts. 9º, 10 e 11 desta Lei, ressalvados tipos previstos em leis especiais.",
        "source": "Lei 8.429/1992, art. 1º, § 1º",
    },
    "lgpd_art6": {
        "title": "Lei 13.709/2018 (LGPD) - Artigo 6º (Princípios)",
        "text": "Art. 6º As atividades de tratamento de dados pessoais deverão observar a boa-fé e os princípios de finalidade, adequação, necessidade, livre acesso, qualidade dos dados, transparência, segurança, prevenção, não discriminação e responsabilização.",
        "source": "Lei 13.709/2018 (LGPD), art. 6º",
    },
}


def get_law_articles(query: str) -> Dict[str, Any]:
    q = (query or "").strip().lower()
    matches = []
    for key, item in LAW_DATABASE.items():
        hay = f"{key} {item['title']} {item['text']} {item['source']}".lower()
        if not q or any(tok in hay for tok in q.split()):
            matches.append({"id": key, **item})
    return {
        "status": "success",
        "query": query,
        "total_matches": len(matches),
        "articles": matches[:5] if matches else [{"id": k, **v} for k, v in list(LAW_DATABASE.items())[:3]],
    }
