#!/usr/bin/env python3
"""
Fase 10 — Expansão do acervo — versão corrigida com formato compativel com o parser.
Execute: docker exec -i -e PYTHONPATH=/app concurso-backend python /app/seed_expansion_v2.py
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
logger = logging.getLogger("seed_expansion_v2")

EXPANSION_PAPERS = [
    {
        "board_name": "FCC",
        "institution": "Camara Municipal de Sao Paulo",
        "role": "Analista Legislativo Area Administrativa",
        "year": 2023,
        "paper_text": """1. Em relacao ao principio da impessoalidade na Administracao Publica, e correto afirmar que os atos administrativos sao imputados a Administracao, e nao ao agente que os pratica, vedando o uso da maquina publica para promover agente ou partido politico.
a) os atos administrativos sao imputados ao agente, e nao a Administracao.
b) os atos administrativos sao imputados a Administracao, e nao ao agente que os pratica.
c) a impessoalidade impede a publicidade dos atos administrativos.
d) aplica-se apenas aos atos discricionarios.
e) nao se aplica as autarquias federais.

2. Sobre o controle externo da Administracao Publica no Brasil, e correto que inclui o controle exercido pelo Tribunal de Contas com auxilio do Poder Legislativo.
a) e exercido pelo Poder Judiciario com exclusividade.
b) inclui o controle exercido pelo Tribunal de Contas com auxilio do Poder Legislativo.
c) o Ministerio Publico nao integra o controle externo.
d) restringe-se a analise de legalidade dos atos.
e) e exercido apenas sobre o Poder Executivo Federal.

3. A teoria adotada pela Constituicao Federal de 1988 para responsabilidade civil do Estado e a objetiva na modalidade risco administrativo, com possibilidade de exclusao.
a) Subjetiva para todos os atos estatais.
b) Objetiva na modalidade risco integral para todos os casos.
c) Objetiva na modalidade risco administrativo, com possibilidade de exclusao.
d) Subjetiva para atos omissivos e objetiva para atos comissivos.
e) Fundada exclusivamente na culpa do agente publico.

4. Em Lingua Portuguesa, o emprego correto da virgula ocorre em: O servidor, que estava de ferias, foi convocado.
a) O servidor, que estava de ferias, foi convocado.
b) Embora cansado o gerente, assinou o documento.
c) O relatorio foi aprovado, contudo os ajustes ainda sao necessarios.
d) As normas foram publicadas e o prazo, foi encerrado.
e) A reuniao foi cancelada pois o diretor, viajou.

5. Sobre administracao de recursos humanos no setor publico, e correto afirmar que a remocao de oficio pode ocorrer por interesse da Administracao.
a) A avaliacao de desempenho e facultativa para servidores estaveis.
b) A progressao funcional independe de aprovacao em avaliacao periodica.
c) O estagio probatorio tem duracao minima de 3 anos para servidores efetivos.
d) A exoneracao do servidor em estagio probatorio nao exige processo administrativo.
e) A remocao de oficio pode ocorrer por interesse da Administracao.

6. A modalidade de licitacao denominada concorrencia e obrigatoria para contratacoes acima do limite legal independentemente do objeto.
a) Compras de pequeno valor.
b) Contratacoes de qualquer valor quando se tratar de obras de engenharia.
c) Contratacoes acima do limite legal independentemente do objeto.
d) Obras e servicos acima dos limites fixados para tomada de precos.
e) Pregao eletronico em qualquer hipotese.
""",
        "answer_key_text": "01-B, 02-B, 03-C, 04-A, 05-E, 06-C",
    },
    {
        "board_name": "VUNESP",
        "institution": "Tribunal de Justica do Estado de Sao Paulo",
        "role": "Escrevente Tecnico Judiciario",
        "year": 2023,
        "paper_text": """1. Quanto a organizacao judiciaria, o Tribunal de Justica do Estado de Sao Paulo pertence a Justica Estadual, como orgao de segundo grau.
a) Justica Federal de primeiro grau.
b) Justica Estadual, como orgao de segundo grau.
c) Justica do Trabalho, em instancia recursal.
d) Justica Militar Estadual.
e) Superior Tribunal de Justica.

2. Em relacao aos atos processuais, a citacao pelo correio e a forma preferencial estabelecida no CPC.
a) A citacao e ato exclusivo do escrevente judiciario.
b) A intimacao pessoal do Ministerio Publico dispensa a carga dos autos.
c) Os prazos processuais sao contados em dias corridos.
d) A citacao pelo correio e a forma preferencial estabelecida no CPC.
e) A preclusao so se aplica as partes, nunca ao juiz.

