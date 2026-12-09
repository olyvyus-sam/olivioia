import uuid
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.summary import StudySummary, SummaryTypeEnum
from app.models.user import User
from app.schemas.summary import (
    StudySummaryCreateRequest,
    StudySummaryRead,
    StudySummarySave,
    StudySummaryUpdate,
)
from app.services.access_control import access_control_service
from app.services.pdf_export import PDFExportService
from app.services.summary_generator import summary_generator

router = APIRouter()


@router.post("/generate", response_model=StudySummaryRead, status_code=status.HTTP_201_CREATED)
async def generate_and_save_summary(
    request: StudySummaryCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Gera um novo resumo pedagógico com IA (protegido pelo controle de acesso de 7 dias).
    """
    await access_control_service.enforce_active_access(db, current_user)
    discipline_id = request.discipline_id
    topic_id = None
    official_topic = None
    if request.exam_id is not None:
        from app.services.ssot_engine import enforce_module_readiness, require_ssot_topic
        snapshot = await enforce_module_readiness(
            db,
            request.exam_id,
            "resumos_edital",
            position_id=request.position_id,
            notice_id=request.notice_id,
            user_id=current_user.id,
        )
        discipline, official_topic = require_ssot_topic(snapshot, request.topic_title, discipline_id)
        discipline_id = uuid.UUID(discipline["id"])
        topic_id = uuid.UUID(official_topic["id"])

    res = await summary_generator.generate_summary(
        db=db,
        user_id=current_user.id,
        topic_title=request.topic_title,
        summary_type=request.summary_type,
        exam_id=request.exam_id,
        discipline_id=discipline_id,
        official_topic=official_topic,
    )

    summary = StudySummary(
        user_id=current_user.id,
        exam_id=request.exam_id,
        discipline_id=discipline_id,
        topic_id=topic_id,
        title=res["title"],
        summary_type=request.summary_type,
        content_markdown=res["content_markdown"],
        sources_cited_json={"sources": res["sources_cited"]},
        tags=res["tags"],
        is_favorite=False,
    )
    db.add(summary)
    await db.commit()
    await db.refresh(summary)
    return summary


@router.post("", response_model=StudySummaryRead, status_code=status.HTTP_201_CREATED)
async def create_custom_summary(
    summary_in: StudySummarySave,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    await access_control_service.enforce_active_access(db, current_user)
    summary = StudySummary(
        user_id=current_user.id,
        exam_id=summary_in.exam_id,
        discipline_id=summary_in.discipline_id,
        topic_id=summary_in.topic_id,
        title=summary_in.title,
        summary_type=summary_in.summary_type,
        content_markdown=summary_in.content_markdown,
        tags=summary_in.tags,
        is_favorite=summary_in.is_favorite,
    )
    db.add(summary)
    await db.commit()
    await db.refresh(summary)
    return summary


@router.get("", response_model=List[StudySummaryRead])
async def list_summaries(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    summary_type: Optional[SummaryTypeEnum] = None,
    exam_id: Optional[uuid.UUID] = None,
    is_favorite: Optional[bool] = None,
):
    """Seus materiais e histórico permanecem salvos e consultáveis após o período de teste."""
    stmt = (
        select(StudySummary)
        .where(StudySummary.user_id == current_user.id)
        .order_by(StudySummary.created_at.desc())
    )
    if summary_type:
        stmt = stmt.where(StudySummary.summary_type == summary_type)
    if exam_id:
        stmt = stmt.where(StudySummary.exam_id == exam_id)
    if is_favorite is not None:
        stmt = stmt.where(StudySummary.is_favorite == is_favorite)

    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/{summary_id}", response_model=StudySummaryRead)
async def get_summary(
    summary_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    stmt = select(StudySummary).where(
        StudySummary.id == summary_id,
        StudySummary.user_id == current_user.id,
    )
    res = await db.execute(stmt)
    summary = res.scalar_one_or_none()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resumo não encontrado.")
    return summary


@router.put("/{summary_id}", response_model=StudySummaryRead)
async def update_summary(
    summary_id: uuid.UUID,
    update_in: StudySummaryUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    stmt = select(StudySummary).where(
        StudySummary.id == summary_id,
        StudySummary.user_id == current_user.id,
    )
    res = await db.execute(stmt)
    summary = res.scalar_one_or_none()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resumo não encontrado.")

    if update_in.title is not None:
        summary.title = update_in.title
    if update_in.content_markdown is not None:
        summary.content_markdown = update_in.content_markdown
    if update_in.is_favorite is not None:
        summary.is_favorite = update_in.is_favorite
    if update_in.tags is not None:
        summary.tags = update_in.tags

    await db.commit()
    await db.refresh(summary)
    return summary


@router.delete("/{summary_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_summary(
    summary_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    stmt = select(StudySummary).where(
        StudySummary.id == summary_id,
        StudySummary.user_id == current_user.id,
    )
    res = await db.execute(stmt)
    summary = res.scalar_one_or_none()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resumo não encontrado.")

    await db.delete(summary)
    await db.commit()


@router.get("/{summary_id}/export-pdf")
async def export_summary_pdf(
    summary_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    stmt = select(StudySummary).where(
        StudySummary.id == summary_id,
        StudySummary.user_id == current_user.id,
    )
    res = await db.execute(stmt)
    summary = res.scalar_one_or_none()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resumo não encontrado.")

    printable_html = PDFExportService.markdown_to_printable_html(
        title=summary.title,
        content_markdown=summary.content_markdown,
        summary_type=summary.summary_type.value,
    )
    return Response(content=printable_html, media_type="text/html")
