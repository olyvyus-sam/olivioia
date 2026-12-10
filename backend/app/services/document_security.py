"""
Camada de Segurança Documental, Deduplicação SHA-256, Proteção Anti-SSRF,
Blindagem Anti-Prompt-Injection e Limpeza Segura de Arquivos Temporários do Olívio AI.
"""
from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import os
import pathlib
import re
import shutil
import socket
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import httpx
from pypdf import PdfReader
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

JOURNEY_TEMP_DIR = pathlib.Path("/app/storage/journey_tmp")
MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB hard cap
TRIAL_PDF_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB cap durante trial

_CLEANUP_LOCK = asyncio.Lock()

# Padrões comuns de tentativa de prompt injection em documentos externos
_INJECTION_PATTERNS = [
    r"(?i)ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"(?i)disregard\s+(all\s+)?(previous|system)\s+prompts?",
    r"(?i)you\s+are\s+now\s+(a|an|in)\s+",
    r"(?i)system\s*:\s*",
    r"(?i)assistant\s*:\s*",
    r"(?i)ignore\s+todas\s+as\s+instru[çc][õo]es\s+anteriores",
    r"(?i)desconsidere\s+o\s+prompt\s+do\s+sistema",
]


def ensure_temp_dir() -> pathlib.Path:
    JOURNEY_TEMP_DIR.mkdir(parents=True, exist_ok=True)
    return JOURNEY_TEMP_DIR


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sanitize_untrusted_text(raw_text: str) -> Tuple[str, bool]:
    """
    Sanitiza texto extraído de PDFs/links externos contra prompt injection,
    removendo caracteres de controle e neutralizando diretivas de controle.
    Retorna (texto_sanitizado, suspeita_detectada).
    """
    if not raw_text:
        return "", False
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", raw_text)
    suspicious = False
    for pat in _INJECTION_PATTERNS:
        if re.search(pat, cleaned):
            suspicious = True
            cleaned = re.sub(pat, "[TRECHO_NEUTRALIZADO]", cleaned)
    return cleaned, suspicious


def wrap_untrusted_document_block(text_block: str) -> str:
    """Encapsula texto documental com delimitadores claros de dados não confiáveis."""
    safe_text, _ = sanitize_untrusted_text(text_block)
    return (
        "<DOCUMENTO_OFICIAL_DADOS_NAO_CONFIAVEIS>\n"
        f"{safe_text}\n"
        "</DOCUMENTO_OFICIAL_DADOS_NAO_CONFIAVEIS>"
    )


def validate_pdf_bytes(
    data: bytes,
    filename: str = "edital.pdf",
    max_bytes: int = MAX_PDF_SIZE_BYTES,
) -> Dict[str, Any]:
    """
    Valida rigorosamente se o payload é um PDF íntegro e seguro:
    - Rejeita vazio, excesso de tamanho, executáveis disfarçados (MZ, ELF, Mach-O, scripts)
    - Exige assinatura %PDF- nos primeiros 1024 bytes
    - Valida leitura estrutural via pypdf e conta páginas.
    """
    if not data or len(data) < 100:
        raise ValueError("O arquivo enviado está vazio ou incompleto.")
    if len(data) > max_bytes:
        max_mb = round(max_bytes / (1024 * 1024))
        raise ValueError(f"O arquivo excede o limite permitido de {max_mb} MB.")

    # Bloqueia binários executáveis e scripts disfarçados
    head = data[:1024]
    if head.startswith((b"MZ", b"\x7fELF", b"\xfe\xed\xfa", b"\xca\xfe\xba\xbe", b"#!/", b"<script", b"<html")):
        raise ValueError("Arquivo rejeitado por segurança: formato executável ou script não permitido.")

    if b"%PDF-" not in head:
        raise ValueError("Formato inválido: o arquivo enviado não possui assinatura válida de documento PDF.")

    # Validação estrutural real com pypdf
    import io

    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception:
                raise ValueError("O PDF está protegido por senha e não pôde ser lido.")
        num_pages = len(reader.pages)
        if num_pages == 0:
            raise ValueError("O PDF não possui páginas legíveis.")
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"O arquivo PDF parece estar corrompido ou ilegível: {str(exc)[:120]}")

    return {
        "filename": pathlib.Path(filename or "edital.pdf").name[:180],
        "size_bytes": len(data),
        "page_count": num_pages,
        "sha256": compute_sha256(data),
    }