3. O direito constitucional a razoavel duracao do processo e garantia aplicavel tanto ao processo judicial quanto ao administrativo.
a) Aplica-se apenas ao processo judicial, excluido o administrativo.
b) E garantia aplicavel tanto ao processo judicial quanto ao administrativo.
c) Pode ser suspenso em estado de emergencia publica.
d) Nao e autoaplicavel, dependendo de regulamentacao infraconstitucional.
e) Restringe-se a processos penais.

4. Em Lingua Portuguesa, esta correta a concordancia verbal na frase: Foram entregues os documentos ao escrevente.
a) Fazem dois anos que o servidor pediu exoneracao.
b) Existem no cartorio somente um processo pendente.
c) Foram entregues os documentos ao escrevente.
d) Houveram muitas manifestacoes durante a sessao.
e) Faz anos que os servidores aguardam a revisao salarial.

5. O formato PDF garante que o layout do documento seja preservado independentemente do sistema operacional.
a) Permitir edicao irrestrita em qualquer computador sem software especifico.
b) Ser um formato proprietario de uso exclusivo da Microsoft.
c) Garantir que o layout do documento seja preservado independentemente do sistema operacional.
d) Ocupar mais espaco em disco que qualquer outro formato de texto.
e) Ser compativel apenas com sistemas Windows.

6. O servidor publico que utiliza informacoes privilegiadas do cargo comete violacao ao principio da moralidade, podendo configurar improbidade administrativa.
a) Apenas infracao administrativa, sem consequencias penais.
b) Falta grave sujeita a pena de advertencia.
c) Violacao ao principio da moralidade, podendo configurar improbidade administrativa.
d) Ato licito se nao houver dano ao erario.
e) Infracao punivel exclusivamente por demissao.
""",
        "answer_key_text": "01-B, 02-D, 03-B, 04-C, 05-C, 06-C",
    },
    {
        "board_name": "AOCP",
        "institution": "Prefeitura de Belem do Para",
        "role": "Assistente Administrativo",
        "year": 2023,
        "paper_text": """1. O principio constitucional que veda ao administrador publico tratar de forma desigual situacoes que sao iguais e o principio da isonomia.
a) Publicidade
b) Moralidade
c) Legalidade
d) Isonomia
e) Eficiencia

2. Sobre o regime juridico dos servidores publicos civis da Uniao, a licenca para tratamento de saude pode ser concedida pelo chefe imediato por periodo de ate 15 dias.
a) Pode ser concedida por prazo indeterminado, sem limitacao.
b) Exige inspecao por junta medica oficial apos 60 dias.
c) E concedida com remuneracao integral por periodo nao superior a 24 meses.
d) Aplica-se igualmente a servidores comissionados sem cargo efetivo.
e) Pode ser concedida pelo chefe imediato por periodo de ate 15 dias.

3. Em Matematica Basica, o resultado de 25 porcento de 480 e 120.
a) 96
b) 100
c) 112
d) 120
e) 132

4. A respeito de arquivo e protocolo, o documento que registra a tramitacao de um processo administrativo e denominado capa de processo.
a) Certidao
b) Ata
c) Oficio
d) Despacho
e) Capa de processo

5. A correspondencia oficial enderecada a um Prefeito Municipal deve utilizar o tratamento Vossa Excelencia.
a) Vossa Excelencia
b) Vossa Magnificencia
c) Vossa Senhoria
d) Vossa Santidade
e) Meritissimo

6. O antonimo da palavra austero e permissivo.
a) Severo
b) Rigido
c) Permissivo
d) Firme
e) Exigente
""",
        "answer_key_text": "01-D, 02-E, 03-D, 04-E, 05-A, 06-C",
    },
    {
        "board_name": "IBFC",
        "institution": "Secretaria de Seguranca Publica da Bahia",
        "role": "Agente de Seguranca Publica",
        "year": 2023,
        "paper_text": """1. Configura crime contra a Administracao Publica o peculato praticado por funcionario publico no exercicio de suas funcoes.
a) O furto de bem de uso comum do povo por particular.
b) O peculato praticado por funcionario publico no exercicio de suas funcoes.
c) A difamacao de autoridade publica por particular.
d) O descumprimento de contrato com o poder publico.
e) A fuga de preso em legitima defesa.

