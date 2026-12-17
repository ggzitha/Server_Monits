"""
test_sensors_step3.py — Step 3 backend API tests for DB Sensors & Lights:
- Per-sensor threshold persistence via POST /api/v1/sensors/readings + returned by GET /api/v1/sensors
- Bulk delete via POST /api/v1/sensors/bulk-delete
- Sensor Activity timeline via GET /api/v1/sensors/{identifier}/activity
- RBAC enforcement (Viewer gets 403 on write/delete/bulk-delete/sync-sql)
- AuditLog recording for SENSOR_UPSERT, SENSOR_DELETE, SENSOR_BULK_DELETE, SENSOR_SYNC_SQL
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_sensors_step3_crud_thresholds_bulk_activity_rbac_and_audit(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s3_admin", email="s3_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s3_viewer", email="s3_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([admin, viewer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    # Login as Admin
    login_a = await client.post("/api/v1/auth/login", json={"username": "s3_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create sensor with custom thresholds
    r1 = await client.post(
        "/api/v1/sensors/readings",
        headers=adm_headers,
        json={
            "identifier": "step3_aisle_a1",
            "name": "Cold Aisle A1",
            "sensor_type": "thermohygrometer",
            "area_id": "server_alpha",
            "floor_id": "ground",
            "placement_x": 4.2,
            "placement_z": 3.1,
            "placement_y": 1.6,
            "temperature": 21.4,
            "humidity": 46.0,
            "temp_min_warning": 16.0,
            "temp_max_warning": 26.0,
            "temp_min_critical": 11.0,
            "temp_max_critical": 31.0,
            "humidity_min_warning": 32.0,
            "humidity_max_warning": 62.0,
            "humidity_min_critical": 22.0,
            "humidity_max_critical": 72.0,
        },
    )
    assert r1.status_code == 200
    assert r1.json()["status"] == "online"

    # Verify GET /api/v1/sensors returns threshold values
    s_list = await client.get("/api/v1/sensors", headers=adm_headers)
    assert s_list.status_code == 200
    created = next((s for s in s_list.json() if s["identifier"] == "step3_aisle_a1"), None)
    assert created is not None
    assert created["temp_max_warning"] == 26.0
    assert created["temp_max_critical"] == 31.0
    assert created["humidity_min_warning"] == 32.0
    assert created["humidity_max_critical"] == 72.0

    # 2. Verify Activity endpoint includes audit events for this sensor
    act_res = await client.get("/api/v1/sensors/step3_aisle_a1/activity", headers=adm_headers)
    assert act_res.status_code == 200
    events = act_res.json()["events"]
    assert any(ev["kind"] == "audit" and ev["status"] == "SENSOR_UPSERT" for ev in events)

    # 3. Create two more sensors & test bulk delete
    for ident in ("step3_bulk_1", "step3_bulk_2"):
        res = await client.post(
            "/api/v1/sensors/readings",
            headers=adm_headers,
            json={"identifier": ident, "name": ident, "temperature": 22.0, "humidity": 44.0},
        )
        assert res.status_code == 200

    bulk_res = await client.post(
        "/api/v1/sensors/bulk-delete",
        headers=adm_headers,
        json={"identifiers": ["step3_bulk_1", "step3_bulk_2"]},
    )
    assert bulk_res.status_code == 200
    assert bulk_res.json()["deleted"] == 2

    # 4. Sync SQL endpoint + single delete
    sync_res = await client.post("/api/v1/sensors/sync-sql", headers=adm_headers)
    assert sync_res.status_code == 200

    del_res = await client.delete("/api/v1/sensors/step3_aisle_a1", headers=adm_headers)
    assert del_res.status_code == 200

    # Verify AuditLog entries were created
    audit_actions = set(
        (await db_session.execute(select(AuditLog.action))).scalars().all()
    )
    assert {"SENSOR_UPSERT", "SENSOR_DELETE", "SENSOR_BULK_DELETE", "SENSOR_SYNC_SQL"}.issubset(audit_actions)

    # 5. Viewer RBAC: can read sensors & activity, but gets 403 on write/delete/bulk-delete/sync-sql
    login_v = await client.post("/api/v1/auth/login", json={"username": "s3_viewer", "password": "ViewerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/sensors", headers=v_headers)).status_code == 200
    assert (
        await client.post(
            "/api/v1/sensors/readings",
            headers=v_headers,
            json={"identifier": "viewer_blocked", "name": "Blocked", "temperature": 20.0},
        )
    ).status_code == 403
    assert (
        await client.post("/api/v1/sensors/bulk-delete", headers=v_headers, json={"identifiers": ["server_alpha_env"]})
    ).status_code == 403
    assert (await client.post("/api/v1/sensors/sync-sql", headers=v_headers)).status_code == 403
    assert (await client.delete("/api/v1/sensors/server_alpha_env", headers=v_headers)).status_code == 403
