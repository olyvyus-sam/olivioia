"""Testes de integração da ETAPA 02 — Gestão Essencial (M01, Central de Ações, M03, M04, M05 e API das Questões Pro)."""

from __future__ import annotations

import os
import uuid
from datetime import date, datetime, timezone

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select

from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.main import app
from app.models.essential_ops import (
    CommercialCoupon,
    FinancialExpense,
    FinancialRevenue,
    FinancialVendor,
    PriorityAction,
)
from app.models.control_center import AdminRoleAssignment
from app.models.user import User, UserRoleEnum


def _make_client() -> AsyncClient:
    base_url = (os.getenv("MOY_TEST_API_BASE_URL") or "").strip().rstrip("/")
    if base_url:
        return AsyncClient(base_url=base_url, timeout=30.0)
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


async def _mk_user(
    role: UserRoleEnum,
    prefix: str,
    *,
    rbac_role: str | None = None,
) -> tuple[str, str, uuid.UUID]:
    s = uuid.uuid4().hex[:8]
    email = f"{prefix}_{s}@moy.ia.br"
    pwd = f"MoyE2!{s}"
    async with AsyncSessionLocal() as db:
        u = User(
            email=email,
            full_name=f"QA {prefix} {s}",
            hashed_password=get_password_hash(pwd),
            role=role,
            is_active=True,
        )
        db.add(u)
        await db.flush()
        if rbac_role:
            db.add(
                AdminRoleAssignment(
                    user_id=u.id,
                    rbac_role=rbac_role,
                    reason="QA Etapa 02 explicit RBAC assignment",
                )
            )
        await db.commit()
        await db.refresh(u)
        return email, pwd, u.id


async def _complete_admin_mfa_and_csrf(client, r_login):
    from app.services.admin_mfa_service import compute_totp_code
    csrf = client.cookies.get("moy_csrf_token") or r_login.cookies.get("moy_csrf_token") or ""
    hdrs = {
        "Authorization": "Bearer " + r_login.json()["access_token"],
        "X-CSRF-Token": csrf,
    }
    # Prova B1 HTTP real: sem MFA, endpoint operacional bloqueia com 403 ADMIN_MFA_REQUIRED
    r_pre = await client.get("/api/v1/admin/essential/executive?competence_month=2099-01", headers=hdrs)
    assert r_pre.status_code == 403
    r_setup = await client.post("/api/v1/auth/admin/mfa/setup", headers=hdrs)
    assert r_setup.status_code == 200, r_setup.text
    secret = r_setup.json()["manual_entry_key"]
    code, _ = compute_totp_code(secret)
    r_conf = await client.post("/api/v1/auth/admin/mfa/confirm", headers=hdrs, json={"code": code})
    assert r_conf.status_code == 200, r_conf.text
    assert r_conf.json()["mfa_verified"] is True
    assert len(r_conf.json()["recovery_codes"]) == 8
    # Atualiza CSRF após rotação da sessão pós-MFA
    new_csrf = client.cookies.get("moy_csrf_token") or r_conf.cookies.get("moy_csrf_token") or csrf
    hdrs["X-CSRF-Token"] = new_csrf
    return hdrs


