"""Serviço de RBAC granular, sessões administrativas revogáveis e autorização server-side."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Annotated, FrozenSet, Optional, Sequence

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.models.control_center import AdminRoleAssignment, AdminSession
from app.models.user import User, UserRoleEnum

ADMIN_COOKIE_NAME = "moy_admin_session"
ADMIN_INACTIVITY_TIMEOUT_MINUTES = 120

# Permissões granulares por domínio funcional (Seção 22.2)
ALL_PERMISSIONS: FrozenSet[str] = frozenset({
    "executive:read",
    "executive:write",
    "reports:read",
    "reports:export",
    "users:read",
    "users:write",
    "users:sensitive",
    "finance:read",
    "finance:write",
    "finance:refund",
    "subscriptions:read",
    "subscriptions:write",
    "marketing:read",
    "marketing:write",
    "academic:read",
    "academic:write",
    "academic:publish",
    "boards:read",
    "boards:curate",
    "repository:read",
    "repository:write",
    "pedagogical:read",
    "ai:read",
    "ai:write",
    "ai:prompts",
    "infra:read",
    "infra:operate",
    "quality:read",
    "quality:write",
    "support:read",
    "support:write",
    "governance:read",
    "governance:write",
    "security:read",
    "security:write",
    "audit:read",
    "privacy:read",
    "privacy:write",
    "maintenance:read",
    "maintenance:write",
    "maintenance:global",
    "incidents:read",
    "incidents:write",
})

RBAC_ROLES: dict[str, dict] = {
    "superadmin": {
        "label": "Superadministrador",
        "description": "Acesso irrestrito a todos os 18 módulos, governança, RBAC e manutenção global.",
        "permissions": ALL_PERMISSIONS,
    },
    "general_admin": {
        "label": "Administrador Geral",
        "description": "Gestão executiva e operacional ampla, exceto alteração de papéis superadmin.",
        "permissions": ALL_PERMISSIONS - {"security:write"},
    },
    "finance_manager": {
        "label": "Gestor Financeiro",
        "description": "Receitas, despesas, conciliação, estornos, relatórios financeiros e custos de IA.",
        "permissions": frozenset({
            "executive:read", "reports:read", "reports:export",
            "finance:read", "finance:write", "finance:refund",
            "subscriptions:read", "ai:read", "audit:read",
        }),
    },
    "commercial_manager": {
        "label": "Gestor Comercial",
        "description": "Usuários, planos, assinaturas, cupons, contratos e marketing/crescimento.",
        "permissions": frozenset({
            "executive:read", "reports:read", "users:read", "users:write",
            "subscriptions:read", "subscriptions:write",
            "marketing:read", "marketing:write", "finance:read",
        }),
    },
    "academic_manager": {
        "label": "Gestor Acadêmico",
        "description": "Concursos, editais, inteligência de bancas, acervo e inteligência pedagógica.",
        "permissions": frozenset({
            "executive:read", "reports:read",
            "academic:read", "academic:write", "academic:publish",
            "boards:read", "boards:curate",
            "repository:read", "repository:write",
            "pedagogical:read", "quality:read", "quality:write",
        }),
    },
    "curator": {
        "label": "Curador Pedagógico",
        "description": "Revisão BancaDNA, Hack de Banca, acervo de questões e qualidade de conteúdo.",
        "permissions": frozenset({
            "academic:read", "boards:read", "boards:curate",
            "repository:read", "repository:write", "quality:read", "quality:write",
        }),
    },
    "ai_manager": {
        "label": "Gestor de IA",
        "description": "Orquestração de modelos, roteamento, custos, cotas, prompts e avaliações.",
        "permissions": frozenset({
            "executive:read", "ai:read", "ai:write", "ai:prompts",
            "infra:read", "quality:read", "quality:write",
        }),
    },
    "infra_operator": {
        "label": "Operador de Infraestrutura",
        "description": "Observabilidade, filas, backups, manutenção e gestão de incidentes.",
        "permissions": frozenset({
            "executive:read", "infra:read", "infra:operate",
            "maintenance:read", "maintenance:write", "maintenance:global",
            "incidents:read", "incidents:write", "audit:read",
        }),
    },
    "support_agent": {
        "label": "Atendimento & Suporte",
        "description": "Chamados, relatos de estudantes, consulta cadastral básica e manutenção (leitura).",
        "permissions": frozenset({
            "users:read", "support:read", "support:write",
            "maintenance:read", "incidents:read",
        }),
    },
    "dpo": {
        "label": "Encarregado de Privacidade (DPO)",
        "description": "Privacidade, LGPD, solicitações de titulares, retenção e auditoria.",
        "permissions": frozenset({
            "users:read", "privacy:read", "privacy:write",
            "security:read", "audit:read", "reports:read",
        }),
    },
    "auditor": {
        "label": "Auditor Independente",
        "description": "Acesso somente leitura a auditoria, segurança, financeiro, relatórios e manutenção.",
        "permissions": frozenset({
            "executive:read", "reports:read", "users:read", "finance:read",
            "subscriptions:read", "academic:read", "boards:read", "repository:read",
            "pedagogical:read", "ai:read", "infra:read", "quality:read",
            "support:read", "governance:read", "security:read", "audit:read",
            "privacy:read", "maintenance:read", "incidents:read",
        }),
    },
    "readonly": {
        "label": "Consulta Somente Leitura",
        "description": "Visualização executiva e operacional sem permissão de escrita.",
        "permissions": frozenset({
            "executive:read", "reports:read", "maintenance:read", "infra:read",
        }),
    },
}


@dataclass(frozen=True)
class AdminContext:
    user: User
    rbac_role: str
    permissions: FrozenSet[str]
    session: Optional[AdminSession]
    jti: Optional[str]


def extract_admin_token(request: Request) -> Optional[str]:
    """Extrai o token administrativo do header Authorization Bearer (se explícito) ou do cookie HttpOnly."""
    auth_header = request.headers.get("Authorization") or ""
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    cookie_token = request.cookies.get(ADMIN_COOKIE_NAME)
    if cookie_token:
        return cookie_token.strip()
    return None


async def resolve_admin_rbac_role(db: AsyncSession, user: User) -> str:
    """Resolve o perfil RBAC do administrador (sem elevação por ausência de atribuição)."""
    res = await db.execute(
        select(AdminRoleAssignment).where(AdminRoleAssignment.user_id == user.id)
    )
    assignment = res.scalar_one_or_none()
    if assignment and assignment.rbac_role in RBAC_ROLES:
        return assignment.rbac_role
    return "readonly"


async def get_current_admin_context(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> AdminContext:
    """Valida autenticação isolada do console /gestao, sessão não-revogada e inatividade."""
    token = extract_admin_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão administrativa ausente ou expirada.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token administrativo inválido ou expirado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if payload.get("scope") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sessão de estudante não autorizada no Console Administrativo.",
        )

    try:
        user_uuid = uuid.UUID(str(payload.get("sub")))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificador de sessão inválido.",
        )

    user = (await db.execute(select(User).where(User.id == user_uuid))).scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Conta administrativa não encontrada.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Conta administrativa desativada.",
        )

    user_role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if user_role_str != UserRoleEnum.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )

    now = datetime.now(timezone.utc)
    jti = payload.get("jti")
    session_obj: Optional[AdminSession] = None
    if not jti:
        raise HTTPException(401, detail="Sessão administrativa não registrada.")
    session_obj = (
        await db.execute(select(AdminSession).where(AdminSession.jti == str(jti)))
    ).scalar_one_or_none()
    if not session_obj or session_obj.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão administrativa não registrada ou expirada.",
        )
    if session_obj.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão administrativa revogada.",
        )
    if session_obj.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão administrativa expirada.",
        )
    inactivity_limit = timedelta(minutes=ADMIN_INACTIVITY_TIMEOUT_MINUTES)
    if session_obj.last_seen_at and (now - session_obj.last_seen_at) > inactivity_limit:
        session_obj.revoked_at = now
        session_obj.revoked_reason = "inactivity_timeout"
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão administrativa encerrada por inatividade.",
        )
    # Atualiza last_seen_at de forma leve (a cada 60s para evitar writes excessivos)
    if not session_obj.last_seen_at or (now - session_obj.last_seen_at).total_seconds() >= 60:
        session_obj.last_seen_at = now
        await db.flush()

    from app.core.csrf_protection import validate_csrf_and_origin
    validate_csrf_and_origin(request, expected_subject=str(user.id))

    rbac_role = await resolve_admin_rbac_role(db, user)
    perms = RBAC_ROLES.get(rbac_role, RBAC_ROLES["readonly"])["permissions"]
    return AdminContext(
        user=user,
        rbac_role=rbac_role,
        permissions=perms,
        session=session_obj,
        jti=str(jti) if jti else None,
    )


def require_admin_permission(required: str | Sequence[str]):
    """Dependência FastAPI que exige sessão admin isolada + permissão RBAC granular."""
    required_list = [required] if isinstance(required, str) else list(required)

    async def checker(
        ctx: Annotated[AdminContext, Depends(get_current_admin_context)],
    ) -> AdminContext:
        enforce_admin_mfa_verified(ctx.session)
        missing = [p for p in required_list if p not in ctx.permissions]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permissão insuficiente para esta operação ({', '.join(missing)}).",
            )
        return ctx

    return checker




def require_admin_user(required: str):
    """Reuse the console's session, MFA and RBAC for handlers expecting a User."""
    async def checker(ctx: AdminContext = Depends(require_admin_permission(required))) -> User:
        return ctx.user

    return checker


def enforce_admin_mfa_verified(session_obj: Optional[AdminSession]) -> None:
    """B1.1: Bloqueia qualquer operação administrativa se o segundo fator (MFA/TOTP) não foi validado na sessão."""
    if session_obj is None or not bool(getattr(session_obj, "mfa_verified", False)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "ADMIN_MFA_REQUIRED",
                "message": "Autenticação de dois fatores (MFA/TOTP) obrigatória para acessar o Console Administrativo.",
            },
        )

def is_cookie_secure() -> bool:
    return str(getattr(settings, "ENVIRONMENT", "")).lower() == "production"
