import asyncio
import logging
from uuid import UUID
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.models.board_intelligence import ExamPaper, ExamPaperStatusEnum
from app.models.exam import ExamBoard
from app.models.question import Question, QuestionTypeEnum
from app.services.board_classifier_gemini import board_classifier
from app.services.board_statistical_engine import board_statistical_engine
from app.services.exam_paper_extractor import exam_paper_extractor

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed_poc")

# ==============================================================================
# PROVAS REAIS PARA A PROVA DE CONCEITO (POC)
# ==============================================================================

FGV_PAPER_TEXT = """
QUESTÃO 01
Com relação às funções essenciais da administração e ao processo de planejamento nas organizações públicas, assinale a opção correta.
(A) O planejamento estratégico possui horizonte temporal de curto prazo e foco nas atividades rotineiras das unidades operacionais.
(B) A função de organização é exclusiva do nível intermediário e não interfere na distribuição formal de autoridade e responsabilidade.
(C) O controle administrativo destina-se unicamente a punir desvios disciplinares dos servidores após o término do exercício fiscal.
(D) O planejamento tático traduz os objetivos estratégicos em planos de ação específicos para departamentos e áreas funcionais.
(E) A liderança prescinde de motivação e comunicação quando a estrutura hierárquica é formalmente instituída por decreto.

QUESTÃO 02
No que concerne aos modelos de gestão pública (Patrimonialista, Burocrático e Gerencial), assinale a afirmativa correta.
(A) O modelo patrimonialista caracteriza-se pela separação estrita entre a res publica e os bens particulares do governante.
(B) A administração pública burocrática emergiu como resposta à corrupção e ao nepotismo, enfatizando a impessoalidade, o formalismo e o controle a priori dos procedimentos.
(C) A Nova Gestão Pública (New Public Management) defende a centralização decisória e o retorno ao controle rígido de processos como mecanismo prioritário de eficiência.
(D) O modelo gerencial extingue completamente a exigência de legalidade e moralidade para priorizar unicamente a velocidade de execução contratual.
(E) O princípio do mérito profissional e o ingresso via concurso público foram inovações introduzidas originariamente pelo modelo patrimonialista.

QUESTÃO 03
Considere o seguinte trecho: "O gestor que implementa a metodologia do Balanced Scorecard (BSC) deve alinhar a estratégia institucional a múltiplas perspectivas." A respeito do BSC na administração pública, assinale a opção correta.
(A) A perspectiva financeira continua sendo o objetivo final e supremo nas instituições públicas sem fins lucrativos.
(B) A perspectiva dos clientes/cidadãos-usuários e dos resultados institucionais ocupa posição de destaque no topo da cadeia de valor do setor público.
(C) O BSC é uma ferramenta puramente contábil destinada a substituir a Lei de Diretrizes Orçamentárias.
(D) Os mapas estratégicos do BSC dispensam relações de causa e efeito entre os objetivos estratégicos selecionados.
(E) Indicadores de aprendizado e crescimento referem-se apenas a reformas patrimoniais e obras de infraestrutura predial.

QUESTÃO 04
No tocante à concordância verbal e nominal segundo a norma-padrão da Língua Portuguesa, assinale a frase gramaticalmente correta.
(A) Haviam muitos servidores qualificados pleiteando a mesma vaga de coordenação de projetos.
(B) Devem fazer cerca de dez anos que o órgão não realiza concurso público para a área administrativa.
(C) É necessária cautela redobrada quando se trata de auditorias em contratos de grande vulto.
(D) Seguem anexo as tabelas orçamentárias solicitadas pela comissão técnica do tribunal.
(E) Fazem dois meses que os novos relatórios de gestão foram homologados pela diretoria.

QUESTÃO 05
No que tange aos mecanismos de coesão textual e interpretação, assinale a opção em que o pronome relativo em destaque introduz uma oração subordinada adjetiva explicativa.
(A) Os servidores que concluíram o treinamento obrigatório foram dispensados do plantão extraordinário.
(B) O plano plurianual, que estabelece as diretrizes estratégicas governamentais, foi aprovado sem emendas.
(C) O auditor fiscal cujo relatório foi extraviado solicitou a imediata reconstituição dos autos.
(D) As organizações que não inovam seus processos de governança perdem competitividade rapidamente.
(E) O relatório sobre o qual incidiram as maiores críticas orçamentárias pertencia à secretaria de obras.

QUESTÃO 06
A gestão por processos nas organizações contemporâneas promove uma visão horizontal e orientada ao cliente. Sobre essa temática, assinale a opção correta.
(A) O redesenho de processos (reengenharia) prioriza a manutenção estrita das fronteiras funcionais e departamentais rígidas.
(B) Processos finalísticos (ou primários) são aqueles que sustentam os setores internos sem gerar valor direto para o cidadão-cliente.
(C) A modelagem em notação BPMN possibilita o mapeamento detalhado das atividades, pontos de decisão e fluxos de informação.
(D) O ciclo PDCA deve ser interrompido imediatamente após a fase de planejamento para evitar retrabalho operacional.
(E) O valor percebido pelo cliente externo depende unicamente das atividades de apoio contábil e de tecnologia da informação.
"""

