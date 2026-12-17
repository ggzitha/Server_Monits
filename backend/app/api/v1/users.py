from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.api.deps import get_db, require_permission
from backend.app.core.audit import record_audit_log
from backend.app.core.security import hash_password
from backend.app.db.models.auth_tokens import TwoFactorSecret
from backend.app.db.models.user import Role, User

router = APIRouter(prefix="/users", tags=["users"])


class UserCreateRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=64)
    email: EmailStr
    password: str = Field(..., min_length=8)
    role_names: List[str] = ["Viewer"]
    preferred_lang: str = "en"
    preferred_theme: str = "neon"


class UserUpdateRequest(BaseModel):
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None
    role_names: Optional[List[str]] = None
    preferred_lang: Optional[str] = None
    preferred_theme: Optional[str] = None


class UserBulkRequest(BaseModel):
    action: str = Field(..., pattern="^(enable|disable|delete)$")
    user_ids: List[str] = Field(..., min_length=1, max_length=100)


def _serialize_user(u: User) -> dict:
    return {
        "id": u.id,
        "username": u.username,
        "email": u.email,
        "is_active": u.is_active,
        "is_totp_enabled": u.is_totp_enabled,
        "preferred_lang": u.preferred_lang,
        "preferred_theme": u.preferred_theme,
        "roles": [r.name for r in u.roles],
        "last_login_at": u.last_login_at,
        "created_at": u.created_at,
    }


async def _count_active_admins(db: AsyncSession, exclude_ids: Optional[set] = None) -> int:
    stmt = (
        select(func.count(func.distinct(User.id)))
        .join(User.roles)
        .where(Role.name == "Admin", User.is_active.is_(True))
    )
    if exclude_ids:
        stmt = stmt.where(User.id.notin_(list(exclude_ids)))
    return int((await db.execute(stmt)).scalar_one() or 0)


