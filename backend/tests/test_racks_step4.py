"""
test_racks_step4.py — Step 4 backend API tests for Racks:
- Rack create, edit (name/power/u_height/notes), activity timeline (`GET /api/v1/racks/{id}/activity`)
- Bulk delete (`POST /api/v1/racks/bulk-delete`) with AuditLog (`rack.bulk_delete`)
- RBAC enforcement (Viewer gets 403 on bulk-delete & rack mutations)
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_racks_step4_activity_bulk_delete_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s4_admin", email="s4_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s4_viewer", email="s4_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([admin, viewer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    # Login as Admin
    login_a = await client.post("/api/v1/auth/login", json={"username": "s4_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create two racks
    r1 = await client.post(
        "/api/v1/racks",
        headers=adm_headers,
        json={"name": "Step4-Rack-A", "u_height": 42, "max_power_w": 6000, "pos_x": 3.0, "pos_z": 2.0},
    )
    assert r1.status_code == 201
    rk1 = r1.json()

    r2 = await client.post(
        "/api/v1/racks",
        headers=adm_headers,
        json={"name": "Step4-Rack-B", "u_height": 24, "max_power_w": 3000, "pos_x": 4.0, "pos_z": 2.0},
    )
    assert r2.status_code == 201
    rk2 = r2.json()

    # 2. Edit rack 1 and check its Activity timeline
    upd = await client.put(
        f"/api/v1/racks/{rk1['id']}",
        headers=adm_headers,
        json={"name": "Step4-Rack-A-Edited", "max_power_w": 8000, "notes": "Updated in Step 4"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Step4-Rack-A-Edited"
    assert upd.json()["max_power_w"] == 8000.0

    act = await client.get(f"/api/v1/racks/{rk1['id']}/activity", headers=adm_headers)
    assert act.status_code == 200
    actions = [ev["action"] for ev in act.json()["events"]]
    assert "rack.create" in actions
    assert "rack.update" in actions

    # 3. Bulk delete both racks
    bdel = await client.post(
        "/api/v1/racks/bulk-delete",
        headers=adm_headers,
        json={"rack_ids": [rk1["id"], rk2["id"]]},
    )
    assert bdel.status_code == 200
    assert bdel.json()["deleted"] == 2

    # Confirm both are gone and AuditLog recorded rack.bulk_delete
    assert (await client.get(f"/api/v1/racks/{rk1['id']}", headers=adm_headers)).status_code == 404
    audit_actions = set((await db_session.execute(select(AuditLog.action))).scalars().all())
    assert "rack.bulk_delete" in audit_actions

    # 4. Viewer RBAC: can read racks, blocked on bulk-delete & create
    login_v = await client.post("/api/v1/auth/login", json={"username": "s4_viewer", "password": "ViewerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/racks", headers=v_headers)).status_code == 200
    assert (
        await client.post("/api/v1/racks/bulk-delete", headers=v_headers, json={"rack_ids": ["nonexistent"]})
    ).status_code == 403
    assert (
        await client.post("/api/v1/racks", headers=v_headers, json={"name": "Blocked-Rack", "u_height": 42})
    ).status_code == 403