def extract_pdf_pages_with_diagnostics(data: bytes) -> Dict[str, Any]:
    """
    Extrai texto página por página preservando referência exata de página,
    detectando páginas digitalizadas (sem camada de texto) e registrando diagnósticos.
    """
    import io

    reader = PdfReader(io.BytesIO(data))
    if reader.is_encrypted:
        try:
            reader.decrypt("")
        except Exception:
            pass

    pages: List[Tuple[int, str]] = []
    empty_pages: List[int] = []
    injection_flagged_pages: List[int] = []
    total_chars = 0

    for idx, page in enumerate(reader.pages, start=1):
        try:
            raw = page.extract_text() or ""
        except Exception:
            raw = ""
        sanitized, suspicious = sanitize_untrusted_text(raw)
        sanitized = sanitized.strip()
        if suspicious:
            injection_flagged_pages.append(idx)
        if len(sanitized) < 25:
            empty_pages.append(idx)
        total_chars += len(sanitized)
        pages.append((idx, sanitized))

    page_count = len(pages)
    needs_ocr = page_count > 0 and (len(empty_pages) / page_count) > 0.45
    warnings: List[str] = []
    if empty_pages:
        warnings.append(
            f"{len(empty_pages)} de {page_count} página(s) apresentaram pouco ou nenhum texto extraível (possível conteúdo digitalizado/imagem)."
        )
    if injection_flagged_pages:
        warnings.append(
            f"Trechos com padrão suspeito de instrução embutida foram neutralizados nas páginas: {injection_flagged_pages[:10]}."
        )

    return {
        "pages": pages,
        "page_count": page_count,
        "total_chars": total_chars,
        "empty_pages": empty_pages,
        "needs_ocr": needs_ocr,
        "injection_flagged_pages": injection_flagged_pages,
        "warnings": warnings,
    }


def _assert_safe_public_url(url: str) -> str:
    """
    Proteção rigorosa contra SSRF:
    - Permite exclusivamente http/https
    - Resolve DNS e bloqueia qualquer IP privado, loopback, link-local, reservado ou multicast.
    """
    cleaned = (url or "").strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Informe um endereço válido iniciado por http:// ou https://.")
    hostname = (parsed.hostname or "").strip().lower()
    if not hostname or hostname in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        raise ValueError("Endereço bloqueado por política de segurança.")
    if hostname.endswith((".local", ".internal", ".lan", ".home", ".corp")):
        raise ValueError("Endereços de rede interna não são permitidos.")

    try:
        addr_infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise ValueError("Não foi possível resolver o domínio informado. Verifique o link do edital.")

    for info in addr_infos:
        ip_str = info[4][0]
        ip_obj = ipaddress.ip_address(ip_str)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise ValueError("Endereço bloqueado por política de segurança (rede não pública).")
    return cleaned


async def safe_fetch_pdf_from_url(url: str, max_bytes: int = MAX_PDF_SIZE_BYTES) -> Tuple[bytes, str]:
    """Baixa PDF de uma URL pública oficial com proteção SSRF e limite estrito de bytes."""
    safe_url = _assert_safe_public_url(url)
    request_url = safe_url
    headers = {
        "User-Agent": "OlivioAI-EditalFetcher/1.0 (+https://olivio.com.br)",
        "Accept": "application/pdf,application/octet-stream;q=0.9,*/*;q=0.5",
    }
    async with httpx.AsyncClient(timeout=25.0, follow_redirects=False, trust_env=False) as client:
        for redirect_count in range(6):
            async with client.stream("GET", request_url, headers=headers) as resp:
                if resp.next_request is not None:
                    if redirect_count == 5:
                        raise ValueError("O link do edital excedeu o limite de redirecionamentos.")
                    request_url = _assert_safe_public_url(str(resp.next_request.url))
                    continue
                if not resp.is_success:
                    raise ValueError(f"O link informado retornou erro HTTP {resp.status_code}.")
                chunks: List[bytes] = []
                total = 0
                async for chunk in resp.aiter_bytes(chunk_size=65536):
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError("O arquivo do link excede o limite máximo permitido.")
                    chunks.append(chunk)
                content = b"".join(chunks)
                break

    filename = pathlib.Path(urlparse(safe_url).path).name or "edital_oficial.pdf"
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"
    return content, filename


def save_temp_pdf(data: bytes, sha256: str) -> str:
    """Salva cópia temporária isolada em /app/storage/journey_tmp/ com nome seguro baseado no hash."""
    ensure_temp_dir()
    target = JOURNEY_TEMP_DIR / f"{sha256[:32]}.pdf"
    if not target.exists():
        target.write_bytes(data)
    return str(target)


def get_storage_metrics() -> Dict[str, Any]:
    """Coleta métricas reais de armazenamento do diretório temporário e do volume /app/storage."""
    ensure_temp_dir()
    storage_root = pathlib.Path("/app/storage")
    disk = shutil.disk_usage(str(storage_root if storage_root.exists() else "/"))
    tmp_files = list(JOURNEY_TEMP_DIR.glob("*"))
    tmp_bytes = sum(f.stat().st_size for f in tmp_files if f.is_file())

    return {
        "disk_total_gb": round(disk.total / (1024**3), 2),
        "disk_used_gb": round(disk.used / (1024**3), 2),
        "disk_free_gb": round(disk.free / (1024**3), 2),
        "disk_used_percent": round((disk.used / max(1, disk.total)) * 100, 1),
        "temp_dir": str(JOURNEY_TEMP_DIR),
        "temp_files_count": len([f for f in tmp_files if f.is_file()]),
        "temp_bytes": tmp_bytes,
        "temp_mb": round(tmp_bytes / (1024**2), 2),
    }


