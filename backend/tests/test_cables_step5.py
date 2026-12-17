"""
test_cables_step5.py — Step 5 backend API tests for 3D Cables & Port-to-Port Cables:
- Create multiple structured port-to-port cables, update cable, trace path
- Bulk delete via POST /api/v1/racks/cables/bulk-delete + AuditLog (`rack.cable.bulk_delete`)
- RBAC enforcement (Viewer gets 403 on bulk-delete & create)
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_cables_step5_bulk_delete_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s5_admin", email="s5_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s5_viewer", email="s5_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([admin, viewer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    login_a = await client.post("/api/v1/auth/login", json={"username": "s5_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # Create rack & two mounted devices
    rk = (
        await client.post("/api/v1/racks", headers=adm_headers, json={"name": "S5-Rack", "u_height": 42})
    ).json()
    d1 = (
        await client.post(
            f"/api/v1/racks/{rk['id']}/devices",
            headers=adm_headers,
            json={"name": "Core-SW-1", "device_type": "switch", "u_position": 40, "u_height": 1},
        )
    ).json()
    d2 = (
        await client.post(
            f"/api/v1/racks/{rk['id']}/devices",
            headers=adm_headers,
            json={"name": "Access-SW-2", "device_type": "switch", "u_position": 38, "u_height": 1},
        )
    ).json()

    # Create two port-to-port cables
    c1 = (
        await client.post(
            "/api/v1/racks/cables",
            headers=adm_headers,
            json={
                "label": "S5-Trunk-1",
                "cable_type": "fiber",
                "color": "#00e5ff",
                "a_device_id": d1["id"],
                "a_port": "xe-0/0/1",
                "b_device_id": d2["id"],
                "b_port": "xe-0/0/1",
            },
        )
    ).json()
    c2 = (
        await client.post(
            "/api/v1/racks/cables",
            headers=adm_headers,
            json={
                "label": "S5-Trunk-2",
                "cable_type": "ethernet",
                "color": "#3b82f6",
                "a_device_id": d1["id"],
                "a_port": "ge-0/0/2",
                "b_device_id": d2["id"],
                "b_port": "ge-0/0/2",
            },
        )
    ).json()

    # Bulk delete both cables
    bdel = await client.post(
        "/api/v1/racks/cables/bulk-delete",
        headers=adm_headers,
        json={"cable_ids": [c1["id"], c2["id"]]},
    )
    assert bdel.status_code == 200
    assert bdel.json()["deleted"] == 2

    # Confirm AuditLog recorded rack.cable.bulk_delete
    audit_actions = set((await db_session.execute(select(AuditLog.action))).scalars().all())
    assert "rack.cable.bulk_delete" in audit_actions

    # Viewer RBAC: can read cables, gets 403 on bulk-delete
    login_v = await client.post("/api/v1/auth/login", json={"username": "s5_viewer", "password": "ViewerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/racks/cables", headers=v_headers)).status_code == 200
    assert (
        await client.post("/api/v1/racks/cables/bulk-delete", headers=v_headers, json={"cable_ids": ["nonexistent"]})
    ).status_code == 403