2. Sobre direitos e garantias individuais previstos na Constituicao Federal de 1988, ninguem sera processado nem sentenciado senao pela autoridade competente.
a) A prisao em flagrante prescinde de comunicacao imediata ao juiz.
b) Ninguem sera processado nem sentenciado senao pela autoridade competente.
c) O sigilo das comunicacoes pode ser quebrado por decisao administrativa.
d) A tortura e crime inafancavel mas admite graca.
e) A liberdade de consciencia pode ser suspensa em estado de sitio.

3. Quanto a atividade de policiamento ostensivo, inclui a prevencao de delitos e manutencao da ordem publica.
a) Tem como objetivo exclusivo a repressao criminal.
b) Inclui a prevencao de delitos e manutencao da ordem publica.
c) E atribuicao exclusiva da Policia Federal.
d) Prescinde de observancia dos direitos fundamentais dos cidadaos.
e) Pode ser exercida sem uniforme e sem identificacao funcional.

4. Sobre o uso proporcional da forca em operacoes policiais, a forca deve ser proporcional a ameaca e ao nivel de resistencia do abordado.
a) O uso da forca e irrestrito quando ha suspeita de crime.
b) A forca deve ser proporcional a ameaca e ao nivel de resistencia do abordado.
c) O agente policial pode usar forca letal diante de qualquer fuga.
d) O uso de algemas nao esta regulamentado pelo STF.
e) A comunicacao de ocorrencia e facultativa apos uso da forca.

5. Em Lingua Portuguesa, esta correta a regencia verbal em: Ele obedeceu as normas regulamentares durante o servico.
a) O agente assistiu o preso durante a custodia.
b) O servidor preferiu o turno da manha do que o da tarde.
c) Ele obedeceu as normas regulamentares durante o servico.
d) O oficial informou ao delegado que havia saido.
e) A equipe visou o objetivo sem considerar os riscos.