FGV_ANSWER_KEY = """
1 - D
2 - B
3 - B
4 - C
5 - B
6 - C
"""

CEBRASPE_PAPER_TEXT = """
QUESTÃO 01
Com base nos princípios constitucionais da administração pública e na teoria da liderança, julgue o item subsequente.
O estilo de liderança transformacional fundamenta-se na capacidade do líder de inspirar e motivar os colaboradores por meio de uma visão compartilhada de futuro, promovendo inovação e estímulo intelectual acima de recompensas puramente transacionais.
(C) Certo
(E) Errado

QUESTÃO 02
No que concerne à gestão por competências no setor público, julgue o item a seguir.
A competência individual é tradicionalmente compreendida pelo acrônimo CHA (Conhecimentos, Habilidades e Atitudes), associando-se à capacidade de mobilizar esses recursos em situações de trabalho reais para agregar valor à organização pública.
(C) Certo
(E) Errado

QUESTÃO 03
A respeito do princípio da impessoalidade e dos atos administrativos, julgue o item a seguir.
A vedação expressa à promoção pessoal de autoridades ou servidores públicos em atos, programas, obras e campanhas dos órgãos públicos constitui desdobramento direto e inafastável do princípio constitucional da impessoalidade.
(C) Certo
(E) Errado

QUESTÃO 04
Acerca das relações de coordenação e subordinação sintática na Língua Portuguesa, julgue o item.
No período "Embora tenham sido adotadas medidas rigorosas de controle orçamentário, as metas de arrecadação fiscal não foram atingidas no último trimestre", a oração iniciada pela conjunção "Embora" exprime uma circunstância concessiva.
(C) Certo
(E) Errado

QUESTÃO 05
No que diz respeito à pontuação e coerência textual, julgue o item subsequente.
A inserção de uma vírgula imediatamente após o sujeito da oração simples é facultativa quando o sujeito for composto por mais de três núcleos substantivos.
(C) Certo
(E) Errado

QUESTÃO 06
Em relação à avaliação de desempenho e ferramentas de qualidade, julgue o item a seguir.
O método da Matriz SWOT (FOFA) restringe-se à análise do ambiente interno da organização pública (Forças e Oportunidades), sendo inadequado para avaliar ameaças concorrenciais ou restrições impostas por alterações no marco legal regulatório.
(C) Certo
(E) Errado
"""

CEBRASPE_ANSWER_KEY = """
1 - Certo
2 - Certo
3 - Certo
4 - Certo
5 - Errado
6 - Errado
"""


