"""
test_security_step6.py — Step 6 backend API tests for Security:
- Create security devices, execute actions, read merged Activity timeline (`GET /api/v1/security/devices/{id}/activity`)
- Bulk delete via `POST /api/v1/security/devices/bulk-delete` + AuditLog (`security.device.bulk_delete`)
- RBAC enforcement (Viewer gets 403 on bulk-delete & mutations)
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_security_step6_activity_bulk_delete_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    sec_role = (await db_session.execute(select(Role).where(Role.name == "Security Officer"))).scalar_one()

    admin = User(username="s6_admin", email="s6_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    officer = User(username="s6_officer", email="s6_officer@test.com", password_hash=hash_password("OfficerPass123!"), is_active=True)
    officer.roles.append(sec_role)
    db_session.add_all([admin, officer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    login_a = await client.post("/api/v1/auth/login", json={"username": "s6_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create two security devices
    c1 = await client.post(
        "/api/v1/security/devices",
        headers=adm_headers,
        json={"name": "Step6-Cam-North", "device_kind": "cctv", "fov_deg": 85, "reach_m": 8.0},
    )
    assert c1.status_code == 201
    dev1 = c1.json()

    c2 = await client.post(
        "/api/v1/security/devices",
        headers=adm_headers,
        json={"name": "Step6-Door-Vault", "device_kind": "fingerprint"},
    )
    assert c2.status_code == 201
    dev2 = c2.json()

    # 2. Trigger an alert action and check merged device activity (event + audit)
    act_r = await client.post(
        f"/api/v1/security/devices/{dev1['id']}/action",
        headers=adm_headers,
        json={"action": "trigger_alert", "message": "Step 6 smoke alert"},
    )
    assert act_r.status_code == 200

    hist = await client.get(f"/api/v1/security/devices/{dev1['id']}/activity", headers=adm_headers)
    assert hist.status_code == 200
    events = hist.json()["events"]
    assert any(e["kind"] == "event" and e["status"] == "camera_alert" for e in events)
    assert any(e["kind"] == "audit" and e["status"] == "security.device.create" for e in events)

    # 3. Bulk delete both devices
    bdel = await client.post(
        "/api/v1/security/devices/bulk-delete",
        headers=adm_headers,
        json={"device_ids": [dev1["id"], dev2["id"]]},
    )
    assert bdel.status_code == 200
    assert bdel.json()["deleted"] == 2

    audit_actions = set((await db_session.execute(select(AuditLog.action))).scalars().all())
    assert "security.device.bulk_delete" in audit_actions

    # 4. Security Officer RBAC: can read devices & events, blocked on bulk-delete & create
    login_v = await client.post("/api/v1/auth/login", json={"username": "s6_officer", "password": "OfficerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/security/devices", headers=v_headers)).status_code == 200
    assert (
        await client.post("/api/v1/security/devices/bulk-delete", headers=v_headers, json={"device_ids": ["nonexistent"]})
    ).status_code == 403
    assert (
        await client.post("/api/v1/security/devices", headers=v_headers, json={"name": "Blocked-Cam", "device_kind": "cctv"})
    ).status_code == 403