@router.get("", dependencies=[Depends(require_permission("users:read"))])
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
):
    """List users with pagination, search, role, and active status filters."""
    stmt = select(User).options(selectinload(User.roles)).order_by(User.created_at.desc())
    total_stmt = select(func.count(func.distinct(User.id)))

    if search:
        search_filter = f"%{search}%"
        cond = (User.username.ilike(search_filter)) | (User.email.ilike(search_filter))
        stmt = stmt.where(cond)
        total_stmt = total_stmt.where(cond)
    if role:
        stmt = stmt.join(User.roles).where(Role.name == role)
        total_stmt = total_stmt.join(User.roles).where(Role.name == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
        total_stmt = total_stmt.where(User.is_active.is_(is_active))

    total = int((await db.execute(total_stmt)).scalar_one() or 0)
    users = (await db.execute(stmt.offset(skip).limit(limit))).scalars().unique().all()

    return {
        "total": total,
        "items": [_serialize_user(u) for u in users],
    }


@router.post("", dependencies=[Depends(require_permission("users:write"))])
async def create_user(
    req: UserCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Create a new user with assigned roles."""
    stmt = select(User).where((User.username == req.username) | (User.email == req.email))
    if (await db.execute(stmt)).scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username or email already in use")

    roles_res = await db.execute(select(Role).where(Role.name.in_(req.role_names)))
    assigned_roles = list(roles_res.scalars().all())
    if not assigned_roles:
        raise HTTPException(status_code=400, detail="At least one valid role is required")

    new_user = User(
        username=req.username.strip(),
        email=str(req.email).strip(),
        password_hash=hash_password(req.password),
        is_active=True,
        preferred_lang=req.preferred_lang if req.preferred_lang in ("en", "id") else "en",
        preferred_theme=req.preferred_theme if req.preferred_theme in ("neon", "light") else "neon",
    )
    new_user.roles = assigned_roles
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    await record_audit_log(
        db,
        "USER_CREATE",
        resource_type="users",
        resource_id=new_user.id,
        details={"username": new_user.username, "roles": [r.name for r in assigned_roles]},
        request=request,
    )

    return _serialize_user(new_user)


@router.post("/bulk", dependencies=[Depends(require_permission("users:write"))])
async def bulk_user_action(
    req: UserBulkRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Perform bulk enable, disable, or delete on selected users (protecting the last active Admin)."""
    target_ids = list(dict.fromkeys(req.user_ids))
    users = (
        await db.execute(select(User).options(selectinload(User.roles)).where(User.id.in_(target_ids)))
    ).scalars().unique().all()

    if not users:
        raise HTTPException(status_code=404, detail="No matching users found")

    if req.action in ("disable", "delete"):
        remaining_admins = await _count_active_admins(db, exclude_ids=set(target_ids))
        if remaining_admins < 1:
            raise HTTPException(
                status_code=400,
                detail="Operation blocked: at least one active Administrator must remain.",
            )

    affected = []
    for u in users:
        affected.append(u.username)
        if req.action == "enable":
            u.is_active = True
        elif req.action == "disable":
            u.is_active = False
        elif req.action == "delete":
            await db.delete(u)

    await db.commit()
    await record_audit_log(
        db,
        "USER_BULK_ACTION",
        resource_type="users",
        details={"action": req.action, "count": len(affected), "usernames": affected},
        request=request,
    )
    return {"success": True, "action": req.action, "affected": len(affected)}


@router.get("/{user_id}", dependencies=[Depends(require_permission("users:read"))])
async def get_user(user_id: str, db: AsyncSession = Depends(get_db)):
    """Fetch single user by ID."""
    stmt = select(User).options(selectinload(User.roles)).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return _serialize_user(user)


@router.put("/{user_id}", dependencies=[Depends(require_permission("users:write"))])
async def update_user(
    user_id: str,
    req: UserUpdateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Update user attributes, status, password or roles."""
    stmt = select(User).options(selectinload(User.roles)).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    was_admin = any(r.name == "Admin" for r in user.roles)
    changes = {}

    if req.email and str(req.email) != user.email:
        chk = await db.execute(select(User).where(User.email == str(req.email), User.id != user_id))
        if chk.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Email already registered")
        user.email = str(req.email).strip()
        changes["email"] = user.email

    if req.password:
        if len(req.password) < 8:
            raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
        user.password_hash = hash_password(req.password)
        changes["password_reset"] = True

    if req.is_active is not None and req.is_active != user.is_active:
        if not req.is_active and was_admin:
            if await _count_active_admins(db, exclude_ids={user.id}) < 1:
                raise HTTPException(status_code=400, detail="Cannot disable the only active Administrator")
        user.is_active = req.is_active
        changes["is_active"] = req.is_active

    if req.role_names is not None:
        if was_admin and "Admin" not in req.role_names:
            if await _count_active_admins(db, exclude_ids={user.id}) < 1:
                raise HTTPException(status_code=400, detail="Cannot remove Admin role from the only active Administrator")
        roles_res = await db.execute(select(Role).where(Role.name.in_(req.role_names)))
        next_roles = list(roles_res.scalars().all())
        if not next_roles:
            raise HTTPException(status_code=400, detail="At least one valid role is required")
        user.roles = next_roles
        changes["roles"] = [r.name for r in next_roles]

    if req.preferred_lang in ("en", "id"):
        user.preferred_lang = req.preferred_lang
    if req.preferred_theme in ("neon", "light"):
        user.preferred_theme = req.preferred_theme

    await db.commit()
    await db.refresh(user)
    await record_audit_log(
        db,
        "USER_UPDATE",
        resource_type="users",
        resource_id=user.id,
        details={"username": user.username, "changes": changes},
        request=request,
    )
    return {"success": True, "message": "User updated successfully", "user": _serialize_user(user)}


@router.post("/{user_id}/reset-2fa", dependencies=[Depends(require_permission("users:write"))])
async def admin_reset_user_2fa(
    user_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Administratively reset/disable TOTP 2FA for a locked-out user."""
    stmt = select(User).options(selectinload(User.roles)).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_totp_enabled = False
    await db.execute(delete(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id))
    await db.commit()

    await record_audit_log(
        db,
        "USER_2FA_RESET",
        resource_type="users",
        resource_id=user.id,
        details={"username": user.username},
        request=request,
    )
    return {"success": True, "message": f"2FA reset for '{user.username}'", "user": _serialize_user(user)}


@router.delete("/{user_id}", dependencies=[Depends(require_permission("users:write"))])
async def delete_user(
    user_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Delete a user account."""
    stmt = select(User).options(selectinload(User.roles)).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    has_admin = any(r.name == "Admin" for r in user.roles)
    if has_admin and await _count_active_admins(db, exclude_ids={user.id}) < 1:
        raise HTTPException(status_code=400, detail="Cannot delete the only remaining Administrator")

    username = user.username
    await db.delete(user)
    await db.commit()
    await record_audit_log(
        db,
        "USER_DELETE",
        resource_type="users",
        resource_id=user_id,
        details={"username": username},
        request=request,
    )
    return {"success": True, "message": "User deleted"}
