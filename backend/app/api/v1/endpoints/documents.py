import logging
import os
import shutil
import uuid
from pathlib import Path
from typing import Annotated, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import AsyncSessionLocal, get_db
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.user import User
from app.schemas.document import DocumentRead, DocumentUploadResponse
from app.services.document_parser import DocumentParserService
from app.services.ollama_client import ollama_service
from app.services.qdrant_client import qdrant_service

router = APIRouter()
logger = logging.getLogger(__name__)


async def process_document_pipeline(
    doc_id: uuid.UUID,
    dest_path: Path,
    file_type: str,
    parsed_exam_id: Optional[uuid.UUID],
    parsed_discipline_id: Optional[uuid.UUID],
    user_id: uuid.UUID,
    title: str,
):
    """Pipeline assíncrona em background para parsing, chunking e indexação RAG (Qdrant + Postgres)."""
    async with AsyncSessionLocal() as session:
        stmt = select(Document).where(
            Document.id == doc_id, Document.user_id == user_id,
            Document.status == DocumentStatusEnum.PROCESSING,
            Document.exam_id == parsed_exam_id, Document.discipline_id == parsed_discipline_id,
            Document.storage_path == str(dest_path), Document.file_type == file_type,
        )
        res = await session.execute(stmt)
        doc = res.scalar_one_or_none()
        if not doc:
            logger.error(f"[process_document_pipeline] Documento {doc_id} não encontrado.")
            return

        try:
            pages = DocumentParserService.extract_text_from_file(dest_path, file_type)
            chunks = DocumentParserService.semantic_chunking(pages)

            # Garante a existência da coleção no Qdrant
            await qdrant_service.ensure_collection_exists()

            # Processa em lotes de 15 chunks para alta performance com batch embedding do Ollama
            batch_size = 15
            db_chunks = []
            for i in range(0, len(chunks), batch_size):
                chunk_batch = chunks[i : i + batch_size]
                texts = [ch.text for ch in chunk_batch]
                embeddings = await ollama_service.get_embeddings_batch(texts)

                for ch, vector in zip(chunk_batch, embeddings):
                    point_id = str(uuid.uuid4())
                    payload = {
                        "chunk_id": point_id,
                        "document_id": str(doc.id),
                        "user_id": str(user_id),
                        "exam_id": str(parsed_exam_id) if parsed_exam_id else None,
                        "discipline_id": str(parsed_discipline_id) if parsed_discipline_id else None,
                        "document_title": doc.title,
                        "page_number": ch.page_number,
                        "chapter_or_section": ch.chapter_or_section,
                        "text_content": ch.text,
                    }

                    # Indexa no Qdrant
                    await qdrant_service.upsert_chunk_vector(point_id, vector, payload)

                    # Prepara registro relacional para busca lexical esparsa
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

            session.add_all(db_chunks)
            doc.status = DocumentStatusEnum.COMPLETED
            doc.total_pages = len(pages)
            doc.total_chunks = len(chunks)
            doc.error_message = None
            await session.commit()
            logger.info(f"[process_document_pipeline] Documento {doc_id} concluído com sucesso ({len(chunks)} chunks).")

        except Exception as exc:
            logger.error("Falha na ingestão (%s)", type(exc).__name__)
            doc.status = DocumentStatusEnum.FAILED
            doc.error_message = "Falha ao processar documento."
            await session.commit()


@router.post("/upload", response_model=DocumentUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: Annotated[UploadFile, File(...)],
    title: Annotated[str, Form(...)],
    exam_id: Annotated[Optional[str], Form()] = None,
    discipline_id: Annotated[Optional[str], Form()] = None,
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
):
    """
    Realiza o upload seguro de material de estudo (PDF, TXT, MD, DOCX),
    calcula hash de integridade, grava em disco e delega o parsing, chunking
    e indexação vetorial no Qdrant em background task para resposta imediata sem timeout.
    """
    # 1. Validação de extensão
    ext = Path(file.filename or "").suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Extensão não suportada ({ext}). Extensões permitidas: {', '.join(settings.ALLOWED_EXTENSIONS)}",
        )

    # 2. Leitura segura e cálculo de hash SHA-256
    file_bytes = await file.read()
    if len(file_bytes) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Arquivo excede o limite máximo permitido de {settings.MAX_UPLOAD_SIZE_BYTES // (1024*1024)} MB.",
        )

    file_hash = DocumentParserService.calculate_sha256(file_bytes)

    # 3. Verificação de duplicidade para o mesmo usuário
    dup_stmt = select(Document).where(
        Document.user_id == current_user.id,
        Document.sha256_hash == file_hash,
    )
    dup_res = await db.execute(dup_stmt)
    if dup_res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este material já foi enviado anteriormente para o seu acervo.",
        )

    # 4. Gravação física em diretório isolado de storage
    storage_dir = Path(settings.STORAGE_DIR)
    storage_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid.uuid4()}{ext}"
    dest_path = storage_dir / stored_filename
    dest_path.write_bytes(file_bytes)

    # Parse de UUIDs opcionais
    parsed_exam_id = uuid.UUID(exam_id) if exam_id else None
    parsed_discipline_id = uuid.UUID(discipline_id) if discipline_id else None

    # 5. Registro inicial no PostgreSQL com status PROCESSING
    doc = Document(
        user_id=current_user.id,
        exam_id=parsed_exam_id,
        discipline_id=parsed_discipline_id,
        title=title.strip(),
        original_filename=file.filename or "arquivo_estudo",
        storage_path=str(dest_path),
        file_type=file.content_type or "application/octet-stream",
        file_size_bytes=len(file_bytes),
        sha256_hash=file_hash,
        status=DocumentStatusEnum.PROCESSING,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    # 6. Dispara pipeline de extração e vetorização em background
    background_tasks.add_task(
        process_document_pipeline,
        doc.id,
        dest_path,
        doc.file_type,
        parsed_exam_id,
        parsed_discipline_id,
        current_user.id,
        doc.title,
    )

    return DocumentUploadResponse(
        document=DocumentRead.from_orm(doc),
        message="Material recebido com sucesso. Processamento e indexação semântica em andamento.",
    )


@router.get("", response_model=List[DocumentRead])
async def list_documents(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Optional[uuid.UUID] = None,
):
    """Lista todos os materiais de estudo do estudante autenticado (Isolamento por Usuário)."""
    stmt = select(Document).where(Document.user_id == current_user.id).order_by(Document.created_at.desc())
    if exam_id:
        stmt = stmt.where(Document.exam_id == exam_id)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Remove o documento, seus chunks relacionais e o arquivo físico de storage."""
    stmt = select(Document).where(Document.id == document_id, Document.user_id == current_user.id)
    res = await db.execute(stmt)
    doc = res.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Documento não encontrado.")

    # Remove arquivo físico se existir
    try:
        p = Path(doc.storage_path)
        if p.exists():
            p.unlink()
    except Exception:
        pass

    await db.delete(doc)
    await db.commit()
