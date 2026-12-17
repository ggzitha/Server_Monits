from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.deps import get_db, require_permission
from backend.app.core.audit import record_audit_log
from backend.app.core.rbac import PERMISSIONS
from backend.app.db.models.user import Role

router = APIRouter(prefix="/roles", tags=["roles"])


class CreateRoleRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=64)
    description: str = ""
    permissions: List[str] = Field(default_factory=list)


class UpdateRoleRequest(BaseModel):
    description: str = ""
    permissions: List[str] = Field(default_factory=list)


@router.get("", dependencies=[Depends(require_permission("roles:read"))])
async def list_roles(db: AsyncSession = Depends(get_db)):
    """List all system and custom roles along with the permissions dictionary."""
    stmt = select(Role).order_by(Role.is_system.desc(), Role.name.asc())
    roles = (await db.execute(stmt)).scalars().all()

    return {
        "roles": [
            {
                "id": r.id,
                "name": r.name,
                "description": r.description,
                "permissions": r.permissions,
                "is_system": r.is_system,
            }
            for r in roles
        ],
        "available_permissions": PERMISSIONS,
    }


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permission("roles:write"))])
async def create_role(req: CreateRoleRequest, request: Request, db: AsyncSession = Depends(get_db)):
    """Create a new custom role."""
    name = req.name.strip()
    chk = await db.execute(select(Role).where(Role.name == name))
    if chk.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Role name already exists")

    valid_perms = [p for p in req.permissions if p in PERMISSIONS]
    new_role = Role(
        name=name,
        description=req.description.strip(),
        permissions=valid_perms,
        is_system=False,
    )
    db.add(new_role)
    await db.commit()
    await db.refresh(new_role)

    await record_audit_log(
        db,
        "ROLE_CREATE",
        resource_type="roles",
        resource_id=new_role.id,
        details={"name": new_role.name, "permissions": valid_perms},
        request=request,
    )

    return {
        "id": new_role.id,
        "name": new_role.name,
        "description": new_role.description,
        "permissions": new_role.permissions,
        "is_system": False,
    }


@router.put("/{role_id}", dependencies=[Depends(require_permission("roles:write"))])
async def update_role(role_id: str, req: UpdateRoleRequest, request: Request, db: AsyncSession = Depends(get_db)):
    """Update permissions or description of a custom role."""
    role = (await db.execute(select(Role).where(Role.id == role_id))).scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot modify built-in system role")

    valid_perms = [p for p in req.permissions if p in PERMISSIONS]
    role.description = req.description.strip()
    role.permissions = valid_perms
    await db.commit()

    await record_audit_log(
        db,
        "ROLE_UPDATE",
        resource_type="roles",
        resource_id=role.id,
        details={"name": role.name, "permissions": valid_perms},
        request=request,
    )
    return {
        "success": True,
        "message": "Role updated",
        "role": {
            "id": role.id,
            "name": role.name,
            "description": role.description,
            "permissions": role.permissions,
            "is_system": role.is_system,
        },
    }


@router.delete("/{role_id}", dependencies=[Depends(require_permission("roles:write"))])
async def delete_role(role_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    """Delete a custom role (built-in system roles cannot be deleted)."""
    role = (await db.execute(select(Role).where(Role.id == role_id))).scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot delete built-in system role")

    name = role.name
    await db.delete(role)
    await db.commit()

    await record_audit_log(
        db,
        "ROLE_DELETE",
        resource_type="roles",
        resource_id=role_id,
        details={"name": name},
        request=request,
    )
    return {"success": True, "deleted": True, "id": role_id}