@pytest.mark.asyncio
async def test_etapa02_executive_precision_and_priority_actions():
    admin_email, admin_pwd, _ = await _mk_user(UserRoleEnum.ADMIN, "e2_exec", rbac_role="superadmin")
    async with _make_client() as client:
        r_login = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_login.status_code == 200
        hdrs = await _complete_admin_mfa_and_csrf(client, r_login)

        # 1. Visão Executiva v2 em mês sem registros (2099-01) -> ticket médio e margem devem ser denominator_zero (NUNCA R$ 0,00!)
        r_empty = await client.get("/api/v1/admin/essential/executive?competence_month=2099-01", headers=hdrs)
        assert r_empty.status_code == 200
        ex = r_empty.json()
        assert ex["financial"]["average_ticket"]["status"] == "denominator_zero"
        assert ex["financial"]["average_ticket"]["value_brl"] is None
        assert ex["financial"]["operating_margin_pct"]["status"] == "denominator_zero"
        assert ex["ai_and_catalog"]["question_gateway"]["contracted_monthly_brl"] == "39.90"
        assert ex["ai_and_catalog"]["question_gateway"]["gateway_status"] == "not_connected"

        # 2. Central de Ações Prioritárias: criar -> reconhecer -> atribuir -> resolver -> reabrir
        r_pa = await client.post(
            "/api/v1/admin/essential/priority-actions",
            headers=hdrs,
            json={
                "origin": "finance",
                "category": "webhook",
                "title": "Validar reconciliação AbacatePay",
                "description": "Teste de fila persistente de ações prioritárias na Etapa 02",
                "severity": "high",
                "recommended_action": "Conferir logs de webhook",
            },
        )
        assert r_pa.status_code == 201
        pa_id = r_pa.json()["id"]
        assert r_pa.json()["status"] == "open"

        r_ack = await client.post(
            f"/api/v1/admin/essential/priority-actions/{pa_id}/transition",
            headers=hdrs,
            json={"action": "acknowledge", "reason": "Ação reconhecida pelo gestor", "assignee_email": admin_email},
        )
        assert r_ack.status_code == 200
        assert r_ack.json()["status"] == "acknowledged"
        assert r_ack.json()["assignee_email"] == admin_email

        r_res = await client.post(
            f"/api/v1/admin/essential/priority-actions/{pa_id}/transition",
            headers=hdrs,
            json={"action": "resolve", "reason": "Conciliação concluída sem divergências"},
        )
        assert r_res.status_code == 200
        assert r_res.json()["status"] == "resolved"
        assert len(r_res.json()["history"]) >= 3

        r_reopen = await client.post(
            f"/api/v1/admin/essential/priority-actions/{pa_id}/transition",
            headers=hdrs,
            json={"action": "reopen", "reason": "Reaberta para conferência adicional"},
        )
        assert r_reopen.status_code == 200
        assert r_reopen.json()["status"] == "reopened"


