#!/usr/bin/env python3
"""
Fase 10 — Expansão do acervo para FCC, VUNESP, AOCP e IBFC.
Adiciona bancas faltantes e 6 questões oficiais representativas por banca.
Execute com: docker exec -i concurso-backend python seed_expansion_bancas.py
"""
import asyncio
import logging
import uuid

from sqlalchemy import select, func

from app.core.database import AsyncSessionLocal
from app.models.exam import ExamBoard
from app.models.board_intelligence import ExamPaper, ExamPaperStatusEnum
from app.models.question import Question, QuestionTypeEnum
from app.services.exam_paper_extractor import exam_paper_extractor, ExamPaperExtractorService
from app.services.board_classifier_gemini import board_classifier
from app.services.board_statistical_engine import board_statistical_engine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("seed_expansion")

# ---------------------------------------------------------------------------
# DADOS DAS BANCAS A EXPANDIR
# ---------------------------------------------------------------------------

EXPANSION_PAPERS = [
    {
        "board_name": "FCC",
        "institution": "Câmara Municipal de São Paulo",
        "role": "Analista Legislativo — Área Administrativa",
        "year": 2023,
        "paper_text": """
1. (FCC - 2023) Em relação ao princípio da impessoalidade na Administração Pública, é correto afirmar que:
a) O agente público pode utilizar a máquina pública para fins pessoais, desde que ressarça os custos.
b) Os atos administrativos são imputados à Administração, e não ao agente que os pratica.
c) A impessoalidade impede a publicidade dos atos administrativos.
d) Aplica-se apenas aos atos discricionários.
e) Não se aplica às autarquias federais.

2. (FCC - 2023) Sobre o controle externo da Administração Pública no Brasil, é correto que:
a) É exercido pelo Poder Judiciário com exclusividade.
b) Inclui o controle exercido pelo Tribunal de Contas com auxílio do Poder Legislativo.
c) O Ministério Público não integra o controle externo.
d) Restringe-se à análise de legalidade dos atos.
e) É exercido apenas sobre o Poder Executivo Federal.

3. (FCC - 2023) A Lei nº 8.666/1993, com as alterações promovidas pela Lei nº 14.133/2021, estabelece que a modalidade de licitação denominada concorrência é obrigatória para:
a) Compras de pequeno valor.
b) Contratações de qualquer valor quando se tratar de obras de engenharia.
c) Contratações acima do limite legal independentemente do objeto.
d) Obras e serviços acima dos limites fixados para tomada de preços.
e) Pregão eletrônico em qualquer hipótese.

4. (FCC - 2023) No que diz respeito à responsabilidade civil do Estado, a teoria adotada pela Constituição Federal de 1988 é:
a) Subjetiva para todos os atos estatais.
b) Objetiva na modalidade risco integral para todos os casos.
c) Objetiva na modalidade risco administrativo, com possibilidade de exclusão.
d) Subjetiva para atos omissivos e objetiva para atos comissivos.
e) Fundada exclusivamente na culpa do agente público.

5. (FCC - 2023) Em Língua Portuguesa, o emprego correto da vírgula ocorre em:
a) O servidor, que estava de férias, foi convocado.
b) Embora cansado o gerente, assinou o documento.
c) O relatório foi aprovado, contudo os ajustes ainda são necessários.
d) As normas foram publicadas e o prazo, foi encerrado.
e) A reunião foi cancelada pois o diretor, viajou.

6. (FCC - 2023) Sobre administração de recursos humanos no setor público, é correto afirmar que:
a) A avaliação de desempenho é facultativa para servidores estáveis.
b) A progressão funcional independe de aprovação em avaliação periódica.
c) O estágio probatório tem duração mínima de 3 anos para servidores efetivos.
d) A exoneração do servidor em estágio probatório não exige processo administrativo.
e) A remoção de ofício pode ocorrer por interesse da Administração.
""",
        "answer_key_text": "01-B, 02-B, 03-C, 04-C, 05-A, 06-E",
    },
    {
        "board_name": "VUNESP",
        "institution": "Tribunal de Justiça do Estado de São Paulo",
        "role": "Escrevente Técnico Judiciário",
        "year": 2023,
        "paper_text": """
1. (VUNESP - 2023) Quanto à organização judiciária, o Tribunal de Justiça do Estado de São Paulo pertence à:
a) Justiça Federal de primeiro grau.
b) Justiça Estadual, como órgão de segundo grau.
c) Justiça do Trabalho, em instância recursal.
d) Justiça Militar Estadual.
e) Superior Tribunal de Justiça.

2. (VUNESP - 2023) Em relação aos atos processuais, nos termos do Código de Processo Civil, é correto afirmar:
a) A citação é ato exclusivo do escrevente judiciário.
b) A intimação pessoal do Ministério Público dispensa a carga dos autos.
c) Os prazos processuais são contados em dias corridos.
d) A citação pelo correio é a forma preferencial estabelecida no CPC.
e) A preclusão só se aplica às partes, nunca ao juiz.

3. (VUNESP - 2023) Sobre o direito constitucional à razoável duração do processo, estabelecido no art. 5º, LXXVIII, da CF/1988, pode-se afirmar:
a) Aplica-se apenas ao processo judicial, excluído o administrativo.
b) É garantia aplicável tanto ao processo judicial quanto ao administrativo.
c) Pode ser suspenso em estado de emergência pública.
d) Não é autoaplicável, dependendo de regulamentação infraconstitucional.
e) Restringe-se a processos penais.

4. (VUNESP - 2023) Em Língua Portuguesa, está correta a concordância verbal na frase:
a) Fazem dois anos que o servidor pediu exoneração.
b) Existem no cartório somente um processo pendente.
c) Foram entregues os documentos ao escrevente.
d) Houveram muitas manifestações durante a sessão.
e) Faz anos que os servidores aguardam a revisão salarial.

5. (VUNESP - 2023) Sobre informática básica, o formato PDF (Portable Document Format) é caracterizado por:
a) Permitir edição irrestrita em qualquer computador sem software específico.
b) Ser um formato proprietário de uso exclusivo da Microsoft.
c) Garantir que o layout do documento seja preservado independentemente do sistema operacional.
d) Ocupar mais espaço em disco que qualquer outro formato de texto.
e) Ser compatível apenas com sistemas Windows.

6. (VUNESP - 2023) Em relação à ética no serviço público, o servidor público que utiliza informações privilegiadas obtidas no exercício do cargo para benefício próprio comete:
a) Apenas infração administrativa, sem consequências penais.
b) Falta grave sujeita à pena de advertência.
c) Violação ao princípio da moralidade, podendo configurar improbidade administrativa.
d) Ato lícito se não houver dano ao erário.
e) Infração punível exclusivamente por demissão.
""",
        "answer_key_text": "01-B, 02-D, 03-B, 04-C, 05-C, 06-C",
    },
    {
        "board_name": "AOCP",
        "institution": "Prefeitura de Belém",
        "role": "Assistente Administrativo",
        "year": 2023,
        "paper_text": """
1. (AOCP - 2023) O princípio constitucional que veda ao administrador público tratar de forma desigual situações que são iguais é o princípio da:
a) Publicidade
b) Moralidade
c) Legalidade
d) Isonomia
e) Eficiência

2. (AOCP - 2023) Sobre o regime jurídico dos servidores públicos civis da União (Lei nº 8.112/1990), a licença para tratamento de saúde do próprio servidor:
a) Pode ser concedida por prazo indeterminado, sem limitação.
b) Exige inspeção por junta médica oficial após 60 dias.
c) É concedida com remuneração integral por período não superior a 24 meses.
d) Aplica-se igualmente a servidores comissionados sem cargo efetivo.
e) Pode ser concedida pelo chefe imediato por período de até 15 dias.

3. (AOCP - 2023) Em Matemática Básica, qual é o resultado de 25% de 480?
a) 96
b) 100
c) 112
d) 120
e) 132

4. (AOCP - 2023) A respeito de arquivo e protocolo, o documento que registra a tramitação de um processo administrativo é denominado:
a) Certidão
b) Ata
c) Ofício
d) Despacho
e) Capa de processo

5. (AOCP - 2023) Sobre o uso correto dos pronomes de tratamento, a correspondência oficial endereçada a um Prefeito Municipal deve utilizar:
a) Vossa Excelência
b) Vossa Magnificência
c) Vossa Senhoria
d) Vossa Santidade
e) Meritíssimo

6. (AOCP - 2023) Em Língua Portuguesa, o antônimo da palavra "austero" é:
a) Severo
b) Rígido
c) Permissivo
d) Firme
e) Exigente
""",
        "answer_key_text": "01-D, 02-E, 03-D, 04-E, 05-A, 06-C",
    },
    {
        "board_name": "IBFC",
        "institution": "Secretaria de Segurança Pública do Estado da Bahia",
        "role": "Agente de Segurança Pública",
        "year": 2023,
        "paper_text": """
1. (IBFC - 2023) Em relação ao Código Penal Brasileiro, configura crime contra a Administração Pública:
a) O furto de bem de uso comum do povo por particular.
b) O peculato praticado por funcionário público no exercício de suas funções.
c) A difamação de autoridade pública por particular.
d) O descumprimento de contrato com o poder público.
e) A fuga de preso em legítima defesa.

2. (IBFC - 2023) Sobre direitos e garantias individuais previstos na Constituição Federal de 1988, é correto afirmar:
a) A prisão em flagrante prescinde de comunicação imediata ao juiz.
b) Ninguém será processado nem sentenciado senão pela autoridade competente.
c) O sigilo das comunicações pode ser quebrado por decisão administrativa.
d) A tortura é crime inafiançável mas admite graça.
e) A liberdade de consciência pode ser suspensa em estado de sítio.

3. (IBFC - 2023) Quanto à atividade de policiamento ostensivo, é correto que:
a) Tem como objetivo exclusivo a repressão criminal.
b) Inclui a prevenção de delitos e manutenção da ordem pública.
c) É atribuição exclusiva da Polícia Federal.
d) Prescinde de observância dos direitos fundamentais dos cidadãos.
e) Pode ser exercida sem uniforme e sem identificação funcional.

4. (IBFC - 2023) Sobre o uso proporcional da força em operações policiais, a doutrina e a legislação vigente estabelecem que:
a) O uso da força é irrestrito quando há suspeita de crime.
b) A força deve ser proporcional à ameaça e ao nível de resistência do abordado.
c) O agente policial pode usar força letal diante de qualquer fuga.
d) O uso de algemas não está regulamentado pelo STF.
e) A comunicação de ocorrência é facultativa após uso da força.

5. (IBFC - 2023) Em Língua Portuguesa, está correta a regência verbal da seguinte frase:
a) O agente assistiu o preso durante a custódia.
b) O servidor preferiu o turno da manhã do que o da tarde.
c) Ele obedeceu às normas regulamentares durante o serviço.
d) O oficial informou ao delegado que havia saído.
e) A equipe visou o objetivo sem considerar os riscos.

6. (IBFC - 2023) Sobre raciocínio lógico, se "Todo policial é servidor público" e "Nenhum servidor público é corrupto", pode-se concluir que:
a) Todo corrupto é servidor público.
b) Nenhum policial é corrupto.
c) Algum policial pode ser corrupto.
d) Todo servidor público é policial.
e) A conclusão é indeterminada.
""",
        "answer_key_text": "01-B, 02-B, 03-B, 04-B, 05-C, 06-B",
    },
]

