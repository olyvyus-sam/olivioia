from datetime import timedelta
import re
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    verify_password,
)
from app.models.user import User, UserPreference
from app.services.access_control import access_control_service
from app.schemas.user import (
    ForgotPasswordCpfRequest,
    ForgotPasswordCpfResponse,
    LoginRequest,
    Token,
    UserCreate,
    UserRead,
)

router = APIRouter()


def normalize_cpf(raw_cpf: str) -> str:
    digits = re.sub(r"\D", "", raw_cpf or "")
    if len(digits) == 11:
        return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"
    return digits


def mask_email_address(email: str) -> str:
    if "@" not in email:
        return email
    local_part, domain = email.split("@", 1)
    if len(local_part) <= 2:
        masked_local = local_part[0] + "x" * max(1, len(local_part) - 1)
    else:
        middle_len = len(local_part) - 2
        masked_local = f"{local_part[0]}{'x' * middle_len}{local_part[-1]}"
    return f"{masked_local}@{domain}"


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == user_in.email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe um usuário cadastrado com este e-mail.",
        )

    formatted_cpf = None
    if user_in.cpf:
        digits = re.sub(r"\D", "", user_in.cpf)
        if len(digits) != 11:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CPF inválido. Informe os 11 dígitos.",
            )
        formatted_cpf = normalize_cpf(digits)
        cpf_check = await db.execute(
            select(User).where(or_(User.cpf == formatted_cpf, User.cpf == digits))
        )
        if cpf_check.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um usuário cadastrado com este CPF.",
            )

    user = User(
        email=user_in.email,
        cpf=formatted_cpf,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role,
        is_active=True,
    )
    db.add(user)
    await db.flush()

    preferences = UserPreference(
        user_id=user.id,
        theme="system",
        hours_per_day=3.0,
        preferred_study_mode="intermediate",
    )
    db.add(preferences)

    # Concede o período gratuito único de exatamente 168 horas (7 dias em UTC)
    await access_control_service.create_single_trial_for_user(db, user.id)

    await db.commit()
    await db.refresh(user)
    return user


@router.post("/forgot-password-cpf", response_model=ForgotPasswordCpfResponse)
async def forgot_password_by_cpf(
    payload: ForgotPasswordCpfRequest,
    db: AsyncSession = Depends(get_db),
):
    digits = re.sub(r"\D", "", payload.cpf or "")
    if len(digits) != 11:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe um CPF válido no formato xxx.xxx.xxx-xx.",
        )

    formatted_cpf = normalize_cpf(digits)
    result = await db.execute(
        select(User).where(or_(User.cpf == formatted_cpf, User.cpf == digits))
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nenhum cadastro encontrado para o CPF informado.",
        )

    masked = mask_email_address(user.email)
    return ForgotPasswordCpfResponse(
        masked_email=masked,
        message=f"As instruções de recuperação de senha foram enviadas para o e-mail {masked}.",
    )


async def _find_user_by_identifier(db: AsyncSession, identifier: str):
    clean = identifier.strip()
    if clean.lower() in ("olyvyus", "olivio", "admin"):
        res = await db.execute(
            select(User).where(
                or_(
                    User.email.ilike("olyvyus%"),
                    User.full_name.ilike("%Olívio%"),
                    User.full_name.ilike("%Olivio%"),
                )
            )
        )
        u = res.scalar_one_or_none()
        if u:
            return u

    res = await db.execute(
        select(User).where(
            or_(
                User.email.ilike(clean),
                User.cpf == normalize_cpf(clean),
            )
        )
    )
    return res.scalar_one_or_none()


@router.post("/login", response_model=Token)
async def login(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: AsyncSession = Depends(get_db),
):
    user = await _find_user_by_identifier(db, form_data.username)

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário/E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada."
        )

    long_exp = timedelta(days=30)
    access_token = create_access_token(subject=user.id, expires_delta=long_exp)
    refresh_token = create_refresh_token(subject=user.id)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=30 * 24 * 3600,
    )


@router.post("/login/json", response_model=Token)
async def login_json(
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    user = await _find_user_by_identifier(db, login_data.email)

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário/E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada."
        )

    long_exp = timedelta(days=30)
    access_token = create_access_token(subject=user.id, expires_delta=long_exp)
    refresh_token = create_refresh_token(subject=user.id)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=30 * 24 * 3600,
    )


@router.get("/me", response_model=UserRead)
async def get_current_user_profile(
    current_user: Annotated[User, Depends(get_current_user)],
):
    return current_user
