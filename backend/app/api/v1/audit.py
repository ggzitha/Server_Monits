import csv
import io
import json
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.deps import get_db, require_permission
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.user import User

router = APIRouter(prefix="/audit", tags=["audit"])


def _parse_iso_dt(raw: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not raw or not raw.strip():
        return None
    s = raw.strip()
    try:
        if len(s) == 10:
            dt = datetime.fromisoformat(s + ("T23:59:59+00:00" if end_of_day else "T00:00:00+00:00"))
        else:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


def _apply_audit_filters(stmt, action: Optional[str], resource_type: Optional[str], search: Optional[str], date_from: Optional[str], date_to: Optional[str]):
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if resource_type:
        stmt = stmt.where(AuditLog.resource_type == resource_type)
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                AuditLog.action.ilike(q),
                AuditLog.resource_type.ilike(q),
                AuditLog.resource_id.ilike(q),
                AuditLog.ip_address.ilike(q),
            )
        )
    dt_from = _parse_iso_dt(date_from, end_of_day=False)
    if dt_from is not None:
        stmt = stmt.where(AuditLog.created_at >= dt_from)
    dt_to = _parse_iso_dt(date_to, end_of_day=True)
    if dt_to is not None:
        stmt = stmt.where(AuditLog.created_at <= dt_to)
    return stmt


@router.get("/logs", dependencies=[Depends(require_permission("audit:read"))])
async def list_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve audit trail logs with search, action/resource/date filtering, and pagination."""
    base_stmt = _apply_audit_filters(
        select(AuditLog).order_by(AuditLog.created_at.desc()),
        action,
        resource_type,
        search,
        date_from,
        date_to,
    )
    count_stmt = _apply_audit_filters(
        select(func.count(AuditLog.id)),
        action,
        resource_type,
        search,
        date_from,
        date_to,
    )

    total = int((await db.execute(count_stmt)).scalar_one() or 0)
    logs = (await db.execute(base_stmt.offset(skip).limit(limit))).scalars().all()

    user_ids = {l.user_id for l in logs if l.user_id}
    user_map = {}
    if user_ids:
        u_rows = (await db.execute(select(User.id, User.username).where(User.id.in_(list(user_ids))))).all()
        user_map = {uid: uname for uid, uname in u_rows}

    avail_actions = [
        r[0]
        for r in (await db.execute(select(AuditLog.action).distinct().order_by(AuditLog.action.asc()))).all()
        if r[0]
    ]
    avail_resources = [
        r[0]
        for r in (await db.execute(select(AuditLog.resource_type).distinct().order_by(AuditLog.resource_type.asc()))).all()
        if r[0]
    ]

    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "available_actions": avail_actions,
        "available_resources": avail_resources,
        "items": [
            {
                "id": l.id,
                "user_id": l.user_id,
                "username": user_map.get(l.user_id, "system"),
                "action": l.action,
                "resource_type": l.resource_type,
                "resource_id": l.resource_id,
                "details": l.details,
                "ip_address": l.ip_address,
                "user_agent": l.user_agent,
                "created_at": l.created_at,
            }
            for l in logs
        ],
    }


@router.get("/export", dependencies=[Depends(require_permission("audit:read"))])
async def export_audit_logs(
    format: str = Query(default="csv", pattern="^(csv|json)$"),
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    limit: int = Query(default=1000, ge=1, le=5000),
    db: AsyncSession = Depends(get_db),
):
    """Export filtered audit logs as CSV or JSON."""
    stmt = _apply_audit_filters(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit),
        action,
        resource_type,
        search,
        date_from,
        date_to,
    )
    logs = (await db.execute(stmt)).scalars().all()
    user_ids = {l.user_id for l in logs if l.user_id}
    user_map = {}
    if user_ids:
        u_rows = (await db.execute(select(User.id, User.username).where(User.id.in_(list(user_ids))))).all()
        user_map = {uid: uname for uid, uname in u_rows}

    records = [
        {
            "id": l.id,
            "created_at": l.created_at.isoformat() if l.created_at else "",
            "username": user_map.get(l.user_id, "system"),
            "action": l.action,
            "resource_type": l.resource_type or "",
            "resource_id": l.resource_id or "",
            "ip_address": l.ip_address or "",
            "details": l.details or {},
        }
        for l in logs
    ]
    date_tag = datetime.now(timezone.utc).strftime("%Y%m%d")

    if format == "json":
        return Response(
            content=json.dumps({"exported_at": datetime.now(timezone.utc).isoformat(), "count": len(records), "items": records}, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="audit_logs_{date_tag}.json"'},
        )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Timestamp", "User", "Action", "Resource Type", "Resource ID", "IP Address", "Details"])
    for r in records:
        writer.writerow([r["created_at"], r["username"], r["action"], r["resource_type"], r["resource_id"], r["ip_address"], json.dumps(r["details"])])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="audit_logs_{date_tag}.csv"'},
    )
