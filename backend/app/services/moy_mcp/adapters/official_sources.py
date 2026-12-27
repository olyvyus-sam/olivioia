"""Adaptador de Fontes Oficiais Complementares para validação documental (Seções 25 e 26)."""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

from app.services.moy_mcp.access_policy import validate_external_url

OFFICIAL_SOURCE_CATALOG: List[Dict[str, Any]] = [
    {
        "code": "dou_imprensa_nacional",
        "name": "Diário Oficial da União — Imprensa Nacional",
        "url": "https://www.in.gov.br/",
        "role": "Publicação oficial federal, editais, retificações e homologações",
        "license_basis": "Dados públicos oficiais da União",
    },
    {
        "code": "inlabs",
        "name": "INLABS — Imprensa Nacional",
        "url": "https://inlabs.in.gov.br/acessar.php",
        "role": "Consulta estruturada ao DOU mediante credencial institucional quando aplicável",
        "license_basis": "Acesso controlado/cadastrado conforme termos da Imprensa Nacional",
    },
    {
        "code": "dados_gov_br",
        "name": "Portal Brasileiro de Dados Abertos (dados.gov.br)",
        "url": "https://dados.gov.br/",
        "role": "Bases públicas abertas de órgãos federais",
        "license_basis": "Dados Abertos governamentais",
    },
]

_OFFICIAL_SUFFIXES = (".gov.br", ".leg.br", ".jus.br", ".mp.br", ".def.br", ".edu.br", ".ufrn.br", ".ufpb.br", ".ufpe.br", ".unb.br", ".usp.br")


class OfficialSourcesAdapter:
    """Fornece validação de domínio institucional e registro de proveniência oficial."""

    provider_code = "official_sources"

    def list_catalog(self) -> List[Dict[str, Any]]:
        return list(OFFICIAL_SOURCE_CATALOG)

    def classify_official_url(self, url: str) -> Dict[str, Any]:
        """Valida URL oficial sem jamais promover domínio a documento oficialmente verificado (Seção 25)."""
        safe_url = validate_external_url(url, require_https=True, resolve_dns=False)
        host = (urlparse(safe_url).hostname or "").lower()
        is_institutional_domain = any(host.endswith(sfx) for sfx in _OFFICIAL_SUFFIXES)

        return {
            "url": safe_url,
            "host": host,
            "is_institutional_domain": is_institutional_domain,
            # Regra Seção 25: domínio institucional sozinho NÃO promove a DOCUMENTO_OFICIALMENTE_VERIFICADO
            "provenance_status": "URL_DECLARADA" if is_institutional_domain else "REFERENCIA_LOCALIZADA",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "verification_method": "url_domain_policy_check",
            "note": (
                "URL institucional validada quanto à segurança (HTTPS/anti-SSRF). "
                "A promoção para DOCUMENTO_OFICIALMENTE_VERIFICADO exige ingestão, hash SHA-256 e conferência documental."
            ),
        }

    def compute_document_evidence(
        self,
        *,
        raw_bytes: bytes,
        source_url: Optional[str],
        reviewer: str = "system",
    ) -> Dict[str, Any]:
        sha = hashlib.sha256(raw_bytes).hexdigest()
        return {
            "sha256": sha,
            "size_bytes": len(raw_bytes),
            "source_url": source_url,
            "provenance_status": "DOCUMENTO_RECEBIDO",
            "recorded_at": datetime.now(timezone.utc).isoformat(),
            "reviewer": reviewer,
        }