@pytest.mark.asyncio
async def test_etapa02_users_8_axes_and_finance_and_commercial():
    admin_email, admin_pwd, _ = await _mk_user(UserRoleEnum.ADMIN, "e2_fin", rbac_role="superadmin")
    stu_email, _, stu_id = await _mk_user(UserRoleEnum.STUDENT, "e2_stu")

    async with _make_client() as client:
        r_login = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_login.status_code == 200
        hdrs = await _complete_admin_mfa_and_csrf(client, r_login)

        # 1. Módulo 03 — Usuários com busca + 8 eixos multidimensionais + ações reais auditadas
        r_users = await client.get(f"/api/v1/admin/essential/users?q={stu_email}", headers=hdrs)
        assert r_users.status_code == 200
        u_items = r_users.json()["items"]
        assert len(u_items) == 1
        axes = u_items[0]["axes"]
        for axis in ("role", "registration", "access", "contract", "financial", "trial", "engagement", "privacy"):
            assert axis in axes

        r_grant = await client.post(
            f"/api/v1/admin/essential/users/{stu_id}/action",
            headers=hdrs,
            json={"action": "grant_courtesy", "reason": "Cortesia QA Etapa 02", "courtesy_days": 15},
        )
        assert r_grant.status_code == 200
        r_det = await client.get(f"/api/v1/admin/essential/users/{stu_id}", headers=hdrs)
        assert r_det.status_code == 200
        assert r_det.json()["axes"]["trial"] == "courtesy"

        r_blk = await client.post(
            f"/api/v1/admin/essential/users/{stu_id}/action",
            headers=hdrs,
            json={"action": "block", "reason": "Teste de bloqueio auditado"},
        )
        assert r_blk.status_code == 200
        r_unblk = await client.post(
            f"/api/v1/admin/essential/users/{stu_id}/action",
            headers=hdrs,
            json={"action": "unblock", "reason": "Desbloqueio após validação"},
        )
        assert r_unblk.status_code == 200

        # 2. Módulo 04 — Fornecedor oficial API das Questões Pro (R$ 39,90 = 3990 cents, sem chave de API)
        r_fsum = await client.get("/api/v1/admin/essential/finance/summary?competence_month=2098-06", headers=hdrs)
        assert r_fsum.status_code == 200
        vendors = r_fsum.json()["vendors"]
        aq = next((v for v in vendors if v["slug"] == "api-das-questoes-pro"), None)
        assert aq is not None
        assert aq["contracted_monthly_cents"] == 3990
        assert aq["contracted_annual_cents"] == 47880
        assert aq["quotas"]["requests_monthly"] == 50000
        assert aq["quotas"]["questions_monthly"] == 20000
        assert "api_key" not in aq

        # Cadastra despesa real em centavos (3990 = R$ 39,90) + receita real (19900 = R$ 199,00, taxa 490)
        r_exp = await client.post(
            "/api/v1/admin/essential/finance/expenses",
            headers=hdrs,
            json={
                "vendor_id": aq["id"],
                "description": "Mensalidade API das Questões Pro (2098-06)",
                "category": "fornecedores_conteudo",
                "subcategory": "api_questoes",
                "expense_type": "fixed",
                "status": "incurred",
                "amount_cents": 3990,
                "competence_month": "2098-06",
                "is_recurring": True,
            },
        )
        assert r_exp.status_code == 201
        assert r_exp.json()["amount_brl"] == "39.90"

        r_rev = await client.post(
            "/api/v1/admin/essential/finance/revenues",
            headers=hdrs,
            json={
                "plan_code": "trimestral",
                "payment_method": "pix",
                "gateway_provider": "abacatepay",
                "gateway_tx_id": f"tx_qa_{uuid.uuid4().hex[:10]}",
                "status": "confirmed",
                "gross_cents": 19900,
                "fee_cents": 490,
                "discount_cents": 0,
                "competence_date": "2098-06-15",
                "reconciliation_status": "reconciled",
            },
        )
        assert r_rev.status_code == 201
        assert r_rev.json()["net_cents"] == 19410

        # Verifica precisão monetária exata no resumo da competência 2098-06:
        # net_revenue = 19900 - 490 = 19410; expenses = 3990; operating_result = 15420 ("154.20")
        r_fsum2 = await client.get("/api/v1/admin/essential/finance/summary?competence_month=2098-06", headers=hdrs)
        assert r_fsum2.status_code == 200
        fin = r_fsum2.json()["financial"]
        assert fin["operating_result"]["value_cents"] == 15420
        assert fin["operating_result"]["value_brl"] == "154.20"
        assert fin["average_ticket"]["value_cents"] == 19900
        assert fin["average_ticket"]["status"] == "observed"

        # 3. Módulo 05 — Planos + Trial 7d + Cupons
        code = f"MOYQA{uuid.uuid4().hex[:5].upper()}"
        r_coup = await client.post(
            "/api/v1/admin/essential/commercial/coupons",
            headers=hdrs,
            json={
                "code": code,
                "description": "Cupom QA Etapa 02",
                "discount_type": "percent",
                "discount_value": 15,
                "max_uses": 50,
                "applicable_plan_codes": ["trimestral", "semestral", "anual"],
            },
        )
        assert r_coup.status_code == 201
        r_comm = await client.get("/api/v1/admin/essential/commercial/overview", headers=hdrs)
        assert r_comm.status_code == 200
        assert r_comm.json()["trial_policy"]["duration_days"] == 7
        assert any(c["code"] == code for c in r_comm.json()["coupons"])

        # Limpeza dos lançamentos sintéticos de 2098-06
        async with AsyncSessionLocal() as db:
            await db.execute(delete(FinancialExpense).where(FinancialExpense.competence_month == "2098-06"))
            await db.execute(delete(FinancialRevenue).where(FinancialRevenue.competence_date == date(2098, 6, 15)))
            await db.execute(delete(CommercialCoupon).where(CommercialCoupon.code == code))
            await db.commit()
@pytest.mark.asyncio
async def test_etapa02_admin_without_rbac_assignment_is_readonly_and_blocked():
    """Prova RBAC fail-closed: admin sem AdminRoleAssignment cai em readonly e recebe 403 mesmo após MFA."""
    admin_email, admin_pwd, _ = await _mk_user(UserRoleEnum.ADMIN, "e2_ro", rbac_role=None)
    async with _make_client() as client:
        r_login = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_login.status_code == 200, r_login.text
        hdrs = await _complete_admin_mfa_and_csrf(client, r_login)

        r_exec = await client.get("/api/v1/admin/essential/executive?competence_month=2099-01", headers=hdrs)
        assert r_exec.status_code == 403, r_exec.text
        assert "finance:read" in r_exec.text

        r_users = await client.get("/api/v1/admin/essential/users", headers=hdrs)
        assert r_users.status_code == 403, r_users.text
        assert "users:read" in r_users.text

        r_pa = await client.post(
            "/api/v1/admin/essential/priority-actions",
            headers=hdrs,
            json={
                "origin": "finance",
                "category": "webhook",
                "title": "Tentativa sem permissao",
                "description": "Deve retornar 403 para admin readonly sem atribuicao RBAC",
                "severity": "low",
                "recommended_action": "Nenhuma",
            },
        )
        assert r_pa.status_code == 403, r_pa.text