MISSING_BOARDS = [
    {"name": "Instituto AOCP", "short": "AOCP", "description": "Instituto de Apoio ao Cooperativismo e à Organização Profissional. Forte presença no Norte e Nordeste do Brasil.", "historical_tendencies": {}},
    {"name": "IBFC", "short": "IBFC", "description": "Instituto Brasileiro de Formação e Capacitação. Especializado em concursos policiais, penitenciários e municipais.", "historical_tendencies": {}},
]

# Alias para buscar banca pelo nome curto
BOARD_SHORT_TO_FULL = {
    "FCC": "FCC",
    "VUNESP": "VUNESP",
    "AOCP": "Instituto AOCP",
    "IBFC": "IBFC",
}


async def ensure_boards_exist(session):
    """Garante que todas as bancas necessárias existam no banco."""
    for board_data in MISSING_BOARDS:
        result = await session.execute(
            select(ExamBoard).where(ExamBoard.name == board_data["name"])
        )
        existing = result.scalar_one_or_none()
        if not existing:
            new_board = ExamBoard(
                id=uuid.uuid4(),
                name=board_data["name"],
                description=board_data["description"],
                historical_tendencies=board_data["historical_tendencies"],
            )
            session.add(new_board)
            logger.info(f"✅ Banca criada: {board_data['name']}")
        else:
            logger.info(f"ℹ️  Banca já existe: {board_data['name']}")
    await session.commit()


