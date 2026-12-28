"""Testes definitivos de auditoria, resiliência, segurança e verificação pública (MOY-MAINTENANCE-01)."""

from __future__ import annotations

import os
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.maintenance_middleware import _match_blocking_scope
from app.services.maintenance_service import (
    VALID_SCOPE_KEYS,
    get_cloudflare_integration_status,
    purge_cloudflare_cache_for_scope,
    verify_public_maintenance_state,
)


def test_all_10_scopes_registered():
    expected = {
        "landing_page",
        "student_area",
        "new_signups",
        "subscriptions",
        "feature_tutor",
        "feature_question_gen",
        "feature_simulated_exams",
        "feature_notice_pipeline",
        "feature_payments",
        "global_system",
    }
    assert expected == set(VALID_SCOPE_KEYS)


def test_landing_page_never_blocks_any_api_or_webhook():
    active = {"landing_page"}
    paths = [
        ("GET", "/api/v1/auth/me"),
        ("POST", "/api/v1/auth/login"),
        ("POST", "/api/v1/auth/register"),
        ("GET", "/api/v1/study-plans"),
        ("GET", "/api/v1/simulated-exams"),
        ("POST", "/api/v1/rag/ask"),
        ("POST", "/api/v1/questions/generate"),
        ("POST", "/api/v1/subscriptions/checkout"),
        ("POST", "/api/v1/subscriptions/webhooks/abacatepay"),
        ("GET", "/api/v1/admin/maintenance"),
    ]
    for method, path in paths:
        assert _match_blocking_scope(path, method, active) is None, f"{method} {path} should not be blocked"


def test_webhooks_and_admin_never_blocked_even_under_global_system():
    active = {"global_system", "subscriptions", "feature_payments", "student_area"}
    exempt = [
        ("POST", "/api/v1/subscriptions/webhooks/abacatepay"),
        ("GET", "/api/v1/health/maintenance"),
        ("GET", "/api/v1/admin/maintenance"),
        ("PUT", "/api/v1/admin/maintenance/landing_page"),
        ("POST", "/api/v1/auth/admin/login"),
        ("GET", "/api/v1/subscriptions/admin/overview"),
        ("GET", "/api/v1/catalog/admin/diagnostics"),
        ("GET", "/api/v1/ai-ops/dashboard"),
    ]
    for method, path in exempt:
        assert _match_blocking_scope(path, method, active) is None, f"{method} {path} MUST remain exempt"


def test_individual_module_scopes_match_real_routes():
    assert _match_blocking_scope("/api/v1/auth/register", "POST", {"new_signups"}) == "new_signups"
    assert _match_blocking_scope("/api/v1/auth/login", "POST", {"new_signups"}) is None

    assert _match_blocking_scope("/api/v1/subscriptions/checkout", "POST", {"subscriptions"}) == "subscriptions"
    assert _match_blocking_scope("/api/v1/subscriptions/webhooks/abacatepay", "POST", {"subscriptions"}) is None
    assert _match_blocking_scope("/api/v1/subscriptions/me", "GET", {"subscriptions"}) is None

    assert _match_blocking_scope("/api/v1/rag/chat", "POST", {"feature_tutor"}) == "feature_tutor"
    assert _match_blocking_scope("/api/v1/agents/tutor", "POST", {"feature_tutor"}) == "feature_tutor"
    assert _match_blocking_scope("/api/v1/simulated-exams", "GET", {"feature_tutor"}) is None

    assert _match_blocking_scope("/api/v1/questions/generate", "POST", {"feature_question_gen"}) == "feature_question_gen"
    assert _match_blocking_scope("/api/v1/question-gateway/generate", "POST", {"feature_question_gen"}) == "feature_question_gen"
    assert _match_blocking_scope("/api/v1/questions", "GET", {"feature_question_gen"}) is None

    assert _match_blocking_scope("/api/v1/simulated-exams/start", "POST", {"feature_simulated_exams"}) == "feature_simulated_exams"
    assert _match_blocking_scope("/api/v1/documents/upload", "POST", {"feature_notice_pipeline"}) == "feature_notice_pipeline"
    assert _match_blocking_scope("/api/v1/subscriptions/pix", "POST", {"feature_payments"}) == "feature_payments"
    assert _match_blocking_scope("/api/v1/study-plans", "GET", {"student_area"}) == "student_area"


@pytest.mark.asyncio
async def test_cloudflare_purge_handles_error_json_without_nameerror():
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"success": False, "errors": [{"code": 10000, "message": "Auth error"}]}

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.dict(os.environ, {"CLOUDFLARE_API_TOKEN": "tok", "CLOUDFLARE_ZONE_ID": "zone"}):
        with patch("app.services.maintenance_service.httpx.AsyncClient", return_value=mock_client):
            status, detail = await purge_cloudflare_cache_for_scope("landing_page")
            assert status == "failed"
            assert "Auth error" in detail


@pytest.mark.asyncio
async def test_cloudflare_unconfigured_is_optional_and_honest():
    with patch.dict(os.environ, {"CLOUDFLARE_API_TOKEN": "", "CLOUDFLARE_ZONE_ID": ""}):
        status = await get_cloudflare_integration_status(expected_landing_enabled=False, verify_public=False)
        assert status["configured"] is False
        assert status["purge_integration"]["required"] is False
        assert status["purge_integration"]["status"] == "not_configured"
        assert "CLOUDFLARE_API_TOKEN" in status["purge_integration"]["env_vars"]
        assert status["tunnel"]["status"] == "unverified"


@pytest.mark.asyncio
async def test_verify_public_maintenance_detects_consistent_503_and_divergence():
    # Case 1: Consistent 503 with bypass headers
    resp_503 = MagicMock()
    resp_503.status_code = 503
    resp_503.headers = {
        "cf-cache-status": "DYNAMIC",
        "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
        "retry-after": "1800",
        "server": "cloudflare",
        "cf-ray": "abc123-GRU",
    }
    client_503 = AsyncMock()
    client_503.get.return_value = resp_503
    client_503.__aenter__.return_value = client_503
    client_503.__aexit__.return_value = None

    with patch("app.services.maintenance_service.httpx.AsyncClient", return_value=client_503):
        probe = await verify_public_maintenance_state(expected_landing_enabled=True, public_url="https://moy.ia.br")
        assert probe["consistent"] is True
        assert probe["http_status"] == 503
        assert probe["tunnel_status"] == "operational"
        assert probe["external_cache_status"] == "validated"
        assert probe["divergence_detail"] is None

    # Case 2: Divergence (DB expects 503, public serves cached 200 HIT)
    resp_200_hit = MagicMock()
    resp_200_hit.status_code = 200
    resp_200_hit.headers = {
        "cf-cache-status": "HIT",
        "cache-control": "s-maxage=31536000, stale-while-revalidate",
        "server": "cloudflare",
        "cf-ray": "def456-GRU",
    }
    client_hit = AsyncMock()
    client_hit.get.return_value = resp_200_hit
    client_hit.__aenter__.return_value = client_hit
    client_hit.__aexit__.return_value = None

    with patch("app.services.maintenance_service.httpx.AsyncClient", return_value=client_hit):
        probe = await verify_public_maintenance_state(expected_landing_enabled=True, public_url="https://moy.ia.br")
        assert probe["consistent"] is False
        assert probe["external_cache_status"] == "inconsistent"
        assert probe["divergence_detail"] is not None
        assert "503" in probe["divergence_detail"]
