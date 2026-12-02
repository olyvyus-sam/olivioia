import asyncio
import hashlib
import sys
import uuid
from pathlib import Path
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload

sys.path.insert(0, "/app")

from app.core.database import AsyncSessionLocal
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.adaptive import StudyPlan, StudyPlanItem, StudentTopicMastery
from app.models.user import User
from app.services.document_parser import DocumentParserService
from app.services.ollama_client import ollama_service
from app.services.qdrant_client import qdrant_service

PDF_PATH = Path("/app/storage/edital_liberato_2026.pdf")


async def main():
    print("=" * 70)
    print("🚀 INICIANDO INGESTÃO EXCLUSIVA: PROFESSOR DE SOCIOLOGIA (LIBERATO 001/2026)")
    print("=" * 70)

    if not PDF_PATH.exists():
        print(f"❌ ERRO: Arquivo {PDF_PATH} não encontrado!")
        sys.exit(1)

    async with AsyncSessionLocal() as db:
        # 1. Usuário Administrador
        user_res = await db.execute(select(User).where(User.email == "olyvyus@gmail.com"))
        admin_user = user_res.scalar_one_or_none()
        if not admin_user:
            print("❌ ERRO: Usuário olyvyus@gmail.com não encontrado!")
            sys.exit(1)
        print(f"👤 Administrador Master: {admin_user.full_name} ({admin_user.email}) [Role: {admin_user.role}]")

        # 2. Cadastro da Banca: LEGALLE CONCURSOS
        board_res = await db.execute(select(ExamBoard).where(ExamBoard.name == "LEGALLE CONCURSOS"))
        board = board_res.scalar_one_or_none()
        if not board:
            board = ExamBoard(
                name="LEGALLE CONCURSOS",
                description="Banca organizadora do Concurso Público 001/2026 da Fundação Liberato",
                historical_tendencies={
                    "estilo": "Questões objetivas de múltipla escolha com 5 alternativas",
                    "peso_especificas": "70% do peso total da prova para cargos de docência",
                    "foco_sociologia": "Clássicos, Antropologia, Mundo do Trabalho e Sociologia da Educação no Brasil",
                },
            )
            db.add(board)
            await db.flush()
            print("✅ Banca 'LEGALLE CONCURSOS' cadastrada.")
        else:
            print("ℹ️ Banca 'LEGALLE CONCURSOS' já existente.")

        # 3. Concurso Oficial
        exam_title = "Fundação Liberato — Professor de Sociologia"
        exam_res = await db.execute(select(Exam).where(Exam.title == exam_title))
        exam = exam_res.scalar_one_or_none()
        if not exam:
            exam = Exam(
                title=exam_title,
                organization="Fundação Escola Técnica Liberato Salzano Vieira da Cunha - RS",
                year=2026,
                state="RS",
                board_id=board.id,
                is_active=True,
            )
            db.add(exam)
            await db.flush()
            print(f"✅ Concurso criado: {exam.title} (ID: {exam.id})")
        else:
            print(f"ℹ️ Concurso já existente: {exam.title} (ID: {exam.id})")

        # 4. Edital Oficial 001/2026
        notice_res = await db.execute(
            select(ExamNotice).where(
                ExamNotice.exam_id == exam.id,
                ExamNotice.notice_number == "001/2026",
            )
        )
        notice = notice_res.scalar_one_or_none()
        if not notice:
            notice = ExamNotice(
                exam_id=exam.id,
                notice_number="001/2026",
                version_sequence=1,
                is_rectification=False,
                original_file_path=str(PDF_PATH),
                parsed_metadata={
                    "banca": "Legalle Concursos",
                    "concurso": exam.organization,
                    "edital": "001/2026",
                    "cidade": "Novo Hamburgo",
                    "estado": "RS",
                    "foco": "Professor de Sociologia",
                    "vagas": "1 + Cadastro de Reserva",
                    "remuneracao": "R$ 10.370,94",
                    "carga_horaria": "40h semanais",
                    "estrutura_prova": {
                        "lingua_portuguesa": {"questoes": 10, "peso": 1.0, "minimo": 5},
                        "legislacao": {"questoes": 10, "peso": 1.0, "minimo": 5},
                        "conhecimentos_especificos": {"questoes": 40, "peso": 1.75, "minimo": 20},
                        "total_questoes": 60,
                        "pontuacao_maxima": 90.0,
                        "prova_titulos": 10.0,
                    },
                },
            )
            db.add(notice)
            await db.flush()
            print("✅ Edital Oficial 001/2026 registrado com sucesso.")
        else:
            print(f"ℹ️ Edital 001/2026 já registrado (ID: {notice.id})")

        # 5. CARGO ÚNICO E OBRIGATÓRIO: Analista Educacional: Professor de Sociologia
        pos_title = "Analista Educacional: Professor de Sociologia"
        pos_res = await db.execute(
            select(ExamPosition).where(
                ExamPosition.notice_id == notice.id,
                ExamPosition.title == pos_title,
            )
        )
        pos = pos_res.scalar_one_or_none()
        if not pos:
            pos = ExamPosition(
                notice_id=notice.id,
                title=pos_title,
                education_level="Nível Superior (Licenciatura / Bacharelado c/ R2)",
                requirements=(
                    "Diploma de conclusão de Curso de Licenciatura Plena em Ciências Sociais, "
                    "de Licenciatura Plena em Sociologia, OU de Curso de Bacharelado em Ciências Sociais / "
                    "Sociologia acrescido de Programa Especial de Formação Pedagógica Docente (R2)."
                ),
                salary_raw="R$ 10.370,94",
                vacancies_direct=1,
                vacancies_cr=True,
                test_stages={
                    "etapa_1": "Prova Teórico-Objetiva (Eliminatória e Classificatória) - 60 questões",
                    "etapa_2": "Prova de Títulos (Classificatória) - até 10 pontos",
                },
            )
            db.add(pos)
            await db.flush()
            print(f"✅ Cargo Único Registrado: {pos.title} | R$ 10.370,94 | 40h")
        else:
            print(f"ℹ️ Cargo já registrado: {pos.title}")

        # 6. DISCIPLINAS E CONTEÚDOS VERTICALIZADOS EXATOS DO EDITAL
        curriculum_data = [
            {
                "name": "Conhecimentos Específicos: Professor de Sociologia",
                "weight": 1.75,
                "order_index": 1,
                "topics": [
                    "a. Pensadores da educação e história da educação",
                    "b. Elementos da prática pedagógica: planejamento de aula, currículo, regimento, metodologias de ensino, projetos, avaliação, técnicas didáticas. Recursos tecnológicos e educação. Metodologias ativas",
                    "c. Teorias do conhecimento e da aprendizagem em suas diferentes abordagens e concepções pedagógicas. Interdisciplinaridade, multidisciplinaridade, pluridisciplinaridade e transdisciplinaridade. Tipos de conhecimento. Os estágios do desenvolvimento cognitivo. Competências e capacidades. Inteligências Múltiplas. O lúdico na educação",
                    "d. Fundamentos e Surgimento da Sociologia: Contexto sócio-histórico do surgimento da disciplina. A história do saber sociológico. A Sociologia como ciência e sua relação com as demais ciências sociais. Métodos de investigação científica nas ciências sociais",
                    "e. Teorias Sociológicas Clássicas e Contemporâneas: As principais correntes de pensamento sociológico, suas interpretações da realidade e contextos históricos. A relação entre indivíduo e sociedade. Teoria da reprodução social (poder e reprodução social em Pierre Bourdieu). A Escola de Frankfurt. Perspectivas sociológicas frente ao processo de globalização",
                    "f. Antropologia, Cultura e Ideologia: A contribuição da Antropologia à ciência da sociedade. O conceito antropológico de cultura. Identidades e diversidade cultural e étnica. Cultura, ideologia e poder. Os meios de comunicação de massa, as redes sociais e a questão ideológica. Consumo, alienação e sociedade",
                    "g. Estrutura, Dinâmica Social e Desigualdades: Instituições sociais e o processo de socialização. Classes sociais e estratificação. Desigualdades sociais. Movimentos sociais (clássicos e contemporâneos). Problemas sociais contemporâneos: violência, conflitos urbanos e autoritarismos. Violência estrutural, relações de gênero, sexualidade e etnicidade",
                    "h. Estado, Política e Cidadania: Poder, política e o Estado. A globalização e os Estados Nacionais. Organização social na atualidade (pressupostos políticos, sociais, culturais e tecnológicos). Democracia, cidadania e Direitos Humanos no mundo e no Brasil",
                    "i. Trabalho e Meio Ambiente: As mudanças no mundo do trabalho. Experiências de racionalização do trabalho no século XX (Taylorismo, Fordismo e Toyotismo). A relação entre meio ambiente, sociedade e desenvolvimento tecnológico. A questão ambiental no Brasil",
                    "j. Sociologia no Brasil e o Ensino da Disciplina: História da Sociologia no Brasil e o pensamento sociológico brasileiro. Sociologia da Educação: a contribuição dos clássicos e pensadores da área. Sociologia das relações étnico-raciais. A Sociologia como componente curricular na educação básica e suas metodologias de ensino",
                ],
            },
            {
                "name": "Legislação (Nível Superior)",
                "weight": 1.0,
                "order_index": 2,
                "topics": [
                    "a. Lei nº 14.498, de 03 de abril de 2014, que institui o Plano de Empregos, Funções e Salários e cria os empregos permanentes e os empregos e funções em comissão da Fundação Escola Técnica Liberato Salzano Vieira da Cunha",
                    "b. Estatuto da Fundação Escola Técnica Liberato Salzano Vieira da Cunha, aprovado pelo Decreto nº 18.446/1967 e alterado pelo Decreto nº 52.101/2014",
                    "c. Constituição Federal de 1988: Art. 37 (Administração Pública) e Arts. 205 a 214 (Educação)",
                    "d. Decreto-Lei nº 5.452/1943 (CLT) e alterações da Lei nº 13.467/2017: Jornada de trabalho, períodos de descanso e férias",
                    "e. Lei Federal nº 12.288/2010: Políticas públicas de igualdade de oportunidades e combate à discriminação",
                    "f. Lei Estadual RS nº 13.694/2011: Promoção da correção das desigualdades raciais e igualdade de oportunidades no RS",
                    "g. Lei Federal nº 11.340/2006: Lei Maria da Penha",
                    "h. Lei nº 13.146/2015: Lei Brasileira de Inclusão da Pessoa com Deficiência (Estatuto da PcD)",
                    "i. Lei nº 13.709/2018: Lei Geral de Proteção de Dados Pessoais (LGPD)",
                    "j. Lei Federal nº 9.394/1996 (LDB): Com atualizações das Leis 14.533/2023 (Educação Digital) e 14.811/2024 (Segurança Escolar)",
                    "k. Decreto Federal nº 12.603/2025: Política Nacional de Educação Profissional e Tecnológica (PNEPT)",
                    "l. Base Nacional Comum Curricular (BNCC): Etapa Ensino Médio e Educação Profissional Técnica",
                    "m. Lei Federal nº 8.069/1990: Estatuto da Criança e do Adolescente (ECA)",
                ],
            },
            {
                "name": "Língua Portuguesa (Nível Superior)",
                "weight": 1.0,
                "order_index": 3,
                "topics": [
                    "a. Leitura e compreensão de textos: Assunto, estruturação do texto, ideias principais e secundárias, efeitos de sentido, figuras de linguagem, recursos de argumentação, informações implícitas, coesão e coerência textuais",
                    "b. Léxico: Significação de palavras e expressões, substituição lexical, estrutura e formação de palavras, sinônimos, antônimos, parônimos e homônimos",
                    "c. Aspectos linguísticos: Relações morfossintáticas, ortografia e acentuação gráfica oficial, fonemas e grafias, flexões e classes gramaticais, vozes verbais, concordância nominal e verbal, regência e crase, pontuação, coordenação e subordinação",
                ],
            },
        ]

        total_topics_count = 0
        for d_info in curriculum_data:
            disc_res = await db.execute(
                select(Discipline).where(
                    Discipline.notice_id == notice.id,
                    Discipline.name == d_info["name"],
                )
            )
            disc = disc_res.scalar_one_or_none()
            if not disc:
                disc = Discipline(
                    notice_id=notice.id,
                    name=d_info["name"],
                    weight=d_info["weight"],
                    order_index=d_info["order_index"],
                )
                db.add(disc)
                await db.flush()

            for ord_idx, top_title in enumerate(d_info["topics"], start=1):
                t_res = await db.execute(
                    select(Topic).where(
                        Topic.discipline_id == disc.id,
                        Topic.title == top_title,
                    )
                )
                topic = t_res.scalar_one_or_none()
                if not topic:
                    topic = Topic(
                        discipline_id=disc.id,
                        title=top_title,
                        order_index=ord_idx,
                    )
                    db.add(topic)
                    total_topics_count += 1

        await db.flush()
        print(f"✅ {len(curriculum_data)} disciplinas e {total_topics_count} tópicos verticalizados com rigor acadêmico!")

        # 7. Documento no PostgreSQL e Embedding no Qdrant (BGE-M3 1024d)
        file_bytes = PDF_PATH.read_bytes()
        file_hash = DocumentParserService.calculate_sha256(file_bytes)

        doc_res = await db.execute(
            select(Document).where(
                Document.sha256_hash == file_hash,
                Document.user_id == admin_user.id,
            )
        )
        doc = doc_res.scalar_one_or_none()

        if not doc:
            doc = Document(
                user_id=admin_user.id,
                exam_id=exam.id,
                title="Edital Completo 001/2026 — Fundação Liberato (Prof. de Sociologia)",
                original_filename="edital_de_abertura_concurso_publico_001_2026_1707257.pdf",
                storage_path=str(PDF_PATH),
                file_type="application/pdf",
                file_size_bytes=len(file_bytes),
                sha256_hash=file_hash,
                status=DocumentStatusEnum.PROCESSING,
            )
            db.add(doc)
            await db.flush()
            print(f"✅ Documento criado (ID: {doc.id}). Iniciando pipeline de extração e vetorização...")

            # Extração de páginas e geração de chunks semânticos
            pages = DocumentParserService.extract_text_from_file(PDF_PATH, "application/pdf")
            chunks = DocumentParserService.semantic_chunking(pages)
            print(f"📄 {len(pages)} páginas processadas ➔ {len(chunks)} chunks semânticos gerados.")

            # Garante coleção no Qdrant
            await qdrant_service.ensure_collection_exists()

            # Processamento de embeddings com feedback de progresso
            db_chunks = []
            print("🧠 Gerando embeddings densos locais com BGE-M3 (1024 dimensões) via Ollama...")
            for idx, ch in enumerate(chunks, start=1):
                point_id = str(uuid.uuid4())
                vector = await ollama_service.get_embedding(ch.text)

                payload = {
                    "chunk_id": point_id,
                    "document_id": str(doc.id),
                    "user_id": str(admin_user.id),
                    "exam_id": str(exam.id),
                    "cargo": pos_title,
                    "document_title": doc.title,
                    "page_number": ch.page_number,
                    "chapter_or_section": ch.chapter_or_section,
                    "text_content": ch.text,
                }

                await qdrant_service.upsert_chunk_vector(point_id, vector, payload)

                db_chunk = DocumentChunk(
                    document_id=doc.id,
                    qdrant_point_id=point_id,
                    chunk_index=ch.chunk_index,
                    page_number=ch.page_number,
                    chapter_or_section=ch.chapter_or_section,
                    text_content=ch.text,
                    token_count_estimate=ch.token_count_estimate,
                    metadata_payload=payload,
                )
                db_chunks.append(db_chunk)

                if idx % 20 == 0 or idx == len(chunks):
                    print(f"   [Vetorização] {idx}/{len(chunks)} chunks incorporados com sucesso.")

            db.add_all(db_chunks)
            doc.status = DocumentStatusEnum.COMPLETED
            doc.total_pages = len(pages)
            doc.total_chunks = len(chunks)
            await db.flush()
            print("🎯 Todos os vetores indexados no Qdrant e registrados no PostgreSQL!")
        else:
            print("ℹ️ Documento do Edital já indexado.")

        # 8. Plano de Estudos Personalizado para o Administrador
        plan_res = await db.execute(
            select(StudyPlan).where(
                StudyPlan.user_id == admin_user.id,
                StudyPlan.exam_id == exam.id,
            )
        )
        plan = plan_res.scalar_one_or_none()
        if not plan:
            plan = StudyPlan(
                user_id=admin_user.id,
                exam_id=exam.id,
                title="Plano de Estudos de Alto Rendimento — Professor de Sociologia 2026",
                hours_per_day=4.0,
                days_per_week=6,
                is_active=True,
            )
            db.add(plan)
            await db.flush()
            print("✅ Plano de Estudos Ativo configurado para Professor de Sociologia.")

        await db.commit()
        print("=" * 70)
        print("🎉 EMBEDDING E VERTICALIZAÇÃO DO EDITAL CONCLUÍDOS COM SUCESSO TOTAL!")
        print("=" * 70)


if __name__ == "__main__":
    asyncio.run(main())
