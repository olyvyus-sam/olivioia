import hashlib
import os
import re
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User
from app.services.entitlement_service import entitlement_service

router = APIRouter()

AUDIO_CACHE_DIR = Path(settings.STORAGE_DIR) / "audio_cache"

VOICES = {
    "thalita": {
        "id": "pt-BR-ThalitaMultilingualNeural",
        "label": "Thalita",
        "gender": "female",
    },
    "antonio": {
        "id": "pt-BR-AntonioNeural",
        "label": "Antônio",
        "gender": "male",
    },
}

FEMALE_NAMES_NON_A = {
    "alice", "aline", "beatriz", "berenice", "caroline", "carol", "clarice",
    "cleide", "cristiane", "daiane", "danielle", "daniele", "denise", "edilene",
    "elaine", "eliane", "elisabete", "elizabeth", "ellen", "emily", "ester",
    "esther", "eunice", "evelyn", "fabiane", "franciele", "gabriele", "gisele",
    "giselle", "graziele", "helen", "ingrid", "irene", "iris", "isabel",
    "isabelle", "isadora", "ivone", "jaqueline", "janete", "jenifer", "jennifer",
    "joyce", "juliane", "karen", "karine", "kelly", "lais", "laís", "leide",
    "lidiane", "lilian", "liz", "lorraine", "luciane", "mabel", "maite", "maitê",
    "marilene", "marines", "marinês", "maristela", "michele", "michelle",
    "miriam", "mirian", "nadine", "nair", "natalie", "neide", "nicole",
    "noemi", "raquel", "regiane", "rosane", "rose", "ruth", "rute", "salete",
    "sharon", "simone", "solange", "suelen", "sueli", "suely", "taís", "tais",
    "tatiane", "thais", "thaís", "vivian", "viviane", "yasmin", "yasmim",
}

MALE_NAMES_ENDING_A = {
    "djalma", "elias", "isaias", "isaías", "jonas", "josias", "joshua", "luca",
    "lucas", "lucca", "matias", "messias", "nikola", "nikolas", "thomas",
    "tobias", "ubirajara", "zacarias",
}


def detect_user_gender(user: User) -> str:
    """
    Detecta se o usuário é homem ('male') ou mulher ('female').
    Regra solicitada:
      - Homem -> voz Thalita (pt-BR-ThalitaMultilingualNeural)
      - Mulher -> voz Antônio (pt-BR-AntonioNeural)
    """
    first_name = (user.full_name or "").strip().split()[0].lower() if user.full_name else ""
    if not first_name:
        return "male"

    # Remove acentos simples para comparação segura
    norm = (
        first_name.replace("á", "a")
        .replace("à", "a")
        .replace("â", "a")
        .replace("ã", "a")
        .replace("é", "e")
        .replace("ê", "e")
        .replace("í", "i")
        .replace("ó", "o")
        .replace("ô", "o")
        .replace("õ", "o")
        .replace("ú", "u")
    )

    if first_name in FEMALE_NAMES_NON_A or norm in FEMALE_NAMES_NON_A:
        return "female"
    if first_name in MALE_NAMES_ENDING_A or norm in MALE_NAMES_ENDING_A:
        return "male"
    if norm.endswith("a"):
        return "female"
    return "male"


def pick_default_voice_key(user: User) -> str:
    gender = detect_user_gender(user)
    return "antonio" if gender == "female" else "thalita"


ORDINALS_1_TO_9 = {
    "1": "primeiro",
    "2": "segundo",
    "3": "terceiro",
    "4": "quarto",
    "5": "quinto",
    "6": "sexto",
    "7": "sétimo",
    "8": "oitavo",
    "9": "nono",
}


def normalize_ptbr_for_speech(title: str, markdown: str) -> str:
    """
    Normalizador fonético para leitura natural em Português Brasileiro de concursos:
    elimina símbolos de marcação e expande abreviações jurídicas (Art., §, CF/88, inc., nº).
    """
    raw = f"{title}.\n\n{markdown or ''}"

    # Remove URLs
    raw = re.sub(r"https?://\S+", "", raw)
    # Remove linhas separadoras de tabela markdown (|---|---|)
    raw = re.sub(r"(?m)^\s*\|?[\s:\-]+\|[\s:\-\|]*$", "", raw)
    # Transforma títulos markdown em frases com pausa natural
    raw = re.sub(r"(?m)^#{1,6}\s*(.+)$", r"\1.", raw)
    # Remove marcações inline (**negrito**, *itálico*, `código`)
    raw = re.sub(r"\*\*([^*]+)\*\*", r"\1", raw)
    raw = re.sub(r"\*([^*]+)\*", r"\1", raw)
    raw = re.sub(r"`([^`]+)`", r"\1", raw)
    # Converte marcadores de lista e pipes em pausas
    raw = re.sub(r"(?m)^\s*[-*•]\s+", "", raw)
    raw = raw.replace("|", ", ")

    # Expansões jurídicas/concursos em PT-BR autêntico
    raw = re.sub(r"\bCF\s*/\s*(?:19)?88\b", "Constituição Federal de 88", raw, flags=re.IGNORECASE)
    raw = re.sub(r"\bArts\.\s*", "artigos ", raw, flags=re.IGNORECASE)

    def _replace_art(m: re.Match) -> str:
        num = m.group(1)
        if num in ORDINALS_1_TO_9 and m.group(2):
            return f"artigo {ORDINALS_1_TO_9[num]}"
        return f"artigo {num}"

    raw = re.sub(r"\bArt\.?\s*(\d+)([º°o]?)", _replace_art, raw, flags=re.IGNORECASE)

    def _replace_par(m: re.Match) -> str:
        num = m.group(1)
        if num in ORDINALS_1_TO_9:
            return f"parágrafo {ORDINALS_1_TO_9[num]}"
        return f"parágrafo {num}"

    raw = re.sub(r"§§\s*", "parágrafos ", raw)
    raw = re.sub(r"§\s*(\d+)[º°o]?", _replace_par, raw)
    raw = re.sub(r"\b(?:inc\.|inciso)\s*", "inciso ", raw, flags=re.IGNORECASE)
    raw = re.sub(r"\bn[º°\.º]+\s*", "número ", raw, flags=re.IGNORECASE)
    raw = re.sub(r"\bp\.\s*ex\.?,?\s*", "por exemplo, ", raw, flags=re.IGNORECASE)
    raw = re.sub(r"\bex\.?:\s*", "exemplo: ", raw, flags=re.IGNORECASE)

    # Limpa quebras excessivas mantendo pausas naturais entre parágrafos
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    normalized_lines = []
    for ln in lines:
        if ln[-1] not in ".!?:;":
            ln += "."
        normalized_lines.append(ln)

    text = " ".join(normalized_lines)
    text = re.sub(r"\s{2,}", " ", text).strip()
    # Limita tamanho máximo para resposta ágil (~12.000 caracteres ≈ 12-15 min de áudio)
    return text[:12000]


