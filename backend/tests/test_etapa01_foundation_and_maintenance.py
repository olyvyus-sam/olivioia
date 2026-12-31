"""Testes de integração da ETAPA 01 — Fundação Administrativa, RBAC, Sessão Revogável e Manutenção Independente (P0)."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.main import app
from app.models.admin_audit import AdminAuditLog
from app.models.control_center import AdminRoleAssignment, AdminSession, MaintenanceHistory, MaintenanceScopeState
from app.models.user import User, UserRoleEnum
from app.services.maintenance_service import invalidate_maintenance_cache


async def _create_user(role: UserRoleEnum, prefix: str = "etapa01") -> tuple[str, str, uuid.UUID]:
    suffix = uuid.uuid4().hex[:8]
    email = f"{prefix}_{suffix}@moy.ia.br"
    password = f"MoyTest!{suffix}"
    async with AsyncSessionLocal() as db:
        u = User(
            email=email,
            full_name=f"QA {prefix} {suffix}",
            hashed_password=get_password_hash(password),
            role=role,
            is_active=True,
        )
        db.add(u)
        await db.commit()
        await db.refresh(u)
        created_id = u.id
        if role == UserRoleEnum.ADMIN and prefix in {"superadmin", "maint_admin", "prec_admin"}:
            # RBAC now defaults to readonly, independently of the email prefix.
            db.add(AdminRoleAssignment(
                user_id=u.id, rbac_role="superadmin", reason="Isolated maintenance QA",
            ))
            await db.commit()
        return email, password, created_id


async def _reset_all_maintenance_scopes() -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(select(MaintenanceScopeState))).scalars().all()
        for r in rows:
            r.enabled = False
            r.scheduled_start_at = None
            r.scheduled_end_at = None
            r.estimated_return_at = None
        await db.commit()
    await invalidate_maintenance_cache()



async def _complete_mfa_csrf(client, r_login):
    from app.services.admin_mfa_service import compute_totp_code
    csrf = client.cookies.get("moy_csrf_token") or r_login.cookies.get("moy_csrf_token") or ""
    tok = r_login.json()["access_token"]
    hdrs = {"Authorization": f"Bearer {tok}", "X-CSRF-Token": csrf}
    # Prova B1: pré-MFA bloqueia acesso administrativo com 403
    r_pre = await client.get("/api/v1/admin/maintenance", headers=hdrs)
    assert r_pre.status_code == 403
    r_setup = await client.post("/api/v1/auth/admin/mfa/setup", headers=hdrs)
    assert r_setup.status_code == 200, r_setup.text
    secret = r_setup.json()["manual_entry_key"]
    code, _ = compute_totp_code(secret)
    r_conf = await client.post("/api/v1/auth/admin/mfa/confirm", headers=hdrs, json={"code": code})
    assert r_conf.status_code == 200, r_conf.text
    new_csrf = client.cookies.get("moy_csrf_token") or r_conf.cookies.get("moy_csrf_token") or csrf
    hdrs["X-CSRF-Token"] = new_csrf
    return hdrs


@pytest.mark.asyncio
async def test_etapa01_admin_auth_cookie_revocation_and_rbac():
    await _reset_all_maintenance_scopes()
    student_email, student_pwd, _ = await _create_user(UserRoleEnum.STUDENT, "student")
    admin_email, admin_pwd, admin_id = await _create_user(UserRoleEnum.ADMIN, "superadmin")
    readonly_email, readonly_pwd, readonly_id = await _create_user(UserRoleEnum.ADMIN, "readonly")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Estudante bloqueado no login admin
        r_stu = await client.post("/api/v1/auth/admin/login", json={"email": student_email, "password": student_pwd})
        assert r_stu.status_code == 403

        # 2. Admin faz login -> recebe cookie HttpOnly + access_token + sessão no BD
        r_login = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_login.status_code == 200
        assert "moy_admin_session" in r_login.cookies
        admin_token = r_login.json()["access_token"]

        # 3. /auth/admin/me funciona apenas via cookie HttpOnly (sem header Authorization!)
        r_me = await client.get("/api/v1/auth/admin/me", cookies={"moy_admin_session": admin_token})
        assert r_me.status_code == 200
        me_data = r_me.json()
        assert me_data["rbac_role"] == "superadmin"
        assert "maintenance:global" in me_data["permissions"]
        assert me_data["active_sessions_count"] >= 1

        admin_hdrs = await _complete_mfa_csrf(client, r_login)
        # 4. Atribui perfil readonly ao segundo admin via RBAC
        r_assign = await client.put(
            f"/api/v1/admin/rbac/users/{readonly_id}/role",
            headers=admin_hdrs,
            json={"rbac_role": "readonly", "reason": "Teste de menor privilégio RBAC"},
        )
        assert r_assign.status_code == 200
        assert r_assign.json()["rbac_role"] == "readonly"

        # 5. Segundo admin (readonly) consegue LER manutenção, mas é BLOQUEADO (403) ao tentar ALTERAR
        r_ro_login = await client.post("/api/v1/auth/admin/login", json={"email": readonly_email, "password": readonly_pwd})
        assert r_ro_login.status_code == 200
        ro_hdrs = await _complete_mfa_csrf(client, r_ro_login)

        r_ro_read = await client.get("/api/v1/admin/maintenance", headers=ro_hdrs)
        assert r_ro_read.status_code == 200

        r_ro_write = await client.put(
            "/api/v1/admin/maintenance/landing_page",
            headers=ro_hdrs,
            json={"enabled": True, "reason": "Tentativa não autorizada"},
        )
        assert r_ro_write.status_code == 403

        # 6. Logout revoga sessão no servidor -> token antigo é rejeitado (401)
        client.cookies.clear()
        r_logout = await client.post("/api/v1/auth/admin/logout", headers={"Authorization": f"Bearer {admin_token}"})
        assert r_logout.status_code == 200
        assert r_logout.json()["status"] == "logged_out"

        r_after = await client.get("/api/v1/auth/admin/me", headers={"Authorization": f"Bearer {admin_token}"})
        assert r_after.status_code == 401


@pytest.mark.asyncio
async def test_etapa01_p0_independent_maintenance_and_server_503():
    await _reset_all_maintenance_scopes()
    admin_email, admin_pwd, _ = await _create_user(UserRoleEnum.ADMIN, "maint_admin")
    student_email, student_pwd, _ = await _create_user(UserRoleEnum.STUDENT, "maint_student")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r_adm = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_adm.status_code == 200
        adm_headers = await _complete_mfa_csrf(client, r_adm)

        # Login de estudante normal
        r_stu = await client.post(
            "/api/v1/auth/login",
            data={"username": student_email, "password": student_pwd},
        )
        assert r_stu.status_code == 200
        stu_headers = {"Authorization": "Bearer " + r_stu.json()["access_token"]}

        # 1. Bloqueio por usuário não autorizado (estudante ou anônimo)
        client.cookies.clear()
        r_unauth = await client.put(
            "/api/v1/admin/maintenance/landing_page",
            json={"enabled": True, "reason": "Tentativa anônima"},
        )
        assert r_unauth.status_code == 401
        r_stu_try = await client.put(
            "/api/v1/admin/maintenance/landing_page",
            headers=stu_headers,
            json={"enabled": True, "reason": "Tentativa de estudante"},
        )
        assert r_stu_try.status_code == 403

        # 2. Ativação EXCLUSIVA da Landing Page com previsão de retorno
        future_return = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
        r_lp = await client.put(
            "/api/v1/admin/maintenance/landing_page",
            headers=adm_headers,
            json={
                "enabled": True,
                "message": "Atualização visual da Landing Page MOY.",
                "estimated_return_at": future_return,
                "reason": "Deploy institucional controlado",
            },
        )
        assert r_lp.status_code == 200
        assert r_lp.json()["scope"]["effective_enabled"] is True
        assert r_lp.json()["scope"]["retry_after_seconds"] >= 60

        # Public health/maintenance reflete apenas landing_page ativa (global=False)
        r_pub = await client.get("/api/v1/health/maintenance")
        assert r_pub.status_code == 200
        assert r_pub.json()["enabled"] is False
        assert "landing_page" in r_pub.json()["active_scopes"]

        # Estudante autenticado CONTINUA operando normalmente (NÃO recebe 503!)
        r_stu_me = await client.get("/api/v1/auth/me", headers=stu_headers)
        assert r_stu_me.status_code == 200
        r_stu_sim = await client.get("/api/v1/simulated-exams", headers=stu_headers)
        assert r_stu_sim.status_code != 503

        # Console administrativo CONTINUA operando normalmente
        r_exec = await client.get("/api/v1/admin/executive-summary", headers=adm_headers)
        assert r_exec.status_code == 200
        exec_data = r_exec.json()
        assert "admins_active" in exec_data["users"]
        assert "courtesy_active" in exec_data["users"]
        assert exec_data["operations"]["pix_data_status"] in ("observed", "error")

        # 3. Persistência após invalidação de cache (simula restart de container/Redis)
        await invalidate_maintenance_cache()
        r_pub2 = await client.get("/api/v1/health/maintenance")
        assert r_pub2.status_code == 200
        assert "landing_page" in r_pub2.json()["active_scopes"]

        # 4. Manutenção parcial: feature_simulated_exams -> retorna HTTP 503 + Retry-After apenas em /simulated-exams
        r_sim_on = await client.put(
            "/api/v1/admin/maintenance/feature_simulated_exams",
            headers=adm_headers,
            json={
                "enabled": True,
                "estimated_return_at": future_return,
                "reason": "Manutenção parcial no motor de simulados",
            },
        )
        assert r_sim_on.status_code == 200
        r_sim_blocked = await client.get("/api/v1/simulated-exams", headers=stu_headers)
        assert r_sim_blocked.status_code == 503
        assert "Retry-After" in r_sim_blocked.headers
        assert r_sim_blocked.json()["scope_key"] == "feature_simulated_exams"
        # Enquanto /auth/me continua 200!
        assert (await client.get("/api/v1/auth/me", headers=stu_headers)).status_code == 200

        # 5. Agendamento e cancelamento de agendamento
        sched_start = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
        sched_end = (datetime.now(timezone.utc) + timedelta(hours=3)).isoformat()
        r_sched = await client.put(
            "/api/v1/admin/maintenance/new_signups",
            headers=adm_headers,
            json={
                "enabled": False,
                "scheduled_start_at": sched_start,
                "scheduled_end_at": sched_end,
                "reason": "Janela agendada de manutenção de cadastros",
            },
        )
        assert r_sched.status_code == 200
        assert r_sched.json()["scope"]["scheduled_upcoming"] is True
        assert r_sched.json()["scope"]["effective_enabled"] is False

        r_cancel = await client.post(
            "/api/v1/admin/maintenance/new_signups/cancel-schedule",
            headers=adm_headers,
            json={"reason": "Janela cancelada após antecipação"},
        )
        assert r_cancel.status_code == 200
        assert r_cancel.json()["scope"]["scheduled_start_at"] is None

        # 6. Manutenção Geral exige confirm_global=True
        r_glob_no_confirm = await client.put(
            "/api/v1/admin/maintenance/global_system",
            headers=adm_headers,
            json={"enabled": True, "reason": "Tentativa sem confirmação"},
        )
        assert r_glob_no_confirm.status_code == 400

        r_glob_ok = await client.put(
            "/api/v1/admin/maintenance/global_system",
            headers=adm_headers,
            json={"enabled": True, "confirm_global": True, "reason": "Manutenção geral programada"},
        )
        assert r_glob_ok.status_code == 200
        # Estudante recebe 503
        assert (await client.get("/api/v1/auth/me", headers=stu_headers)).status_code == 503
        # Console /gestao CONTINUA 200!
        assert (await client.get("/api/v1/admin/maintenance", headers=adm_headers)).status_code == 200
        # Webhook financeiro NUNCA recebe 503 (pode retornar 401/400/422 por assinatura, mas nunca 503!)
        r_wh = await client.post("/api/v1/subscriptions/webhooks/abacatepay", json={"event": "ping"})
        assert r_wh.status_code != 503

        # 7. Desativação e verificação de histórico e auditoria
        r_glob_off = await client.put(
            "/api/v1/admin/maintenance/global_system",
            headers=adm_headers,
            json={"enabled": False, "reason": "Restauração após testes"},
        )
        assert r_glob_off.status_code == 200
        assert (await client.get("/api/v1/auth/me", headers=stu_headers)).status_code == 200

        r_hist = await client.get("/api/v1/admin/maintenance/history", headers=adm_headers)
        assert r_hist.status_code == 200
        assert len(r_hist.json()) >= 5

    await _reset_all_maintenance_scopes()


@pytest.mark.asyncio
async def test_etapa01a_simultaneous_precedence_and_active_schedule():
    """Comprova precedência (desativar global não desativa landing_page) e agendamento automático sem admin conectado."""
    await _reset_all_maintenance_scopes()
    admin_email, admin_pwd, _ = await _create_user(UserRoleEnum.ADMIN, "prec_admin")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r_adm = await client.post("/api/v1/auth/admin/login", json={"email": admin_email, "password": admin_pwd})
        assert r_adm.status_code == 200
        adm_headers = await _complete_mfa_csrf(client, r_adm)

        # 1. Ativa landing_page E global_system simultaneamente
        r1 = await client.put(
            "/api/v1/admin/maintenance/landing_page",
            headers=adm_headers,
            json={"enabled": True, "reason": "Teste de precedência: landing ativa"},
        )
        assert r1.status_code == 200
        r2 = await client.put(
            "/api/v1/admin/maintenance/global_system",
            headers=adm_headers,
            json={"enabled": True, "confirm_global": True, "reason": "Teste de precedência: global ativa"},
        )
        assert r2.status_code == 200

        # 2. Desativa APENAS global_system -> landing_page DEVE continuar ativa!
        r3 = await client.put(
            "/api/v1/admin/maintenance/global_system",
            headers=adm_headers,
            json={"enabled": False, "reason": "Desativando apenas manutenção geral"},
        )
        assert r3.status_code == 200

        r_pub = await client.get("/api/v1/health/maintenance")
        assert r_pub.status_code == 200
        assert r_pub.json()["enabled"] is False
        assert "landing_page" in r_pub.json()["active_scopes"]

        # 3. Agendamento ATIVO no momento (start no passado, end no futuro) funciona mesmo com enabled=False e após logout!
        now = datetime.now(timezone.utc)
        r4 = await client.put(
            "/api/v1/admin/maintenance/new_signups",
            headers=adm_headers,
            json={
                "enabled": False,
                "scheduled_start_at": (now - timedelta(minutes=5)).isoformat(),
                "scheduled_end_at": (now + timedelta(minutes=25)).isoformat(),
                "reason": "Janela agendada em execução automática",
            },
        )
        assert r4.status_code == 200
        assert r4.json()["scope"]["scheduled_active"] is True
        assert r4.json()["scope"]["effective_enabled"] is True

        # Admin faz logout -> agendamento continua vigorando automaticamente e bloqueia POST /auth/register com 503!
        await client.post("/api/v1/auth/admin/logout", headers=adm_headers)
        client.cookies.clear()
        r_reg = await client.post(
            "/api/v1/auth/register",
            json={"email": "blocked_by_sched@moy.ia.br", "password": "Password123!", "full_name": "Blocked"},
        )
        assert r_reg.status_code == 503
        assert "Retry-After" in r_reg.headers
        assert r_reg.json()["scope_key"] == "new_signups"

    await _reset_all_maintenance_scopes()