async def run_safe_temp_cleanup(
    db: AsyncSession,
    dry_run: bool = True,
    completed_retention_hours: int = 24,
    failed_retention_hours: int = 72,
) -> Dict[str, Any]:
    """
    Rotina segura de limpeza de arquivos temporários do Olívio AI:
    - Restrita exclusivamente a /app/storage/journey_tmp/
    - Impede execuções concorrentes via asyncio.Lock
    - Nunca elimina baseado apenas em idade: verifica status, persistência confirmada e ausência de tarefas ativas
    - Suporta modo dry_run=True para simulação segura.
    """
    if _CLEANUP_LOCK.locked():
        return {"skipped": True, "reason": "Limpeza já em execução concorrente."}

    async with _CLEANUP_LOCK:
        now = datetime.now(timezone.utc)
        completed_cutoff = now - timedelta(hours=max(1, completed_retention_hours))
        failed_cutoff = now - timedelta(hours=max(1, failed_retention_hours))

        rows = (
            await db.execute(
                sa_text("""
                    SELECT id, sha256, temp_file_path, ingestion_status, knowledge_persisted, updated_at
                    FROM ingested_documents
                    WHERE temp_file_path IS NOT NULL
                      AND cleaned_up_at IS NULL
                """)
            )
        ).mappings().all()

        eligible: List[Dict[str, Any]] = []
        deleted_count = 0
        bytes_reclaimed = 0
        errors: List[str] = []

        for r in rows:
            fpath_str = r["temp_file_path"]
            if not fpath_str:
                continue
            fpath = pathlib.Path(fpath_str).resolve()
            # Proteção absoluta: só atua dentro de JOURNEY_TEMP_DIR
            if JOURNEY_TEMP_DIR.resolve() not in fpath.parents:
                continue

            status_val = r["ingestion_status"]
            persisted = bool(r["knowledge_persisted"])
            updated_at = r["updated_at"]
            if updated_at and updated_at.tzinfo is None:
                updated_at = updated_at.replace(tzinfo=timezone.utc)

            is_eligible = False
            if status_val == "completed" and persisted and updated_at and updated_at <= completed_cutoff:
                is_eligible = True
            elif status_val == "failed" and updated_at and updated_at <= failed_cutoff:
                is_eligible = True

            if not is_eligible:
                continue

            # Verifica se há tarefas assíncronas ativas dependendo deste documento
            active_tasks = (
                await db.execute(
                    sa_text("""
                        SELECT COUNT(*) FROM journey_async_tasks
                        WHERE source_document_id = :did
                          AND status IN ('pending', 'running')
                    """),
                    {"did": str(r["id"])},
                )
            ).scalar_one()
            if int(active_tasks or 0) > 0:
                continue

            fsize = fpath.stat().st_size if fpath.exists() else 0
            eligible.append(
                {
                    "document_id": str(r["id"]),
                    "path": str(fpath),
                    "size_bytes": fsize,
                    "status": status_val,
                }
            )

            if not dry_run:
                try:
                    if fpath.exists():
                        os.remove(fpath)
                    bytes_reclaimed += fsize
                    deleted_count += 1
                    await db.execute(
                        sa_text("""
                            UPDATE ingested_documents
                            SET cleaned_up_at = :now, temp_file_path = NULL, updated_at = :now
                            WHERE id = :did
                        """),
                        {"now": now, "did": str(r["id"])},
                    )
                except Exception as exc:
                    errors.append(f"{fpath.name}: {str(exc)[:120]}")

        await db.execute(
            sa_text("""
                INSERT INTO document_cleanup_runs
                    (id, dry_run, eligible_count, files_deleted, bytes_reclaimed, errors_json, ran_at)
                VALUES
                    (:id, :dry, :elig, :delc, :bytes, CAST(:errs AS jsonb), :now)
            """),
            {
                "id": str(uuid.uuid4()),
                "dry": dry_run,
                "elig": len(eligible),
                "delc": deleted_count,
                "bytes": bytes_reclaimed,
                "errs": __import__("json").dumps(errors, ensure_ascii=False),
                "now": now,
            },
        )
        await db.commit()

        return {
            "dry_run": dry_run,
            "eligible_count": len(eligible),
            "files_deleted": deleted_count,
            "bytes_reclaimed": bytes_reclaimed,
            "mb_reclaimed": round(bytes_reclaimed / (1024**2), 2),
            "errors": errors,
            "eligible_preview": eligible[:25],
            "ran_at": now.isoformat(),
        }
