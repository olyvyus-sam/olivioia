import re
import unicodedata
import uuid
from pathlib import Path
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.user import User
from app.schemas.exam import (
    DisciplineRead,
    ExamBoardRead,
    ExamCreate,
    ExamNoticeRead,
    ExamRead,
    NoticeDiffResponse,
)
from app.services.document_parser import DocumentParserService
from app.services.exam_notice_parser import ExamNoticeParserService

router = APIRouter()


def _slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value or "")
    ascii_str = normalized.encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_str).strip("-")
    return slug


@router.post("", response_model=ExamRead, status_code=status.HTTP_201_CREATED)
async def create_exam(
    exam_in: ExamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Cadastra um novo concurso de interesse na plataforma."""
    # Localiza ou cadastra a banca examinadora
    board_id = None
    if exam_in.board_name:
        board_res = await db.execute(select(ExamBoard).where(ExamBoard.name == exam_in.board_name.upper()))
        board = board_res.scalar_one_or_none()
        if not board:
            board = ExamBoard(name=exam_in.board_name.upper(), description="Cadastrada automaticamente")
            db.add(board)
            await db.flush()
        board_id = board.id

    exam = Exam(
        title=exam_in.title,
        organization=exam_in.organization,
        year=exam_in.year,
        state=exam_in.state,
        board_id=board_id,
        is_active=True,
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)

    # Recarrega com relacionamentos
    stmt = select(Exam).where(Exam.id == exam.id).options(selectinload(Exam.notices))
    res = await db.execute(stmt)
    return res.scalar_one()


@router.get("", response_model=List[ExamRead])
async def list_exams(
    db: AsyncSession = Depends(get_db),
    skip: int = 0,
    limit: int = 50,
):
    """Lista os concursos cadastrados com suas versões de editais."""
    stmt = (
        select(Exam)
        .options(
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
            selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
        )
        .offset(skip)
        .limit(limit)
        .order_by(Exam.created_at.desc())
    )
    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/boards", response_model=List[ExamBoardRead])
async def list_exam_boards(
    db: AsyncSession = Depends(get_db),
):
    """Lista todas as bancas examinadoras cadastradas com seus perfis e tendências."""
    stmt = select(ExamBoard).order_by(ExamBoard.name.asc())
    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/{exam_id}", response_model=ExamRead)
async def get_exam(
    exam_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Retorna detalhes completos do concurso por UUID ou slug amigável."""
    options = [
        selectinload(Exam.notices).selectinload(ExamNotice.positions),
        selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
    ]
    exam = None
    try:
        parsed_uuid = uuid.UUID(exam_id)
        stmt = select(Exam).where(Exam.id == parsed_uuid).options(*options)
        res = await db.execute(stmt)
        exam = res.scalar_one_or_none()
    except ValueError:
        target_slug = _slugify(exam_id)
        stmt = select(Exam).options(*options).order_by(Exam.created_at.desc())
        res = await db.execute(stmt)
        all_exams = res.scalars().all()
        for candidate in all_exams:
            cand_slug = _slugify(candidate.title)
            cand_slug_year = _slugify(f"{candidate.title}-{candidate.year}")
            if target_slug in (cand_slug, cand_slug_year):
                exam = candidate
                break

    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado.")
    return exam


@router.post("/{exam_id}/notices/upload", response_model=ExamNoticeRead, status_code=status.HTTP_201_CREATED)
async def upload_exam_notice(
    exam_id: uuid.UUID,
    file: Annotated[UploadFile, File(...)],
    notice_number: Annotated[str, Form(...)],
    is_rectification: Annotated[bool, Form()] = False,
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
):
    """
    Realiza o upload de um edital ou retificação (PDF),
    executa o parser semântico de regras e gera o conteúdo programático verticalizado.
    """
    exam_res = await db.execute(select(Exam).where(Exam.id == exam_id))
    exam = exam_res.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado.")

    # Salva arquivo localmente
    ext = Path(file.filename or "").suffix.lower()
    storage_dir = Path(settings.STORAGE_DIR) / "notices"
    storage_dir.mkdir(parents=True, exist_ok=True)
    dest_path = storage_dir / f"{uuid.uuid4()}{ext}"
    content_bytes = await file.read()
    dest_path.write_bytes(content_bytes)

    # Conta versões anteriores para determinar a sequência
    count_stmt = select(ExamNotice).where(ExamNotice.exam_id == exam_id)
    count_res = await db.execute(count_stmt)
    existing_notices = count_res.scalars().all()
    version_seq = len(existing_notices) + 1

    # Executa extração semântica do edital
    pages = DocumentParserService.extract_text_from_file(dest_path, file.content_type or "application/pdf")
    parsed_data = ExamNoticeParserService.parse_notice_text(pages)

    # Criação do Edital no banco
    notice = ExamNotice(
        exam_id=exam_id,
        notice_number=notice_number.strip(),
        version_sequence=version_seq,
        is_rectification=is_rectification,
        original_file_path=str(dest_path),
        parsed_metadata={
            "exam_name": parsed_data.exam_name,
            "organization": parsed_data.organization,
            "exam_board": parsed_data.exam_board,
            "registration_start": parsed_data.registration_start_date,
            "registration_end": parsed_data.registration_end_date,
            "test_date": parsed_data.test_date,
            "approval_criteria": parsed_data.approval_criteria,
            "elimination_criteria": parsed_data.elimination_criteria,
            "discursive_rules": parsed_data.discursive_test_rules,
            "source_references": parsed_data.source_references,
        },
    )
    db.add(notice)
    await db.flush()

    # Criação dos Cargos extraídos
    for pos in parsed_data.positions:
        exam_pos = ExamPosition(
            notice_id=notice.id,
            title=pos.title,
            education_level=pos.education_level,
            requirements=pos.requirements,
            salary_raw=pos.salary,
            vacancies_direct=pos.vacancies_direct,
            vacancies_cr=pos.vacancies_cr,
            test_stages={"stages": pos.stages},
        )
        db.add(exam_pos)

    # Criação das Disciplinas e Tópicos do Conteúdo Programático
    for d_idx, disc in enumerate(parsed_data.disciplines):
        db_disc = Discipline(
            notice_id=notice.id,
            name=disc.name,
            weight=disc.weight,
            order_index=d_idx,
        )
        db.add(db_disc)
        await db.flush()

        for t_idx, topic_title in enumerate(disc.topics):
            db_topic = Topic(
                discipline_id=db_disc.id,
                title=topic_title,
                order_index=t_idx,
            )
            db.add(db_topic)

    await db.commit()

    # Recarrega com todas as relações
    full_stmt = (
        select(ExamNotice)
        .where(ExamNotice.id == notice.id)
        .options(
            selectinload(ExamNotice.positions),
            selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
        )
    )
    res = await db.execute(full_stmt)
    return res.scalar_one()


@router.get("/{exam_id}/notices/{notice_id}/diff/{other_notice_id}", response_model=NoticeDiffResponse)
async def compare_notices_diff(
    exam_id: uuid.UUID,
    notice_id: uuid.UUID,
    other_notice_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """
    Compara duas versões do edital (ex: Edital Original v1 vs Retificação v2),
    retornando alterações em datas, vagas e conteúdo programático com alertas.
    """
    stmt = (
        select(ExamNotice)
        .where(ExamNotice.id.in_([notice_id, other_notice_id]), ExamNotice.exam_id == exam_id)
        .options(
            selectinload(ExamNotice.disciplines),
            selectinload(ExamNotice.positions),
        )
    )
    res = await db.execute(stmt)
    notices = {n.id: n for n in res.scalars().all()}

    if notice_id not in notices or other_notice_id not in notices:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Uma ou ambas as versões de edital não foram encontradas.")

    n1 = notices[notice_id]
    n2 = notices[other_notice_id]

    meta1 = {
        **n1.parsed_metadata,
        "notice_number": f"Versão {n1.version_sequence} ({n1.notice_number})",
        "disciplines": [{"name": d.name, "weight": d.weight} for d in n1.disciplines],
    }
    meta2 = {
        **n2.parsed_metadata,
        "notice_number": f"Versão {n2.version_sequence} ({n2.notice_number})",
        "disciplines": [{"name": d.name, "weight": d.weight} for d in n2.disciplines],
    }

    diff_result = ExamNoticeParserService.compare_notice_versions(meta1, meta2)
    return NoticeDiffResponse(**diff_result)


@router.get("/{exam_id}/syllabus", response_model=List[DisciplineRead])
async def get_exam_syllabus(
    exam_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """Retorna a árvore do conteúdo programático verticalizado do edital mais recente."""
    notice_stmt = (
        select(ExamNotice)
        .where(ExamNotice.exam_id == exam_id)
        .order_by(ExamNotice.version_sequence.desc())
        .limit(1)
    )
    notice_res = await db.execute(notice_stmt)
    latest_notice = notice_res.scalar_one_or_none()
    if not latest_notice:
        return []

    disc_stmt = (
        select(Discipline)
        .where(Discipline.notice_id == latest_notice.id)
        .options(selectinload(Discipline.topics))
        .order_by(Discipline.order_index.asc())
    )
    disc_res = await db.execute(disc_stmt)
    return disc_res.scalars().all()
