from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import content_access as access
from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard, FlashcardStateEnum
from app.models.lei_seca import LegalArticle, LegalNorm, UserArticleProgress
from app.models.user import User

router = APIRouter()


class ArticleProgressPayload(BaseModel):
    is_read: Optional[bool] = None
    note: Optional[str] = None


CORE_LAWS_SEED = [
    {
        "slug": "cf-1988",
        "title": "Constituição da República Federativa do Brasil de 1988 (Artigos-Chave)",
        "short_name": "CF/88",
        "norm_number": "Constituição Federal",
        "category": "Direito Constitucional",
        "sphere": "Federal",
        "year": 1988,
        "official_url": "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm",
        "description": "Principais dispositivos constitucionais cobrados em provas de concursos públicos (Princípios Fundamentais, Direitos e Garantias, Administração Pública e Segurança).",
        "articles": [
            ("Art. 1º", "Título I — Dos Princípios Fundamentais", "A República Federativa do Brasil, formada pela união indissolúvel dos Estados e Municípios e do Distrito Federal, constitui-se em Estado Democrático de Direito e tem como fundamentos: I - a soberania; II - a cidadania; III - a dignidade da pessoa humana; IV - os valores sociais do trabalho e da livre iniciativa; V - o pluralismo político. Parágrafo único. Todo o poder emana do povo, que o exerce por meio de representantes eleitos ou diretamente, nos termos desta Constituição.", "Altíssima"),
            ("Art. 2º", "Título I — Dos Princípios Fundamentais", "São Poderes da União, independentes e harmônicos entre si, o Legislativo, o Executivo e o Judiciário.", "Alta"),
            ("Art. 3º", "Título I — Dos Princípios Fundamentais", "Constituem objetivos fundamentais da República Federativa do Brasil: I - construir uma sociedade livre, justa e solidária; II - garantir o desenvolvimento nacional; III - erradicar a pobreza e a marginalização e reduzir as desigualdades sociais e regionais; IV - promover o bem de todos, sem preconceitos de origem, raça, sexo, cor, idade e quaisquer outras formas de discriminação.", "Altíssima"),
            ("Art. 4º", "Título I — Dos Princípios Fundamentais", "A República Federativa do Brasil rege-se nas suas relações internacionais pelos seguintes princípios: I - independência nacional; II - prevalência dos direitos humanos; III - autodeterminação dos povos; IV - não-intervenção; V - igualdade entre os Estados; VI - defesa da paz; VII - solução pacífica dos conflitos; VIII - repúdio ao terrorismo e ao racismo; IX - cooperação entre os povos para o progresso da humanidade; X - concessão de asilo político.", "Altíssima"),
            ("Art. 5º (caput e §§ 1º a 3º)", "Título II — Dos Direitos e Garantias Fundamentais", "Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade. § 1º As normas definidoras dos direitos e garantias fundamentais têm aplicação imediata. § 2º Os direitos e garantias expressos nesta Constituição não excluem outros decorrentes do regime e dos princípios por ela adotados, ou dos tratados internacionais em que a República Federativa do Brasil seja parte. § 3º Os tratados e convenções internacionais sobre direitos humanos que forem aprovados, em cada Casa do Congresso Nacional, em dois turnos, por três quintos dos votos dos respectivos membros, serão equivalentes às emendas constitucionais.", "Altíssima"),
            ("Art. 37 (caput e incisos I a III)", "Título III — Da Administração Pública", "A administração pública direta e indireta de qualquer dos Poderes da União, dos Estados, do Distrito Federal e dos Municípios obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência e, também, ao seguinte: I - os cargos, empregos e funções públicas são acessíveis aos brasileiros que preencham os requisitos estabelecidos em lei, assim como aos estrangeiros, na forma da lei; II - a investidura em cargo ou emprego público depende de aprovação prévia em concurso público de provas ou de provas e títulos, de acordo com a natureza e a complexidade do cargo ou emprego, na forma prevista em lei, ressalvadas as nomeações para cargo em comissão declarado em lei de livre nomeação e exoneração; III - o prazo de validade do concurso público será de até dois anos, prorrogável uma vez, por igual período.", "Altíssima"),
            ("Art. 37, § 6º", "Título III — Responsabilidade Civil do Estado", "As pessoas jurídicas de direito público e as de direito privado prestadoras de serviços públicos responderão pelos danos que seus agentes, nessa qualidade, causarem a terceiros, assegurado o direito de regresso contra o responsável nos casos de dolo ou culpa.", "Altíssima"),
            ("Art. 41", "Título III — Dos Servidores Públicos (Estabilidade)", "São estáveis após três anos de efetivo exercício os servidores nomeados para cargo de provimento efetivo em virtude de concurso público. § 1º O servidor público estável só perderá o cargo: I - em virtude de sentença judicial transitada em julgado; II - mediante processo administrativo em que lhe seja assegurada ampla defesa; III - mediante procedimento de avaliação periódica de desempenho, na forma de lei complementar, assegurada ampla defesa.", "Altíssima"),
            ("Art. 144", "Título V — Da Segurança Pública", "A segurança pública, dever do Estado, direito e responsabilidade de todos, é exercida para a preservação da ordem pública e da incolumidade das pessoas e do patrimônio, através dos seguintes órgãos: I - polícia federal; II - polícia rodoviária federal; III - polícia ferroviária federal; IV - polícias civis; V - polícias militares e corpos de bombeiros militares; VI - polícias penais federal, estaduais e distrital.", "Altíssima"),
        ],
    },
    {
        "slug": "lei-8112-1990",
        "title": "Lei nº 8.112/1990 — Regime Jurídico dos Servidores Públicos Civis da União",
        "short_name": "Lei 8.112/90",
        "norm_number": "Lei nº 8.112/1990",
        "category": "Direito Administrativo",
        "sphere": "Federal",
        "year": 1990,
        "official_url": "https://www.planalto.gov.br/ccivil_03/leis/l8112cons.htm",
        "description": "Estatuto dos Servidores Públicos Federais: formas de provimento, posse e exercício, estabilidade, vacância, deveres, proibições e PAD.",
        "articles": [
            ("Art. 8º", "Do Provimento", "São formas de provimento de cargo público: I - nomeação; II - promoção; V - readaptação; VI - reversão; VII - aproveitamento; VIII - reintegração; IX - recondução.", "Altíssima"),
            ("Art. 13", "Da Posse e do Exercício", "A posse dar-se-á pela assinatura do respectivo termo. § 1º A posse ocorrerá no prazo de trinta dias contados da publicação do ato de provimento. § 6º Será tornado sem efeito o ato de provimento se a posse não ocorrer no prazo previsto no § 1º deste artigo.", "Altíssima"),
            ("Art. 15", "Da Posse e do Exercício", "Exercício é o efetivo desempenho das atribuições do cargo público ou da função de confiança. § 1º É de quinze dias o prazo para o servidor empossado em cargo público entrar em exercício, contados da data da posse. § 2º O servidor será exonerado do cargo ou será tornado sem efeito o ato de sua designação para função de confiança, se não entrar em exercício nos prazos previstos neste artigo.", "Altíssima"),
            ("Art. 33", "Da Vacância", "A vacância do cargo público decorrerá de: I - exoneração; II - demissão; III - promoção; VI - readaptação; VII - aposentadoria; VIII - posse em outro cargo inacumulável; IX - falecimento.", "Altíssima"),
            ("Art. 127", "Das Penalidades", "São penalidades disciplinares: I - advertência; II - suspensão; III - demissão; IV - cassação de aposentadoria ou disponibilidade; V - destituição de cargo em comissão; VI - destituição de função comissionada.", "Altíssima"),
            ("Art. 142", "Da Prescrição Disciplinar", "A ação disciplinar prescreverá: I - em 5 (cinco) anos, quanto às infrações puníveis com demissão, cassação de aposentadoria ou disponibilidade e destituição de cargo em comissão; II - em 2 (dois) anos, quanto à suspensão; III - em 180 (cento e oitenta) dias, quanto à advertência.", "Altíssima"),
        ],
    },
    {
        "slug": "lei-14133-2021",
        "title": "Lei nº 14.133/2021 — Nova Lei de Licitações e Contratos Administrativos",
        "short_name": "Lei 14.133/21",
        "norm_number": "Lei nº 14.133/2021",
        "category": "Direito Administrativo",
        "sphere": "Federal",
        "year": 2021,
        "official_url": "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
        "description": "Marco legal das contratações públicas: princípios, modalidades (incluindo Diálogo Competitivo), dispensa, inexigibilidade e sanções.",
        "articles": [
            ("Art. 5º", "Dos Princípios", "Na aplicação desta Lei, serão observados os princípios da legalidade, da impessoalidade, da moralidade, da publicidade, da eficiência, do interesse público, da probidade administrativa, da igualdade, do planejamento, da transparência, da eficácia, da segregação de funções, da motivação, da vinculação ao edital, do julgamento objetivo, da segurança jurídica, da razoabilidade, da competitividade, da proporcionalidade, da celeridade, da economicidade e do desenvolvimento nacional sustentável.", "Altíssima"),
            ("Art. 28", "Das Modalidades de Licitação", "São modalidades de licitação: I - pregão; II - concorrência; III - concurso; IV - leilão; V - diálogo competitivo. § 2º É vedada a criação de outras modalidades de licitação ou, ainda, a combinação daquelas referidas no caput deste artigo.", "Altíssima"),
            ("Art. 33", "Dos Critérios de Julgamento", "O julgamento das propostas será realizado de acordo com os seguintes critérios: I - menor preço; II - maior desconto; III - melhor técnica ou conteúdo artístico; IV - técnica e preço; V - maior lance, no caso de leilão; VI - maior retorno econômico.", "Alta"),
            ("Art. 74", "Da Inexigibilidade de Licitação", "É inexigível a licitação quando inviável a competição, em especial nos casos de: I - aquisição de materiais, de equipamentos ou de gêneros ou contratação de serviços que só possam ser fornecidos por produtor, empresa ou representante comercial exclusivos; II - contratação de profissional do setor artístico, diretamente ou por meio de empresário exclusivo, desde que consagrado pela crítica especializada ou pela opinião pública; III - contratação de serviços técnicos especializados de natureza predominantemente intelectual com profissionais ou empresas de notória especialização.", "Altíssima"),
            ("Art. 156", "Das Infrações e Sanções Administrativas", "Serão aplicadas ao responsável pelas infrações administrativas previstas nesta Lei as seguintes sanções: I - advertência; II - multa; III - impedimento de licitar e contratar; IV - declaração de inidoneidade para licitar ou contratar.", "Alta"),
        ],
    },
    {
        "slug": "lei-9784-1999",
        "title": "Lei nº 9.784/1999 — Processo Administrativo Federal",
        "short_name": "Lei 9.784/99",
        "norm_number": "Lei nº 9.784/1999",
        "category": "Direito Administrativo",
        "sphere": "Federal",
        "year": 1999,
        "official_url": "https://www.planalto.gov.br/ccivil_03/leis/l9784.htm",
        "description": "Normas básicas sobre o processo administrativo no âmbito da Administração Federal direta e indireta.",
        "articles": [
            ("Art. 2º", "Dos Princípios", "A Administração Pública obedecerá, dentre outros, aos princípios da legalidade, finalidade, motivação, razoabilidade, proporcionalidade, moralidade, ampla defesa, contraditório, segurança jurídica, interesse público e eficiência.", "Altíssima"),
            ("Art. 13", "Da Competência (Atos Indelegáveis)", "Não podem ser objeto de delegação: I - a edição de atos de caráter normativo; II - a decisão de recursos administrativos; III - as matérias de competência exclusiva do órgão ou autoridade.", "Altíssima"),
            ("Art. 53", "Da Anulação, Revogação e Convalidação", "A Administração deve anular seus próprios atos, quando eivados de vício de legalidade, e pode revogá-los por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos.", "Altíssima"),
            ("Art. 54", "Decadência Administrativa", "O direito da Administração de anular os atos administrativos de que decorram efeitos favoráveis para os destinatários decai em cinco anos, contados da data em que foram praticados, salvo comprovada má-fé.", "Altíssima"),
        ],
    },
    {
        "slug": "lei-8429-1992",
        "title": "Lei nº 8.429/1992 — Improbidade Administrativa (Atualizada Lei 14.230/21)",
        "short_name": "LIA (8.429/92)",
        "norm_number": "Lei nº 8.429/1992",
        "category": "Direito Administrativo",
        "sphere": "Federal",
        "year": 1992,
        "official_url": "https://www.planalto.gov.br/ccivil_03/leis/l8429.htm",
        "description": "Sanções aplicáveis em virtude da prática de atos de improbidade administrativa (exigência de dolo, tipos e prescrição).",
        "articles": [
            ("Art. 1º, §§ 1º e 2º", "Disposições Gerais (Exigência de Dolo)", "Consideram-se atos de improbidade administrativa as condutas dolosas tipificadas nos arts. 9º, 10 e 11 desta Lei, ressalvados tipos previstos em leis especiais. § 2º Considera-se dolo a vontade livre e consciente de alcançar o resultado ilícito tipificado nos arts. 9º, 10 e 11 desta Lei, não bastando a voluntariedade do agente.", "Altíssima"),
            ("Art. 23", "Da Prescrição", "A ação para a aplicação das sanções previstas nesta Lei prescreve em 8 (oito) anos, contados a partir da ocorrência do fato ou, no caso de infrações permanentes, do dia em que cessou a permanência.", "Altíssima"),
        ],
    },
    {
        "slug": "lei-13709-2018",
        "title": "Lei nº 13.709/2018 — Lei Geral de Proteção de Dados Pessoais (LGPD)",
        "short_name": "LGPD",
        "norm_number": "Lei nº 13.709/2018",
        "category": "Legislação Especial / TI",
        "sphere": "Federal",
        "year": 2018,
        "official_url": "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm",
        "description": "Regras sobre tratamento de dados pessoais, dados sensíveis, princípios, direitos do titular e sanções administrativas.",
        "articles": [
            ("Art. 5º, I e II", "Conceitos (Dado Pessoal e Sensível)", "I - dado pessoal: informação relacionada a pessoa natural identificada ou identificável; II - dado pessoal sensível: dado pessoal sobre origem racial ou étnica, convicção religiosa, opinião política, filiação a sindicato ou a organização de caráter religioso, filosófico ou político, dado referente à saúde ou à vida sexual, dado genético ou biométrico, quando vinculado a uma pessoa natural.", "Altíssima"),
            ("Art. 6º", "Dos Princípios da LGPD", "As atividades de tratamento de dados pessoais deverão observar a boa-fé e os seguintes princípios: I - finalidade; II - adequação; III - necessidade; IV - livre acesso; V - qualidade dos dados; VI - transparência; VII - segurança; VIII - prevenção; IX - não discriminação; X - responsabilização e prestação de contas.", "Altíssima"),
            ("Art. 18", "Direitos do Titular", "O titular dos dados pessoais tem direito a obter do controlador, em relação aos dados do titular por ele tratados, a qualquer momento e mediante requisição: I - confirmação da existência de tratamento; II - acesso aos dados; III - correção de dados incompletos, inexatos ou desatualizados; IV - anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade; V - portabilidade dos dados.", "Alta"),
        ],
    },
    {
        "slug": "lei-11340-2006",
        "title": "Lei nº 11.340/2006 — Lei Maria da Penha",
        "short_name": "Maria da Penha",
        "norm_number": "Lei nº 11.340/2006",
        "category": "Legislação Especial / Penal",
        "sphere": "Federal",
        "year": 2006,
        "official_url": "https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11340.htm",
        "description": "Mecanismos para coibir a violência doméstica e familiar contra a mulher, formas de violência e medidas protetivas de urgência.",
        "articles": [
            ("Art. 5º", "Configuração da Violência Doméstica", "Para os efeitos desta Lei, configura violência doméstica e familiar contra a mulher qualquer ação ou omissão baseada no gênero que lhe cause morte, lesão, sofrimento físico, sexual ou psicológico e dano moral ou patrimonial: I - no âmbito da unidade doméstica; II - no âmbito da família; III - em qualquer relação íntima de afeto, na qual o agressor conviva ou tenha convivido com a ofendida, independentemente de coabitação.", "Altíssima"),
            ("Art. 7º", "Formas de Violência", "São formas de violência doméstica e familiar contra a mulher, entre outras: I - a violência física; II - a violência psicológica; III - a violência sexual; IV - a violência patrimonial; V - a violência moral.", "Altíssima"),
            ("Art. 12-C", "Afastamento Imediato do Lar", "Verificada a existência de risco atual ou iminente à vida ou à integridade física ou psicológica da mulher em situação de violência doméstica e familiar, ou de seus dependentes, o agressor será imediatamente afastado do lar, domicílio ou local de convivência com a ofendida: I - pela autoridade judicial; II - pelo delegado de polícia, quando o Município não for sede de comarca; ou III - pelo policial, quando o Município não for sede de comarca e não houver delegado disponível no momento da denúncia.", "Altíssima"),
        ],
    },
]


