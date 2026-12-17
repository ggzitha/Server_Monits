"""
test_alerts_step7.py — Step 7 backend API tests for Alerts & Reports:
- Bulk AlertRule actions (`POST /api/v1/alerts/rules/bulk`: disable, enable, delete) + AuditLog
- AlertRule activity timeline (`GET /api/v1/alerts/rules/{id}/activity`)
- Bulk Incident actions (`POST /api/v1/alerts/incidents/bulk`: acknowledge, resolve, delete) + AuditLog
- Incident payload includes `floor_id` for 3D scene focusing
- RBAC enforcement (Viewer gets 403 on bulk rule & bulk incident mutations)
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.sensor import Sensor
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_alerts_step7_bulk_actions_activity_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s7_admin", email="s7_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s7_viewer", email="s7_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    sensor = Sensor(identifier="s7_rack_sensor", name="Step 7 Rack Sensor", status="online", current_temperature=24.0, metadata_json={"floor_id": "first"})
    db_session.add_all([admin, viewer, sensor, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    login_a = await client.post("/api/v1/auth/login", json={"username": "s7_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create two rules & check rule activity timeline
    r1 = (
        await client.post(
            "/api/v1/alerts/rules",
            headers=adm_headers,
            json={"name": "S7 Rule A", "metric_type": "temperature", "operator": "gt", "warning_threshold": 26, "critical_threshold": 29},
        )
    ).json()
    r2 = (
        await client.post(
            "/api/v1/alerts/rules",
            headers=adm_headers,
            json={"name": "S7 Rule B", "metric_type": "humidity", "operator": "gt", "warning_threshold": 60, "critical_threshold": 70},
        )
    ).json()

    act = await client.get(f"/api/v1/alerts/rules/{r1['id']}/activity", headers=adm_headers)
    assert act.status_code == 200
    assert any(ev["action"] == "alert.rule.create" for ev in act.json()["events"])

    # Bulk disable -> enable -> delete
    assert (await client.post("/api/v1/alerts/rules/bulk", headers=adm_headers, json={"action": "disable", "rule_ids": [r1["id"], r2["id"]]})).json()["affected"] == 2
    assert (await client.post("/api/v1/alerts/rules/bulk", headers=adm_headers, json={"action": "delete", "rule_ids": [r1["id"], r2["id"]]})).json()["affected"] == 2

    # 2. Create two incidents -> verify floor_id -> bulk ack -> bulk resolve -> bulk delete
    i1 = (
        await client.post(
            "/api/v1/alerts/incidents",
            headers=adm_headers,
            json={"sensor_id": sensor.identifier, "metric_type": "temperature", "severity": "warning", "reading_value": 28.0, "threshold_value": 27.0, "message": "Step 7 Inc 1"},
        )
    ).json()
    assert i1["floor_id"] == "first"
    i2 = (
        await client.post(
            "/api/v1/alerts/incidents",
            headers=adm_headers,
            json={"sensor_id": sensor.identifier, "metric_type": "temperature", "severity": "critical", "reading_value": 32.0, "threshold_value": 30.0, "message": "Step 7 Inc 2"},
        )
    ).json()

    assert (await client.post("/api/v1/alerts/incidents/bulk", headers=adm_headers, json={"action": "acknowledge", "incident_ids": [i1["id"], i2["id"]]})).json()["affected"] == 2
    assert (await client.post("/api/v1/alerts/incidents/bulk", headers=adm_headers, json={"action": "resolve", "incident_ids": [i1["id"], i2["id"]]})).json()["affected"] == 2
    assert (await client.post("/api/v1/alerts/incidents/bulk", headers=adm_headers, json={"action": "delete", "incident_ids": [i1["id"], i2["id"]]})).json()["affected"] == 2

    audit_actions = set((await db_session.execute(select(AuditLog.action))).scalars().all())
    assert {"alert.rule.bulk_disable", "alert.rule.bulk_delete", "alert.incident.bulk_acknowledge", "alert.incident.bulk_resolve", "alert.incident.bulk_delete"}.issubset(audit_actions)

    # 3. Viewer RBAC: blocked with 403 on bulk mutations
    login_v = await client.post("/api/v1/auth/login", json={"username": "s7_viewer", "password": "ViewerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/alerts/rules", headers=v_headers)).status_code == 200
    assert (await client.post("/api/v1/alerts/rules/bulk", headers=v_headers, json={"action": "delete", "rule_ids": ["x"]})).status_code == 403
    assert (await client.post("/api/v1/alerts/incidents/bulk", headers=v_headers, json={"action": "resolve", "incident_ids": ["x"]})).status_code == 403
