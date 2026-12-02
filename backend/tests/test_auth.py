import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_and_login_flow(client: AsyncClient):
    # 1. Cadastro de novo usuário
    user_data = {
        "email": "estudante.teste@concurso.com",
        "password": "SenhaSegura123!",
        "full_name": "Estudante de Concurso",
        "role": "student",
    }
    register_response = await client.post("/api/v1/auth/register", json=user_data)
    assert register_response.status_code == 201
    user_created = register_response.json()
    assert user_created["email"] == user_data["email"]
    assert user_created["full_name"] == user_data["full_name"]
    assert "id" in user_created
    assert "hashed_password" not in user_created

    # 2. Login com JSON
    login_response = await client.post(
        "/api/v1/auth/login/json",
        json={"email": user_data["email"], "password": user_data["password"]},
    )
    assert login_response.status_code == 200
    token_data = login_response.json()
    assert "access_token" in token_data
    assert "refresh_token" in token_data
    assert token_data["token_type"] == "bearer"

    # 3. Acesso à rota autenticada /me
    headers = {"Authorization": f"Bearer {token_data['access_token']}"}
    me_response = await client.get("/api/v1/auth/me", headers=headers)
    assert me_response.status_code == 200
    me_data = me_response.json()
    assert me_data["email"] == user_data["email"]


@pytest.mark.asyncio
async def test_login_invalid_password(client: AsyncClient):
    login_response = await client.post(
        "/api/v1/auth/login/json",
        json={"email": "inexistente@concurso.com", "password": "senhaerrada"},
    )
    assert login_response.status_code == 401