class SynthesizeAudioPayload(BaseModel):
    title: str = ""
    markdown: str
    voice: Optional[str] = "auto"  # "auto" | "thalita" | "antonio"


@router.get("/default-voice")
async def get_default_voice(
    current_user: User = Depends(get_current_user),
) -> Any:
    voice_key = pick_default_voice_key(current_user)
    return {
        "voice": voice_key,
        "label": VOICES[voice_key]["label"],
        "available": [
            {"key": k, "label": v["label"]} for k, v in VOICES.items()
        ],
    }


def _split_into_chunks(text: str, max_chars: int = 750) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks: list[str] = []
    acc = ""
    for s in sentences:
        s = s.strip()
        if not s:
            continue
        if len(acc) + len(s) + 1 <= max_chars:
            acc = f"{acc} {s}".strip() if acc else s
        else:
            if acc:
                chunks.append(acc)
            if len(s) > max_chars:
                for i in range(0, len(s), max_chars):
                    chunks.append(s[i : i + max_chars].strip())
                acc = ""
            else:
                acc = s
    if acc:
        chunks.append(acc)
    return chunks or [text]


async def _synthesize_chunk(chunk_text: str, voice_id: str, sem: "asyncio.Semaphore") -> bytes:
    import asyncio
    import edge_tts

    async with sem:
        last_err = None
        for _ in range(2):
            try:
                buf = bytearray()
                comm = edge_tts.Communicate(text=chunk_text, voice=voice_id, rate="+0%")
                async for item in comm.stream():
                    if item.get("type") == "audio":
                        buf.extend(item["data"])
                if len(buf) > 100:
                    return bytes(buf)
            except Exception as exc:
                last_err = exc
                await asyncio.sleep(0.3)
        raise RuntimeError(f"Falha ao sintetizar trecho: {last_err}")


@router.post("/synthesize")
async def synthesize_audio_summary(
    payload: SynthesizeAudioPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Gera áudio neural em Português Brasileiro autêntico (Thalita Multilingual ou Antônio)
    com síntese paralela em blocos (até 6x mais rápido), normalização jurídica e cache em disco.
    """
    import asyncio

    await entitlement_service.enforce_feature(db, current_user, "audio_summaries")

    voice_key = (payload.voice or "auto").strip().lower()
    if voice_key not in VOICES:
        voice_key = pick_default_voice_key(current_user)

    voice_id = VOICES[voice_key]["id"]
    speech_text = normalize_ptbr_for_speech(payload.title, payload.markdown)
    if not speech_text:
        raise HTTPException(status_code=400, detail="Conteúdo vazio para geração de áudio.")

    cache_key = hashlib.sha256(f"{current_user.id}::{voice_id}::{speech_text}".encode("utf-8")).hexdigest()[:24]
    mp3_path = AUDIO_CACHE_DIR / f"{cache_key}.mp3"

    if not mp3_path.exists() or mp3_path.stat().st_size < 500:
        tmp_path = AUDIO_CACHE_DIR / f"{cache_key}.tmp.mp3"
        try:
            AUDIO_CACHE_DIR.mkdir(parents=True, exist_ok=True)
            chunks = _split_into_chunks(speech_text, max_chars=750)
            sem = asyncio.Semaphore(6)
            parts = await asyncio.wait_for(
                asyncio.gather(*[_synthesize_chunk(c, voice_id, sem) for c in chunks]),
                timeout=45.0,
            )
            with open(tmp_path, "wb") as fh:
                for p in parts:
                    fh.write(p)
            os.replace(tmp_path, mp3_path)
        except Exception as exc:
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
            raise HTTPException(
                status_code=503,
                detail=f"Não foi possível sintetizar o áudio neural agora: {str(exc)[:180]}",
            )

    return FileResponse(
        path=str(mp3_path),
        media_type="audio/mpeg",
        filename=f"audio-resumo-{voice_key}.mp3",
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-Olivio-Voice": voice_key,
        },
    )