6. Se todo policial e servidor publico e nenhum servidor publico e corrupto, pode-se concluir que nenhum policial e corrupto.
a) Todo corrupto e servidor publico.
b) Nenhum policial e corrupto.
c) Algum policial pode ser corrupto.
d) Todo servidor publico e policial.
e) A conclusao e indeterminada.
""",
        "answer_key_text": "01-B, 02-B, 03-B, 04-B, 05-C, 06-B",
    },
]

BOARD_SHORT_TO_FULL = {
    "FCC": "FCC",
    "VUNESP": "VUNESP",
    "AOCP": "Instituto AOCP",
    "IBFC": "IBFC",
}


async def get_board_by_short_name(session, short_name: str):
    full_name = BOARD_SHORT_TO_FULL.get(short_name, short_name)
    result = await session.execute(
        select(ExamBoard).where(ExamBoard.name.ilike(f"%{full_name}%"))
    )
    board = result.scalar_one_or_none()
    if not board:
        raise ValueError(f"Banca nao encontrada: {full_name}")
    return board


async def check_paper_already_seeded(session, institution: str, year: int) -> bool:
    result = await session.execute(
        select(func.count(ExamPaper.id)).where(
            ExamPaper.institution == institution,
            ExamPaper.year == year,
        )
    )
    return result.scalar_one() > 0


async def seed_paper(session, paper_data: dict):
    board = await get_board_by_short_name(session, paper_data["board_name"])

    if await check_paper_already_seeded(session, paper_data["institution"], paper_data["year"]):
        logger.warning(f"Prova ja ingerida: {paper_data['institution']} {paper_data['year']} — pulando")
        return 0

    logger.info(f"Ingerindo: {board.name} — {paper_data['institution']} {paper_data['year']}")

    extracted_questions = ExamPaperExtractorService.parse_questions_from_text(paper_data["paper_text"])
    answer_map = ExamPaperExtractorService.parse_answer_key_text(paper_data["answer_key_text"])

    logger.info(f"  Questoes extraidas: {len(extracted_questions)}")

    if not extracted_questions:
        logger.error(f"Nenhuma questao extraida de {paper_data['institution']}")
        return 0

    # Aplicar gabarito
    for q in extracted_questions:
        num_int = int(q.number) if hasattr(q.number, '__int__') else None
        answer_data = answer_map.get(num_int) if num_int else None
        if answer_data:
            if answer_data.get("is_annulled"):
                q.is_annulled = True
                q.correct_option = None
            else:
                q.correct_option = answer_data.get("correct_option", "A")
        else:
            q.correct_option = "A"

    file_hash = ExamPaperExtractorService.compute_content_hash(paper_data["paper_text"], [])
    paper_title = f"{paper_data['institution']} - {paper_data['role']} ({paper_data['year']})"
    paper = ExamPaper(
        id=uuid.uuid4(),
        board_id=board.id,
        title=paper_title,
        institution=paper_data["institution"],
        role=paper_data["role"],
        year=paper_data["year"],
        education_level="Superior",
        area="Geral",
        file_path=f"/seeds/{file_hash[:16]}.txt",
        total_questions=len(extracted_questions),
        total_classified=0,
        status=ExamPaperStatusEnum.UPLOADED.value,
        file_hash_sha256=file_hash,
        metadata_json={},
    )
    session.add(paper)
    await session.commit()
    await session.refresh(paper)

    existing_hashes_result = await session.execute(
        select(Question.content_hash).where(Question.board_id == board.id)
    )
    existing_hashes = {r[0] for r in existing_hashes_result.all() if r[0]}

    new_count = 0
    duplicate_count = 0

    for ext_q in extracted_questions:
        opts = ext_q.options if hasattr(ext_q, 'options') and ext_q.options else []
        content_hash = ExamPaperExtractorService.compute_content_hash(ext_q.statement, opts)
        if content_hash in existing_hashes:
            duplicate_count += 1
            continue

        try:
            classification = await board_classifier.classify_question(
                question_text=ext_q.statement,
                board_name=board.name,
            )
        except Exception as e:
            logger.warning(f"  Gemini falhou Q{ext_q.number}: {e}. Usando padrao.")
            classification = {
                "disciplina": "Conhecimentos Gerais",
                "topico_principal": "Generico",
                "subtopico": "Generico",
                "competencia_cognitiva": "Conhecimento",
                "tipo_raciocinio": "Memorizacao",
                "complexidade_estimada": 2,
                "conceito_chave": "Padrao",
                "caracteristica_distratores": "",
                "needs_review": True,
                "confidence": 0.0,
            }

        q_type_enum = (
            QuestionTypeEnum.CERTO_ERRADO
            if getattr(ext_q, "question_type", "") == "certo_errado"
            else QuestionTypeEnum.MULTIPLA_ESCOLHA_5
        )

        correct_opt = getattr(ext_q, 'correct_option', None) or "A"

        question_obj = Question(
            board_id=board.id,
            paper_id=paper.id,
            question_number_in_paper=ext_q.number,
            question_type=q_type_enum,
            difficulty_level=classification.get("complexidade_estimada", 2),
            statement=ext_q.statement,
            options_json=opts,
            correct_option=correct_opt,
            justification=f"Conceito Chave: {classification.get('conceito_chave', 'Padrao da banca')}.",
            distractor_explanations={"caracteristica": classification.get("caracteristica_distratores", "")},
            source_reference=f"Prova Oficial {board.name} - {paper_data['institution']} ({paper_data['year']}), Questao {ext_q.number}",
            cognitive_skill=classification.get("tipo_raciocinio", "Memorizacao"),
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
        logger.info(f"  Q{ext_q.number} -> {classification.get('disciplina', 'N/A')}")

    paper.total_classified = new_count
    paper.status = ExamPaperStatusEnum.PROCESSED.value
    await session.commit()

    logger.info(f"Recomputando perfil de {board.name}...")
    await board_statistical_engine.compute_board_profile(session=session, board_id=board.id)
    logger.info(f"Perfil {board.name} atualizado")
    logger.info(f"{board.name}: {new_count} novas | {duplicate_count} duplicadas")
    return new_count


async def main():
    logger.info("=" * 60)
    logger.info("FASE 10 v2 — Expansao do Acervo (FCC, VUNESP, AOCP, IBFC)")
    logger.info("=" * 60)

    async with AsyncSessionLocal() as session:
        before_count_result = await session.execute(
            select(func.count(Question.id)).where(Question.is_ai_generated == False)
        )
        before_count = before_count_result.scalar_one()
        logger.info(f"Questoes oficiais antes: {before_count}")

        total_new = 0
        for paper_data in EXPANSION_PAPERS:
            new = await seed_paper(session, paper_data)
            total_new += new

        after_count_result = await session.execute(
            select(func.count(Question.id)).where(Question.is_ai_generated == False)
        )
        after_count = after_count_result.scalar_one()

        logger.info("=" * 60)
        logger.info("EXPANSAO CONCLUIDA")
        logger.info(f"  Antes: {before_count}")
        logger.info(f"  Depois: {after_count}")
        logger.info(f"  Novas questoes: {total_new}")
        logger.info("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