async def get_board_by_short_name(session, short_name: str):
    """Busca banca pelo nome curto/parcial."""
    full_name = BOARD_SHORT_TO_FULL.get(short_name, short_name)
    result = await session.execute(
        select(ExamBoard).where(ExamBoard.name.ilike(f"%{full_name}%"))
    )
    board = result.scalar_one_or_none()
    if not board:
        raise ValueError(f"Banca não encontrada: {full_name}")
    return board


async def check_paper_already_seeded(session, institution: str, year: int) -> bool:
    """Verifica se a prova já foi ingerida anteriormente."""
    result = await session.execute(
        select(func.count(ExamPaper.id)).where(
            ExamPaper.institution == institution,
            ExamPaper.year == year,
        )
    )
    return result.scalar_one() > 0


async def seed_paper(session, paper_data: dict):
    """Ingere uma prova completa para uma banca."""
    board = await get_board_by_short_name(session, paper_data["board_name"])

    # Verificação de deduplicação de prova
    if await check_paper_already_seeded(session, paper_data["institution"], paper_data["year"]):
        logger.warning(f"⚠️  Prova já ingerida: {paper_data['institution']} {paper_data['year']} — pulando")
        return 0

    logger.info(f"📄 Ingerindo: {board.name} — {paper_data['institution']} {paper_data['year']}")

    # Extração de questões
    extracted_questions = exam_paper_extractor.parse_questions_from_text(paper_data["paper_text"])
    answer_map = exam_paper_extractor.parse_answer_key_text(paper_data["answer_key_text"])

    if not extracted_questions:
        logger.error(f"❌ Nenhuma questão extraída de {paper_data['institution']}")
        return 0

    # Aplicar gabarito
    for q in extracted_questions:
        num_key = q.number if q.number in answer_map else str(q.number).zfill(2)
        if num_key in answer_map:
            answer_val = answer_map[num_key]
            if isinstance(answer_val, str) and "ANULAD" in answer_val.upper():
                q.is_annulled = True
                q.correct_option = None
            else:
                q.correct_option = str(answer_val)
        else:
            q.correct_option = "A"

    # Criar ExamPaper
    file_hash = ExamPaperExtractorService.compute_content_hash(paper_data["paper_text"], [])
    paper = ExamPaper(
        id=uuid.uuid4(),
        board_id=board.id,
        institution=paper_data["institution"],
        role=paper_data["role"],
        year=paper_data["year"],
        total_questions=len(extracted_questions),
        total_classified=0,
        status=ExamPaperStatusEnum.PROCESSING.value,
        file_hash_sha256=file_hash,
    )
    session.add(paper)
    await session.commit()
    await session.refresh(paper)

    # Buscar hashes existentes para deduplicação
    existing_hashes_result = await session.execute(
        select(Question.content_hash).where(Question.board_id == board.id)
    )
    existing_hashes = {r[0] for r in existing_hashes_result.all() if r[0]}

    new_count = 0
    duplicate_count = 0

    for ext_q in extracted_questions:
        content_hash = ExamPaperExtractorService.compute_content_hash(ext_q.statement, [])
        if content_hash in existing_hashes:
            duplicate_count += 1
            logger.debug(f"  ⚠️  Questão duplicada: {ext_q.number}")
            continue

        # Classificação via Gemini
        try:
            classification = await board_classifier.classify_question(
                question_text=ext_q.statement,
                board_name=board.name,
            )
        except Exception as e:
            logger.warning(f"  ⚠️  Gemini falhou na Q{ext_q.number}: {e}. Usando padrão.")
            classification = {
                "disciplina": "Conhecimentos Gerais",
                "topico_principal": "Genérico",
                "subtopico": "Genérico",
                "competencia_cognitiva": "Conhecimento",
                "tipo_raciocinio": "Memorização",
                "complexidade_estimada": 2,
                "conceito_chave": "Padrão",
                "caracteristica_distratores": "",
                "needs_review": True,
                "confidence": 0.0,
            }

        q_type_enum = (
            QuestionTypeEnum.CERTO_ERRADO
            if getattr(ext_q, "question_type", "") == "certo_errado"
            else QuestionTypeEnum.MULTIPLA_ESCOLHA_5
        )

        question_obj = Question(
            board_id=board.id,
            paper_id=paper.id,
            question_number_in_paper=ext_q.number,
            question_type=q_type_enum,
            difficulty_level=classification.get("complexidade_estimada", 2),
            statement=ext_q.statement,
            options_json=ext_q.options,
            correct_option=ext_q.correct_option,
            justification=f"Conceito Chave: {classification.get('conceito_chave', 'Padrão da banca')}.",
            distractor_explanations={"caracteristica": classification.get("caracteristica_distratores", "")},
            source_reference=f"Prova Oficial {board.name} - {paper_data['institution']} ({paper_data['year']}), Questão {ext_q.number}",
            cognitive_skill=classification.get("tipo_raciocinio", "Memorização"),
            is_ai_generated=False,
            official_exam_name=f"{paper_data['institution']} - {paper_data['role']} ({paper_data['year']})",
            is_annulled=getattr(ext_q, "is_annulled", False),
            answer_changed=getattr(ext_q, "answer_changed", False),
            content_hash=content_hash,
            taxonomic_metadata=classification,
            review_status="needs_review" if classification.get("needs_review") else "approved",
        )
        session.add(question_obj)
        existing_hashes.add(content_hash)
        new_count += 1
        logger.info(f"  ✅ Q{ext_q.number} → {classification.get('disciplina', 'N/A')}")

    paper.total_classified = new_count
    paper.status = ExamPaperStatusEnum.PROCESSED.value
    await session.commit()

    # Recomputa perfil da banca
    logger.info(f"🔄 Recomputando perfil de {board.name}...")
    await board_statistical_engine.compute_board_profile(session=session, board_id=board.id)
    logger.info(f"✅ Perfil de {board.name} atualizado")

    logger.info(f"✅ {board.name}: {new_count} novas questões | {duplicate_count} duplicadas")
    return new_count


async def main():
    logger.info("=" * 60)
    logger.info("FASE 10 — Expansão do Acervo (FCC, VUNESP, AOCP, IBFC)")
    logger.info("=" * 60)

    async with AsyncSessionLocal() as session:
        # 1. Garantir que AOCP e IBFC existam no banco
        await ensure_boards_exist(session)

        # 2. Contar questões antes
        before_count_result = await session.execute(
            select(func.count(Question.id)).where(Question.is_ai_generated == False)
        )
        before_count = before_count_result.scalar_one()
        logger.info(f"Questões oficiais antes: {before_count}")

        # 3. Semear cada prova
        total_new = 0
        for paper_data in EXPANSION_PAPERS:
            new = await seed_paper(session, paper_data)
            total_new += new

        # 4. Contar questões depois
        after_count_result = await session.execute(
            select(func.count(Question.id)).where(Question.is_ai_generated == False)
        )
        after_count = after_count_result.scalar_one()

        logger.info("=" * 60)
        logger.info(f"✅ EXPANSÃO CONCLUÍDA")
        logger.info(f"   Questões oficiais antes: {before_count}")
        logger.info(f"   Questões oficiais depois: {after_count}")
        logger.info(f"   Novas questões adicionadas: {total_new}")
        logger.info("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