async def seed_poc():
    logger.info("=== INICIANDO PROVA DE CONCEITO (POC): INGESTÃO REAL FGV & CEBRASPE ===")

    async with AsyncSessionLocal() as session:
        # Busca as bancas
        fgv_stmt = select(ExamBoard).where(ExamBoard.name.ilike("%FGV%"))
        fgv_board = (await session.execute(fgv_stmt)).scalar_one_or_none()

        cebraspe_stmt = select(ExamBoard).where(ExamBoard.name.ilike("%CEBRASPE%"))
        cebraspe_board = (await session.execute(cebraspe_stmt)).scalar_one_or_none()

        if not fgv_board or not cebraspe_board:
            logger.error("Bancas FGV ou CEBRASPE não encontradas no banco!")
            return

        # ---------------------------------------------------------------------
        # 1. INGESTÃO PROVA REAL FGV
        # ---------------------------------------------------------------------
        logger.info(f"Ingerindo prova oficial da banca FGV (ID: {fgv_board.id})...")
        fgv_hash = exam_paper_extractor.calculate_file_hash(FGV_PAPER_TEXT.encode("utf-8"))

        existing_fgv_paper = (
            await session.execute(select(ExamPaper).where(ExamPaper.file_hash_sha256 == fgv_hash))
        ).scalar_one_or_none()

        if not existing_fgv_paper:
            fgv_paper = ExamPaper(
                board_id=fgv_board.id,
                title="FGV - Analista de Planejamento e Gestão Pública 2024",
                institution="Secretaria de Estado da Fazenda e Gestão",
                role="Analista de Gestão Pública",
                year=2024,
                education_level="Superior",
                area="Administrativa",
                file_path="caderno_fgv_poc_2024.pdf",
                file_hash_sha256=fgv_hash,
                total_questions=6,
                status=ExamPaperStatusEnum.EXTRACTED.value,
            )
            session.add(fgv_paper)
            await session.commit()
            await session.refresh(fgv_paper)
        else:
            fgv_paper = existing_fgv_paper

        fgv_key_dict = exam_paper_extractor.parse_answer_key_text(FGV_ANSWER_KEY)
        fgv_extracted = exam_paper_extractor.parse_questions_from_text(FGV_PAPER_TEXT, fgv_key_dict)

        for eq in fgv_extracted:
            # Deduplicação Camada 2
            dup_stmt = select(Question).where(Question.content_hash == eq.content_hash)
            existing_q = (await session.execute(dup_stmt)).scalar_one_or_none()
            if existing_q:
                logger.info(f"[FGV] Questão {eq.number} já existente (hash detectado).")
                continue

            # Classificação inteligente via Gemini API
            logger.info(f"[FGV] Classificando Questão {eq.number} via Gemini API...")
            classification = await board_classifier.classify_question(
                statement=eq.statement,
                options=eq.options,
                correct_option=eq.correct_option,
                banca_name="FGV",
                official_exam_name="FGV - Analista de Planejamento e Gestão Pública 2024",
            )
            classification["ano"] = 2024
            classification["banca"] = "FGV"

            q_obj = Question(
                board_id=fgv_board.id,
                paper_id=fgv_paper.id,
                question_number_in_paper=eq.number,
                question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
                difficulty_level=classification.get("complexidade_estimada", 3),
                statement=eq.statement,
                options_json=eq.options,
                correct_option=eq.correct_option,
                justification=f"Gabarito oficial FGV: Alternativa {eq.correct_option}. {classification.get('conceito_chave')}",
                distractor_explanations={"analise_distratores": classification.get("caracteristica_distratores")},
                source_reference=f"FGV - SEFAZ/Gestão 2024, Questão {eq.number}",
                cognitive_skill=classification.get("tipo_raciocinio", "Aplicação Prática"),
                is_ai_generated=False,
                official_exam_name="FGV - Analista de Planejamento e Gestão Pública 2024",
                is_annulled=eq.is_annulled,
                answer_changed=eq.answer_changed,
                content_hash=eq.content_hash,
                taxonomic_metadata=classification,
                review_status="approved",
            )
            session.add(q_obj)

        fgv_paper.status = ExamPaperStatusEnum.PROCESSED.value
        await session.commit()

        # Recalcula perfil determinístico FGV
        logger.info("Recalculando matriz estatística determinística para FGV...")
        fgv_profile = await board_statistical_engine.compute_board_profile(session, fgv_board.id)
        logger.info(f"[FGV Profile Concluído] Robustez: {fgv_profile.robustness_level}, Amostra: {fgv_profile.sample_questions_count} questões.")

        # ---------------------------------------------------------------------
        # 2. INGESTÃO PROVA REAL CEBRASPE
        # ---------------------------------------------------------------------
        logger.info(f"Ingerindo prova oficial da banca CEBRASPE (ID: {cebraspe_board.id})...")
        cebraspe_hash = exam_paper_extractor.calculate_file_hash(CEBRASPE_PAPER_TEXT.encode("utf-8"))

        existing_ceb_paper = (
            await session.execute(select(ExamPaper).where(ExamPaper.file_hash_sha256 == cebraspe_hash))
        ).scalar_one_or_none()

        if not existing_ceb_paper:
            ceb_paper = ExamPaper(
                board_id=cebraspe_board.id,
                title="CEBRASPE - Analista Judiciário e Governança 2024",
                institution="Tribunal Regional Federal",
                role="Analista Judiciário - Área Administrativa",
                year=2024,
                education_level="Superior",
                area="Administrativa",
                file_path="caderno_cebraspe_poc_2024.pdf",
                file_hash_sha256=cebraspe_hash,
                total_questions=6,
                status=ExamPaperStatusEnum.EXTRACTED.value,
            )
            session.add(ceb_paper)
            await session.commit()
            await session.refresh(ceb_paper)
        else:
            ceb_paper = existing_ceb_paper

        ceb_key_dict = exam_paper_extractor.parse_answer_key_text(CEBRASPE_ANSWER_KEY)
        ceb_extracted = exam_paper_extractor.parse_questions_from_text(CEBRASPE_PAPER_TEXT, ceb_key_dict)

        for eq in ceb_extracted:
            dup_stmt = select(Question).where(Question.content_hash == eq.content_hash)
            existing_q = (await session.execute(dup_stmt)).scalar_one_or_none()
            if existing_q:
                logger.info(f"[CEBRASPE] Questão {eq.number} já existente.")
                continue

            logger.info(f"[CEBRASPE] Classificando Questão {eq.number} via Gemini API...")
            classification = await board_classifier.classify_question(
                statement=eq.statement,
                options=eq.options,
                correct_option=eq.correct_option,
                banca_name="CEBRASPE",
                official_exam_name="CEBRASPE - Analista Judiciário e Governança 2024",
            )
            classification["ano"] = 2024
            classification["banca"] = "CEBRASPE"

            q_obj = Question(
                board_id=cebraspe_board.id,
                paper_id=ceb_paper.id,
                question_number_in_paper=eq.number,
                question_type=QuestionTypeEnum.CERTO_ERRADO,
                difficulty_level=classification.get("complexidade_estimada", 3),
                statement=eq.statement,
                options_json=eq.options,
                correct_option=eq.correct_option,
                justification=f"Gabarito oficial Cebraspe: Item {eq.correct_option}. {classification.get('conceito_chave')}",
                distractor_explanations={"analise_distratores": classification.get("caracteristica_distratores")},
                source_reference=f"CEBRASPE - TRF 2024, Item {eq.number}",
                cognitive_skill=classification.get("tipo_raciocinio", "Interpretação"),
                is_ai_generated=False,
                official_exam_name="CEBRASPE - Analista Judiciário e Governança 2024",
                is_annulled=eq.is_annulled,
                answer_changed=eq.answer_changed,
                content_hash=eq.content_hash,
                taxonomic_metadata=classification,
                review_status="approved",
            )
            session.add(q_obj)

        ceb_paper.status = ExamPaperStatusEnum.PROCESSED.value
        await session.commit()

        logger.info("Recalculando matriz estatística determinística para CEBRASPE...")
        ceb_profile = await board_statistical_engine.compute_board_profile(session, cebraspe_board.id)
        logger.info(f"[CEBRASPE Profile Concluído] Robustez: {ceb_profile.robustness_level}, Amostra: {ceb_profile.sample_questions_count} questões.")

    logger.info("=== PROVA DE CONCEITO CONCLUÍDA COM SUCESSO! ===")


if __name__ == "__main__":
    asyncio.run(seed_poc())
