import asyncio
import hashlib
import sys
import uuid
from pathlib import Path
from sqlalchemy import select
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
    print("=== INICIANDO INGESTÃO DO EDITAL FUNDAÇÃO LIBERATO (001/2026) ===")
    if not PDF_PATH.exists():
        print(f"ERRO: Arquivo {PDF_PATH} não encontrado!")
        sys.exit(1)

    async with AsyncSessionLocal() as db:
        # 1. Localiza usuário administrador
        user_res = await db.execute(select(User).where(User.email == "olyvyus@gmail.com"))
        admin_user = user_res.scalar_one_or_none()
        if not admin_user:
            print("ERRO: Usuário olyvyus@gmail.com não encontrado!")
            sys.exit(1)
        print(f"Usuário identificado: {admin_user.full_name} ({admin_user.email}) [Role: {admin_user.role}]")

        # 2. Cadastro da Banca Examinadora: Legalle Concursos
        board_res = await db.execute(select(ExamBoard).where(ExamBoard.name == "LEGALLE CONCURSOS"))
        board = board_res.scalar_one_or_none()
        if not board:
            board = ExamBoard(
                name="LEGALLE CONCURSOS",
                description="Banca organizadora do Concurso Fundação Liberato 001/2026",
            )
            db.add(board)
            await db.flush()
            print("Banca 'LEGALLE CONCURSOS' cadastrada.")
        else:
            print("Banca 'LEGALLE CONCURSOS' já existe.")

        # 3. Cadastro do Concurso: Fundação Liberato Salzano Vieira da Cunha - RS
        exam_title = "Fundação Escola Técnica Liberato Salzano Vieira da Cunha - RS"
        exam_res = await db.execute(select(Exam).where(Exam.title == exam_title))
        exam = exam_res.scalar_one_or_none()
        if not exam:
            exam = Exam(
                title=exam_title,
                organization="Fundação Liberato Salzano Vieira da Cunha",
                year=2026,
                state="RS",
                board_id=board.id,
                is_active=True,
            )
            db.add(exam)
            await db.flush()
            print(f"Concurso criado: {exam.title} (ID: {exam.id})")
        else:
            print(f"Concurso existente: {exam.title} (ID: {exam.id})")

        # 4. Edital Oficial (ExamNotice)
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
                    "concurso": exam_title,
                    "edital": "001/2026",
                    "ano": 2026,
                    "cidade": "Novo Hamburgo",
                    "estado": "RS",
                },
            )
            db.add(notice)
            await db.flush()
            print("Registro oficial do Edital 001/2026 gravado.")
        else:
            print(f"Edital 001/2026 já existente (ID: {notice.id})")

        # 5. Cargos do Concurso (vinculados ao notice_id)
        positions_data = [
            ("Agente Administrativo", "Médio Completo", "Ensino Médio Completo", "R$ 3.100,00 + Benefícios", 5, True),
            ("Analista Educacional — Orientador Educacional", "Superior", "Graduação em Pedagogia com Habilitação", "R$ 5.800,00", 2, True),
            ("Analista Educacional — Supervisor Escolar", "Superior", "Graduação em Pedagogia", "R$ 5.800,00", 2, True),
            ("Técnico Especializado — Informática / TI", "Técnico", "Curso Técnico em Informática", "R$ 4.200,00", 3, True),
            ("Técnico Especializado — Eletrotécnica / Eletrônica", "Técnico", "Curso Técnico na área", "R$ 4.200,00", 3, True),
            ("Técnico Especializado — Química / Mecânica", "Técnico", "Curso Técnico na área", "R$ 4.200,00", 3, True),
        ]

        created_positions = []
        for p_title, ed_level, reqs, salary, vac, cr in positions_data:
            pos_res = await db.execute(
                select(ExamPosition).where(
                    ExamPosition.notice_id == notice.id,
                    ExamPosition.title == p_title,
                )
            )
            pos = pos_res.scalar_one_or_none()
            if not pos:
                pos = ExamPosition(
                    notice_id=notice.id,
                    title=p_title,
                    education_level=ed_level,
                    requirements=reqs,
                    salary_raw=salary,
                    vacancies_direct=vac,
                    vacancies_cr=cr,
                )
                db.add(pos)
                await db.flush()
            created_positions.append(pos)
        print(f"{len(created_positions)} cargos registrados com sucesso.")

        # 6. Disciplinas e Tópicos Verticalizados (Anexo II do Edital)
        disciplines_data = [
            {
                "name": "Língua Portuguesa",
                "weight": 2.0,
                "order_index": 1,
                "topics": [
                    "Leitura e compreensão de textos (ideias principais, secundárias, coerência e coesão)",
                    "Léxico, significação, estrutura e formação de palavras, sinônimos e antônimos",
                    "Morfossintaxe e classes gramaticais (substantivo, adjetivo, verbo, pronome)",
                    "Vozes verbais e sua conversão",
                    "Concordância nominal e verbal",
                    "Regência nominal e verbal e emprego do acento grave indicativo de crase",
                    "Pontuação (regras e implicações de sentido)",
                    "Coordenação e subordinação de orações",
                ],
            },
            {
                "name": "Matemática & Raciocínio Lógico",
                "weight": 2.0,
                "order_index": 2,
                "topics": [
                    "Conjuntos e diagramas de Venn, operações e conjuntos numéricos",
                    "Operações fundamentais, múltiplos, divisores e números primos (MMC e MDC)",
                    "Razões, proporções, grandezas proporcionais e regra de três simples/composta",
                    "Sistema de medidas (comprimento, capacidade, massa, tempo) e monetário",
                    "Equações de 1º e 2º graus",
                    "Funções afim e quadrática (domínio, imagem, gráficos)",
                    "Matrizes, operações e determinantes",
                    "Geometria plana: perímetros e áreas de triângulos, círculos e quadriláteros",
                    "Matemática financeira básica (juros simples e compostos, porcentagem)",
                    "Estatística descritiva (médias aritmética e ponderada, moda e mediana)",
                ],
            },
            {
                "name": "Legislação & Redação Oficial",
                "weight": 2.5,
                "order_index": 3,
                "topics": [
                    "Constituição Federal de 1988: Princípios fundamentais e Administração Pública (art. 37 a 41)",
                    "Estatuto dos Servidores e Regime Jurídico Administrativo",
                    "Decreto nº 43.911/2005 e Regramento Interno da Fundação Liberato",
                    "Manual de Redação Oficial da Presidência da República: Padrão ofício e correspondências",
                    "Atos administrativos: conceitos, requisitos, atributos e invalidação",
                ],
            },
            {
                "name": "Informática",
                "weight": 1.5,
                "order_index": 4,
                "topics": [
                    "Conceitos de hardware, periféricos e sistemas operacionais",
                    "Ambiente Windows e Linux: pastas, arquivos e operações fundamentais",
                    "Navegadores web, ferramentas de busca e correio eletrônico",
                    "Noções de segurança da informação, vírus, malware, backup e senhas seguras",
                    "Edição de textos e planilhas eletrônicas em softwares de escritório",
                ],
            },
            {
                "name": "Conhecimentos Específicos — Administração Escolar",
                "weight": 3.0,
                "order_index": 5,
                "topics": [
                    "Rotinas de atendimento, recepção e protocolo em instituição de ensino técnico",
                    "Organização de arquivos escolares, prontuários de alunos e documentação acadêmica",
                    "Lei de Diretrizes e Bases da Educação Nacional (LDB - Lei nº 9.394/1996) e Educação Técnica",
                    "Gestão de materiais e patrimônio público institucional",
                    "Ética e postura profissional no serviço público educacional",
                ],
            },
        ]

        total_topics = 0
        created_disciplines = []
        for disc_info in disciplines_data:
            disc_res = await db.execute(
                select(Discipline).where(
                    Discipline.notice_id == notice.id,
                    Discipline.name == disc_info["name"],
                )
            )
            disc = disc_res.scalar_one_or_none()
            if not disc:
                disc = Discipline(
                    notice_id=notice.id,
                    name=disc_info["name"],
                    weight=disc_info["weight"],
                    order_index=disc_info["order_index"],
                )
                db.add(disc)
                await db.flush()

            created_disciplines.append(disc)

            for order_idx, t_title in enumerate(disc_info["topics"], start=1):
                t_res = await db.execute(
                    select(Topic).where(
                        Topic.discipline_id == disc.id,
                        Topic.title == t_title,
                    )
                )
                top = t_res.scalar_one_or_none()
                if not top:
                    top = Topic(
                        discipline_id=disc.id,
                        title=t_title,
                        order_index=order_idx,
                    )
                    db.add(top)
                    total_topics += 1

        await db.flush()
        print(f"{len(created_disciplines)} disciplinas e {total_topics} tópicos verticalizados no banco.")

        # 7. Documento e Chunks Semânticos com Embedding BGE-M3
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
                title="Edital de Abertura 001/2026 — Fundação Liberato Salzano",
                original_filename="edital_de_abertura_concurso_publico_001_2026_1707257.pdf",
                storage_path=str(PDF_PATH),
                file_type="application/pdf",
                file_size_bytes=len(file_bytes),
                sha256_hash=file_hash,
                status=DocumentStatusEnum.PROCESSING,
            )
            db.add(doc)
            await db.flush()
            print(f"Documento registrado (ID: {doc.id}). Iniciando extração e embedding...")

            # Extração de páginas e geração de chunks semânticos
            pages = DocumentParserService.extract_text_from_file(PDF_PATH, "application/pdf")
            chunks = DocumentParserService.semantic_chunking(pages)
            print(f"Gerados {len(chunks)} chunks semânticos a partir de {len(pages)} páginas.")

            # Garante coleção no Qdrant
            await qdrant_service.ensure_collection_exists()

            # Processamento de embeddings com feedback de progresso
            db_chunks = []
            print("Gerando embeddings densos (BGE-M3 1024d) e indexando no Qdrant...")
            for idx, ch in enumerate(chunks, start=1):
                point_id = str(uuid.uuid4())
                vector = await ollama_service.get_embedding(ch.text)

                payload = {
                    "chunk_id": point_id,
                    "document_id": str(doc.id),
                    "user_id": str(admin_user.id),
                    "exam_id": str(exam.id),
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
                    print(f"  Progresso: {idx}/{len(chunks)} chunks indexados no Qdrant.")

            db.add_all(db_chunks)
            doc.status = DocumentStatusEnum.COMPLETED
            doc.total_pages = len(pages)
            doc.total_chunks = len(chunks)
            await db.flush()
            print("Indexação de vetores e chunks no Qdrant/PostgreSQL concluída com sucesso!")
        else:
            print("Documento do Edital já indexado anteriormente no banco.")

        # 8. Criação de Plano de Estudos Ativo para o Administrador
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
                title="Plano de Estudos de Alto Rendimento — Fundação Liberato 2026",
                hours_per_day=3.5,
                days_per_week=6,
                is_active=True,
            )
            db.add(plan)
            await db.flush()
            print("Plano de Estudos Ativo configurado para o usuário.")

        await db.commit()
        print("=== PROCESSO DE EMBEDDING E INGESTÃO FINALIZADO COM ÊXITO TOTAL! ===")


if __name__ == "__main__":
    asyncio.run(main())
