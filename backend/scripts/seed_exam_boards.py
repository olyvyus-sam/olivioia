import asyncio
import uuid
import sys
from sqlalchemy import select

sys.path.insert(0, "/app")

from app.core.database import AsyncSessionLocal
from app.models.exam import ExamBoard

BOARDS_DATA = [
    {
        "name": "LEGALLE CONCURSOS",
        "description": "Banca organizadora de concursos públicos no RS, SC, PR e âmbito regional/federal, com destaque para fundações estaduais (ex: Fundação Liberato), municípios e magistério.",
        "historical_tendencies": {
            "estilo_enunciado": "Assertivas em algarismos romanos (I, II, III) com julgamento de veracidade e preenchimento de lacunas",
            "comando_padrao": "Está(ão) CORRETA(S) / Está(ão) INCORRETA(S) / Assinale a alternativa CORRETA em caixa alta",
            "alternativas": "5 alternativas (A, B, C, D, E) com gabarito unívoco",
            "legislacao": "Forte apego à literalidade dos artigos e incisos, com inversão de prazos, competências e requisitos",
            "conhecimentos_especificos": "Foco em autores clássicos e contemporâneos (Marx, Weber, Durkheim, Bourdieu, Paulo Freire, Saviani), relações de poder, educação e estratificação social",
            "distratores": "Troca de conceitos teóricos entre autores, generalizações indevidas e senso comum",
        },
    },
    {
        "name": "VUNESP",
        "description": "Fundação para o Vestibular da Universidade Estadual Paulista. Banca com forte presença em tribunais, polícias e prefeituras em SP e outras regiões.",
        "historical_tendencies": {
            "estilo_enunciado": "Direto, objetivo e claro, com situações hipotéticas simples",
            "comando_padrao": "Assinale a alternativa que está em conformidade com a lei...",
            "alternativas": "5 alternativas (A, B, C, D, E)",
            "legislacao": "Literalidade absoluta da letra da lei (letra fria da lei)",
            "distratores": "Substituição pontual de prazos e palavras-chave legais",
        },
    },
    {
        "name": "CEBRASPE",
        "description": "Centro Brasileiro de Pesquisa em Avaliação e Seleção e de Promoção de Eventos (antigo CESPE/UnB). Referência nacional em certames federais e de alta complexidade.",
        "historical_tendencies": {
            "estilo_enunciado": "Itens conceituais contextualizados para julgamento de Certo ou Errado",
            "comando_padrao": "Julgue o item a seguir à luz da legislação e da jurisprudência dominante...",
            "alternativas": "Certo / Errado (ou 5 alternativas quando solicitado)",
            "legislacao": "Jurisprudência vinculante (STF/STJ), doutrina majoritária e pegadinhas com palavras generalistas ('sempre', 'nunca', 'exclusivamente')",
            "distratores": "Nuances conceituais e interpretação extensiva indevida",
        },
    },
    {
        "name": "FGV",
        "description": "Fundação Getulio Vargas. Notória pela sofisticação de seus estudos de caso e complexidade interpretativa.",
        "historical_tendencies": {
            "estilo_enunciado": "Casos práticos extensos, simulação de dilemas profissionais e situações-problema",
            "comando_padrao": "Diante da situação hipotética narrada, assinale a opção correta...",
            "alternativas": "5 alternativas (A, B, C, D, E)",
            "legislacao": "Aplicação da teoria e da norma jurídica ao caso concreto",
            "distratores": "Muito próximos entre si, com alternativas verossímeis e sutis",
        },
    },
    {
        "name": "FCC",
        "description": "Fundação Carlos Chagas. Tradicional em tribunais de justiça, TRTs, TREs e defensorias.",
        "historical_tendencies": {
            "estilo_enunciado": "Enunciados delimitados com situações hipotéticas objetivas",
            "comando_padrao": "Nos termos da legislação vigente e das súmulas aplicáveis...",
            "alternativas": "5 alternativas (A, B, C, D, E)",
            "legislacao": "Combinação entre literalidade da lei e súmulas dos tribunais superiores",
            "distratores": "Troca de súmulas ou divergências jurisprudenciais superadas",
        },
    },
]

async def seed_boards():
    async with AsyncSessionLocal() as session:
        for b_data in BOARDS_DATA:
            stmt = select(ExamBoard).where(ExamBoard.name == b_data["name"])
            res = await session.execute(stmt)
            board = res.scalar_one_or_none()
            if not board:
                board = ExamBoard(
                    id=uuid.uuid4(),
                    name=b_data["name"],
                    description=b_data["description"],
                    historical_tendencies=b_data["historical_tendencies"],
                )
                session.add(board)
                print(f"✅ Inserida banca {b_data['name']}")
            else:
                board.description = b_data["description"]
                board.historical_tendencies = b_data["historical_tendencies"]
                print(f"🔄 Atualizada banca {b_data['name']}")
        await session.commit()
        print("🎯 Todas as bancas examinadoras sincronizadas com sucesso!")

if __name__ == "__main__":
    asyncio.run(seed_boards())
