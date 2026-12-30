import uuid
from app.services.admin_mfa_service import compute_totp_code
from app.services.contracts_service import ensure_contracts_schema
import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.models.control_center import AdminRoleAssignment
from sqlalchemy import text
from app.core.database import AsyncSessionLocal
from app.core.security import decode_token



async def _register_temp_user(client: AsyncClient, presented_documents: dict, prefix: str = "qa_gestao") -> tuple[str, str, str]:
    suffix = uuid.uuid4().hex[:8]
    email = f"{prefix}_{suffix}@olivio.com.br"
    password = "StrongQaPassword123!"
    nums = [int(d) for d in f"{uuid.uuid4().int % 1000000000:09d}"]
    if len(set(nums)) == 1:
        nums[0] = (nums[0] + 1) % 10
    s1 = sum(nums[i] * (10 - i) for i in range(9))
    nums.append((s1 * 10 % 11) % 10)
    s2 = sum(nums[i] * (11 - i) for i in range(10))
    nums.append((s2 * 10 % 11) % 10)
    cpf = "".join(str(x) for x in nums)

    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "QA Gestao User", "password": password, "cpf": cpf, "accepted_terms": True, "presented_documents": presented_documents},
    )
    assert reg.status_code in (200, 201), reg.text
    user_id = reg.json()["id"]
    return user_id, email, password


@pytest.mark.asyncio
async def test_admin_login_blocks_student_and_allows_admin_with_audit_trail(moy_test_legal_documents):
    """Valida isolamento de /auth/admin/login, RBAC em /admin/*, anti-auto-bloqueio e auditoria."""
    async with AsyncSessionLocal() as schema_session:
        await ensure_contracts_schema(schema_session)
        await schema_session.commit()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", timeout=20.0) as client:
        student_id, student_email, student_pw = await _register_temp_user(client, moy_test_legal_documents, "qa_gestao_stu")

        # 1. Estudante comum não pode autenticar no console gerencial
        res_stu = await client.post(
            "/api/v1/auth/admin/login",
            json={"email": student_email, "password": student_pw},
        )
        assert res_stu.status_code == 403

        # Estudante com token normal também não acessa /admin/executive-summary
        stu_login = await client.post(
            "/api/v1/auth/login/json",
            json={"email": student_email, "password": student_pw},
        )
        assert stu_login.status_code == 200
        stu_headers = {"Authorization": f"Bearer {stu_login.json()['access_token']}"}
        client.cookies.clear()
        res_forbid = await client.get("/api/v1/admin/executive-summary", headers=stu_headers)
        assert res_forbid.status_code == 403

        # 2. Promove usuário temporário a ADMIN no DB para testar fluxo completo do console /gestao
        admin_id, admin_email, admin_pw = await _register_temp_user(client, moy_test_legal_documents, "qa_gestao_adm")
        async with AsyncSessionLocal() as s:
            await s.execute(
                text("UPDATE users SET role = 'admin' WHERE id = :uid"),
                {"uid": uuid.UUID(admin_id)},
            )
            s.add(AdminRoleAssignment(
                user_id=uuid.UUID(admin_id),
                rbac_role="superadmin",
                reason="Fixture isolada de teste do console administrativo",
            ))
            await s.commit()

        adm_login = await client.post(
            "/api/v1/auth/admin/login",
            json={"email": admin_email, "password": admin_pw},
        )
        assert adm_login.status_code == 200, adm_login.text
        token = adm_login.json()["access_token"]
        client.cookies.clear()
        payload = decode_token(token)
        assert payload is not None
        assert payload.get("scope") == "admin"

        adm_headers = {"Authorization": f"Bearer {token}"}

        # MFA é obrigatório para o console administrativo: sessão sem segundo fator é bloqueada.
        pre_mfa = await client.get("/api/v1/admin/executive-summary", headers=adm_headers)
        assert pre_mfa.status_code == 403, pre_mfa.text
        assert pre_mfa.json()["detail"]["code"] == "ADMIN_MFA_REQUIRED"

        # Ativa MFA TOTP real da conta temporária e confirma com código válido.
        setup = await client.post("/api/v1/auth/admin/mfa/setup", headers=adm_headers)
        assert setup.status_code == 200, setup.text
        totp_secret = setup.json()["secret"]
        confirm = await client.post(
            "/api/v1/auth/admin/mfa/confirm",
            headers=adm_headers,
            json={"code": compute_totp_code(totp_secret)[0]},
        )
        assert confirm.status_code == 200, confirm.text
        assert confirm.json()["mfa_enabled"] is True

        # 3. Valida endpoints executivos do console /gestao
        exec_sum = await client.get("/api/v1/admin/executive-summary", headers=adm_headers)
        assert exec_sum.status_code == 200, exec_sum.text
        assert "users" in exec_sum.json() and "engagement" in exec_sum.json()

        exams_res = await client.get("/api/v1/admin/exams", headers=adm_headers)
        assert exams_res.status_code == 200

        pay_res = await client.get("/api/v1/admin/payments", headers=adm_headers)
        assert pay_res.status_code == 200

        fb_res = await client.get("/api/v1/admin/feedbacks", headers=adm_headers)
        assert fb_res.status_code == 200

        # 4. Proteção contra auto-desativação
        self_block = await client.patch(
            f"/api/v1/admin/users/{admin_id}/status",
            headers=adm_headers,
            json={"is_active": False},
        )
        assert self_block.status_code == 400

        # 5. Verifica que o admin_login foi gravado na trilha de auditoria
        audit_res = await client.get("/api/v1/admin/audit-logs", headers=adm_headers)
        assert audit_res.status_code == 200
        assert any(
            log["admin_email"] == admin_email and log["action"] == "admin_login"
            for log in audit_res.json()
        )

        # Limpeza dos dados sintéticos de teste
        async with AsyncSessionLocal() as s:
            await s.execute(
                text("DELETE FROM admin_audit_logs WHERE admin_email LIKE 'qa_gestao_%@olivio.com.br'")
            )
            await s.execute(
                text("DELETE FROM users WHERE email LIKE 'qa_gestao_%@olivio.com.br'")
            )
            await s.commit()