async def ensure_core_laws_seeded(db: AsyncSession) -> None:
    count_res = await db.execute(select(func.count(LegalNorm.id)))
    if (count_res.scalar() or 0) > 0:
        return
    for law in CORE_LAWS_SEED:
        norm = LegalNorm(
            slug=law["slug"],
            title=law["title"],
            short_name=law["short_name"],
            norm_number=law["norm_number"],
            category=law["category"],
            sphere=law["sphere"],
            year=law["year"],
            official_url=law["official_url"],
            description=law["description"],
        )
        db.add(norm)
        await db.flush()
        for idx, (art_num, chapter, text, rel) in enumerate(law["articles"]):
            db.add(
                LegalArticle(
                    norm_id=norm.id,
                    article_number=art_num,
                    chapter_title=chapter,
                    text=text,
                    order_index=idx,
                    exam_relevance=rel,
                )
            )
    await db.commit()


@router.get("/norms")
async def list_legal_norms(
    q: Optional[str] = Query(None, description="Busca por nome, número ou texto de artigo"),
    category: Optional[str] = Query(None),
    sphere: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    await ensure_core_laws_seeded(db)

    stmt = select(LegalNorm).order_by(LegalNorm.year.asc(), LegalNorm.short_name.asc())
    if category and category != "Todas":
        stmt = stmt.where(LegalNorm.category == category)
    if sphere and sphere != "Todas":
        stmt = stmt.where(LegalNorm.sphere == sphere)

    res = await db.execute(stmt)
    norms = res.scalars().all()

    out = []
    q_lower = q.strip().lower() if q else None

    for norm in norms:
        art_res = await db.execute(select(LegalArticle).where(LegalArticle.norm_id == norm.id))
        articles = art_res.scalars().all()
        article_ids = [a.id for a in articles]

        if q_lower:
            in_norm = (
                q_lower in norm.title.lower()
                or q_lower in norm.short_name.lower()
                or q_lower in norm.norm_number.lower()
                or (norm.description and q_lower in norm.description.lower())
            )
            in_art = any(
                q_lower in a.text.lower() or q_lower in a.article_number.lower()
                for a in articles
            )
            if not (in_norm or in_art):
                continue

        read_count = 0
        notes_count = 0
        if article_ids:
            prog_res = await db.execute(
                select(UserArticleProgress).where(
                    UserArticleProgress.user_id == current_user.id,
                    UserArticleProgress.article_id.in_(article_ids),
                )
            )
            progs = prog_res.scalars().all()
            read_count = sum(1 for p in progs if p.is_read)
            notes_count = sum(1 for p in progs if p.note and p.note.strip())

        total = len(articles)
        out.append(
            {
                "id": str(norm.id),
                "slug": norm.slug,
                "title": norm.title,
                "short_name": norm.short_name,
                "norm_number": norm.norm_number,
                "category": norm.category,
                "sphere": norm.sphere,
                "year": norm.year,
                "official_url": norm.official_url,
                "description": norm.description,
                "total_articles": total,
                "read_articles": read_count,
                "notes_count": notes_count,
                "progress_pct": round((read_count / total) * 100, 1) if total > 0 else 0.0,
            }
        )

    return out


@router.get("/norms/{norm_id}")
async def get_legal_norm_detail(
    norm_id: UUID,
    q: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    await ensure_core_laws_seeded(db)
    norm_res = await db.execute(select(LegalNorm).where(LegalNorm.id == norm_id))
    norm = norm_res.scalar_one_or_none()
    if not norm:
        raise HTTPException(status_code=404, detail="Norma legal não encontrada.")

    art_res = await db.execute(
        select(LegalArticle)
        .where(LegalArticle.norm_id == norm.id)
        .order_by(LegalArticle.order_index.asc())
    )
    articles = art_res.scalars().all()
    article_ids = [a.id for a in articles]

    prog_map = {}
    if article_ids:
        prog_res = await db.execute(
            select(UserArticleProgress).where(
                UserArticleProgress.user_id == current_user.id,
                UserArticleProgress.article_id.in_(article_ids),
            )
        )
        for p in prog_res.scalars().all():
            prog_map[p.article_id] = p

    q_lower = q.strip().lower() if q else None
    serialized_articles = []
    for a in articles:
        if (
            q_lower
            and q_lower not in a.text.lower()
            and q_lower not in a.article_number.lower()
            and (not a.chapter_title or q_lower not in a.chapter_title.lower())
        ):
            continue
        p = prog_map.get(a.id)
        serialized_articles.append(
            {
                "id": str(a.id),
                "article_number": a.article_number,
                "chapter_title": a.chapter_title,
                "text": a.text,
                "exam_relevance": a.exam_relevance,
                "is_read": bool(p.is_read) if p else False,
                "note": p.note if p else "",
            }
        )

    read_total = sum(1 for a in articles if prog_map.get(a.id) and prog_map[a.id].is_read)
    total = len(articles)
    return {
        "id": str(norm.id),
        "slug": norm.slug,
        "title": norm.title,
        "short_name": norm.short_name,
        "norm_number": norm.norm_number,
        "category": norm.category,
        "sphere": norm.sphere,
        "year": norm.year,
        "official_url": norm.official_url,
        "description": norm.description,
        "total_articles": total,
        "read_articles": read_total,
        "progress_pct": round((read_total / total) * 100, 1) if total > 0 else 0.0,
        "articles": serialized_articles,
    }


@router.post("/articles/{article_id}/progress")
async def update_article_progress(
    article_id: UUID,
    payload: ArticleProgressPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    art_res = await db.execute(select(LegalArticle).where(LegalArticle.id == article_id))
    art = art_res.scalar_one_or_none()
    if not art:
        raise HTTPException(status_code=404, detail="Artigo não encontrado.")

    prog_res = await db.execute(
        select(UserArticleProgress).where(
            UserArticleProgress.user_id == current_user.id,
            UserArticleProgress.article_id == article_id,
        )
    )
    prog = prog_res.scalar_one_or_none()
    if not prog:
        prog = UserArticleProgress(
            user_id=current_user.id,
            article_id=article_id,
            is_read=bool(payload.is_read) if payload.is_read is not None else False,
            note=payload.note,
        )
        db.add(prog)
    else:
        if payload.is_read is not None:
            prog.is_read = payload.is_read
        if payload.note is not None:
            prog.note = payload.note

    await db.commit()
    await db.refresh(prog)
    return {"article_id": str(article_id), "is_read": prog.is_read, "note": prog.note or ""}


@router.post("/articles/{article_id}/to-flashcard", status_code=status.HTTP_201_CREATED)
async def convert_article_to_flashcard(
    article_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Diferencial OLIVIO: converte instantaneamente um artigo do Vade Mecum em Flashcard FSRS."""
    from app.services.entitlement_service import entitlement_service
    await entitlement_service.enforce_feature(db, current_user, "vade_mecum_to_flashcard")

    art_res = await db.execute(
        select(LegalArticle, LegalNorm)
        .join(LegalNorm, LegalArticle.norm_id == LegalNorm.id)
        .where(LegalArticle.id == article_id)
    )
    row = art_res.first()
    if not row:
        raise HTTPException(status_code=404, detail="Artigo não encontrado.")
    article, norm = row

    source_ref = f"Vade Mecum • {norm.short_name} — {article.article_number}"
    front = f"O que dispõe o {article.article_number} da {norm.short_name} ({article.chapter_title or norm.category})?"
    back = article.text

    existing = await db.execute(
        select(Flashcard).where(
            Flashcard.user_id == current_user.id,
            Flashcard.source_reference == source_ref,
        )
    )
    if existing.scalar_one_or_none():
        return {
            "created": False,
            "message": "Este artigo já está nos seus Flashcards.",
            "source_reference": source_ref,
        }

    card = Flashcard(
        user_id=current_user.id,
        artifact_origin="free_generated",
        front=front,
        back=back,
        source_reference=source_ref[:255],
        state=FlashcardStateEnum.NEW,
    )
    db.add(card)
    await db.commit()
    await db.refresh(card)
    return {
        "created": True,
        "flashcard_id": str(card.id),
        "message": f"Flashcard criado a partir de {norm.short_name} ({article.article_number})!",
        "source_reference": source_ref,
    }


class ImportLegalNormPayload(BaseModel):
    title: str
    short_name: str
    norm_number: Optional[str] = None
    category: str = "Legislação Especial"
    sphere: str = "Federal"
    year: int = 2025
    official_url: Optional[str] = None
    raw_text: str


@router.post("/norms/import", status_code=status.HTTP_201_CREATED)
async def import_legal_norm(
    payload: ImportLegalNormPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Importa qualquer norma jurídica colada pelo usuário, fatiando automaticamente por Art. X."""
    import re
    import uuid as _uuid

    slug_base = re.sub(r"[^a-z0-9]+", "-", payload.short_name.lower()).strip("-") or "norma"
    slug = f"{slug_base}-{str(_uuid.uuid4())[:6]}"

    norm = LegalNorm(
        slug=slug[:120],
        title=payload.title.strip()[:255],
        short_name=payload.short_name.strip()[:120],
        norm_number=(payload.norm_number or payload.short_name).strip()[:80],
        category=payload.category.strip()[:100],
        sphere=payload.sphere.strip()[:50],
        year=int(payload.year or 2025),
        official_url=payload.official_url.strip()[:500] if payload.official_url else None,
        description=f"Norma importada para estudo interativo ({payload.sphere} • {payload.year}).",
    )
    db.add(norm)
    await db.flush()

    raw = payload.raw_text.strip()
    pattern = re.compile(r"(?im)(?=^\s*Art\.?\s*\d+[º°o]?(?:-[A-Z])?\b)")
    chunks = [c.strip() for c in pattern.split(raw) if c.strip()]

    created_articles = 0
    if not chunks:
        chunks = [raw]

    for idx, chunk in enumerate(chunks[:300]):
        m = re.match(r"(?i)^(Art\.?\s*\d+[º°o]?(?:-[A-Z])?)[\.\s\-–—]*(.*)$", chunk, re.DOTALL)
        if m:
            art_num = m.group(1).strip()
            body = m.group(2).strip() or chunk
        else:
            art_num = f"Dispositivo {idx + 1}"
            body = chunk

        db.add(
            LegalArticle(
                norm_id=norm.id,
                article_number=art_num[:50],
                chapter_title=payload.category[:255],
                text=body,
                order_index=idx,
                exam_relevance="Alta",
            )
        )
        created_articles += 1

    await db.commit()
    return {
        "norm_id": str(norm.id),
        "slug": norm.slug,
        "articles_created": created_articles,
        "message": f"Norma '{norm.short_name}' importada com {created_articles} artigo(s) estruturado(s)!",
    }


@router.post("/articles/{article_id}/to-question", status_code=status.HTTP_201_CREATED)
async def convert_article_to_question(
    article_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Gera uma questão inédita de concurso ancorada no texto literal de um artigo do Vade Mecum."""
    import json
    import re
    from app.models.question import Question, QuestionTypeEnum
    from app.services.ollama_client import ollama_client

    art_res = await db.execute(
        select(LegalArticle, LegalNorm)
        .join(LegalNorm, LegalArticle.norm_id == LegalNorm.id)
        .where(LegalArticle.id == article_id)
    )
    row = art_res.first()
    if not row:
        raise HTTPException(status_code=404, detail="Artigo não encontrado.")
    article, norm = row

    source_ref = f"Vade Mecum • {norm.short_name} — {article.article_number}"
    system_prompt = (
        "Você é um elaborador sênior de questões de concursos públicos brasileiros (FGV/CEBRASPE/FCC). "
        "Crie 1 questão de múltipla escolha (A, B, C, D, E) baseada EXCLUSIVAMENTE no artigo legal fornecido. "
        "Responda APENAS JSON válido com as chaves: "
        '{"statement": "...", "options": [{"letter":"A","text":"..."},{"letter":"B","text":"..."},{"letter":"C","text":"..."},{"letter":"D","text":"..."},{"letter":"E","text":"..."}], "correct_option": "A", "justification": "..."}'
    )
    user_prompt = (
        f"Norma: {norm.title} ({norm.short_name})\n"
        f"Dispositivo: {article.article_number} ({article.chapter_title or norm.category})\n"
        f"Texto literal: {article.text}\n\n"
        "Elabore uma questão objetiva de alto nível cobrando a literalidade e pegadinhas clássicas deste dispositivo."
    )

    parsed = None
    try:
        raw = await ollama_client.generate_chat_response(
            user_prompt=user_prompt,
            system_prompt=system_prompt,
            temperature=0.35,
            format_json=True,
            timeout=35.0,
            task_type="question_generation",
        )
        m = re.search(r"\{[\s\S]*\}", raw or "")
        if m:
            cand = json.loads(m.group(0))
            if cand.get("statement") and isinstance(cand.get("options"), list) and len(cand["options"]) >= 4:
                parsed = cand
    except Exception:
        parsed = None

    if not parsed:
        excerpt = article.text[:380] + ("..." if len(article.text) > 380 else "")
        parsed = {
            "statement": (
                f"De acordo com a literalidade do {article.article_number} da {norm.short_name} "
                f"({article.chapter_title or norm.category}), assinale a alternativa CORRETA:"
            ),
            "options": [
                {"letter": "A", "text": excerpt},
                {"letter": "B", "text": f"O disposto no {article.article_number} da {norm.short_name} possui caráter meramente facultativo e depende sempre de decreto municipal prévio."},
                {"letter": "C", "text": f"A aplicação do {article.article_number} da {norm.short_name} é vedada à Administração Pública direta."},
                {"letter": "D", "text": f"O {article.article_number} da {norm.short_name} afasta expressamente a observância aos princípios constitucionais."},
                {"letter": "E", "text": f"As regras previstas no {article.article_number} da {norm.short_name} não produzem efeitos jurídicos imediatos."},
            ],
            "correct_option": "A",
            "justification": f"A alternativa A reproduz fielmente a disposição literal prevista no {article.article_number} da {norm.short_name}.",
        }

    correct_opt = str(parsed.get("correct_option", "A")).strip().upper()[:1]
    if correct_opt not in {"A", "B", "C", "D", "E"}:
        correct_opt = "A"

    q = Question(
        taxonomic_metadata=access.private_origin(current_user.id),
        question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
        difficulty_level=3,
        statement=str(parsed["statement"]).strip(),
        options_json=parsed["options"],
        correct_option=correct_opt,
        justification=str(parsed.get("justification") or f"Fundamento literal: {source_ref}").strip(),
        distractor_explanations={},
        source_reference=source_ref[:255],
        cognitive_skill="Aplicação da Lei Seca",
        is_ai_generated=True,
        review_status="approved",
    )
    db.add(q)
    await db.commit()
    await db.refresh(q)

    return {
        "id": str(q.id),
        "statement": q.statement,
        "options_json": q.options_json,
        "correct_option": q.correct_option,
        "justification": q.justification,
        "source_reference": q.source_reference,
        "discipline_name": norm.category,
        "difficulty_level": q.difficulty_level,
        "is_ai_generated": True,
    }
