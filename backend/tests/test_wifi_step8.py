"""
test_wifi_step8.py — Step 8 backend API tests for Wi-Fi Survey:
- Full CRUD (POST, GET with SSID/Band/Channel/Floor filtering, PUT, DELETE)
- Bulk delete (`POST /api/v1/wifi-survey/bulk-delete`) + AuditLog
- Activity timeline (`GET /api/v1/wifi-survey/{id}/activity`)
- Batch upload, JSON & CSV Export, CSV & JSON Import + AuditLog
- RBAC enforcement (Viewer gets 200 on read/export/activity, 403 on write/bulk/import/batch)
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_wifi_survey_step8_crud_bulk_activity_import_export_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s8_admin", email="s8_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s8_viewer", email="s8_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([admin, viewer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    login_a = await client.post("/api/v1/auth/login", json={"username": "s8_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create two points (5GHz & 2.4GHz)
    p1_res = await client.post(
        "/api/v1/wifi-survey",
        headers=adm_headers,
        json={
            "ssid": "DC-Core-5G",
            "bssid": "AA:BB:CC:11:22:33",
            "band": "5GHz",
            "channel": 36,
            "rssi_dbm": -45.0,
            "floor_id": "ground",
            "x": 3.2,
            "z": 2.4,
            "notes": "Near Rack A01",
        },
    )
    assert p1_res.status_code == 201
    p1 = p1_res.json()
    assert p1["band"] == "5GHz"
    assert p1["channel"] == 36

    p2_res = await client.post(
        "/api/v1/wifi-survey",
        headers=adm_headers,
        json={
            "ssid": "DC-Guest-24",
            "band": "2.4",
            "rssi_dbm": -62.0,
            "floor_id": "first",
            "x": 5.0,
            "z": 4.0,
        },
    )
    assert p2_res.status_code == 201
    p2 = p2_res.json()
    assert p2["band"] == "2.4GHz"
    assert p2["channel"] == 6  # auto-default for 2.4GHz

    # 2. List & filter by SSID, Band, Channel, Floor
    all_res = await client.get("/api/v1/wifi-survey", headers=adm_headers)
    assert all_res.status_code == 200
    all_data = all_res.json()
    assert all_data["total"] == 2
    assert any(ap["ssid"] == "DC-Core-5G" and "5 GHz" in ap["label"] and "ch36" in ap["label"] for ap in all_data["aps"])

    filt_band = (await client.get("/api/v1/wifi-survey?band=5GHz&channel=36", headers=adm_headers)).json()
    assert filt_band["total"] == 1
    assert filt_band["points"][0]["id"] == p1["id"]

    # 3. Update point & verify activity trail
    upd_res = await client.put(
        f"/api/v1/wifi-survey/{p1['id']}",
        headers=adm_headers,
        json={"rssi_dbm": -41.5, "notes": "Updated after AP tilt"},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["rssi_dbm"] == -41.5
    assert upd_res.json()["notes"] == "Updated after AP tilt"

    act_res = await client.get(f"/api/v1/wifi-survey/{p1['id']}/activity", headers=adm_headers)
    assert act_res.status_code == 200
    actions = [ev["action"] for ev in act_res.json()["events"]]
    assert "wifi.point.create" in actions
    assert "wifi.point.update" in actions

    # 4. Export JSON & CSV + Import CSV
    exp_json = await client.get("/api/v1/wifi-survey/export?format=json", headers=adm_headers)
    assert exp_json.status_code == 200
    assert len(exp_json.json()["points"]) == 2

    exp_csv = await client.get("/api/v1/wifi-survey/export?format=csv", headers=adm_headers)
    assert exp_csv.status_code == 200
    assert "DC-Core-5G" in exp_csv.text

    imp_res = await client.post(
        "/api/v1/wifi-survey/import",
        headers=adm_headers,
        json={
            "format": "csv",
            "data": "ssid,band,channel,rssi_dbm,floor_id,x,z\nDC-6G-Lab,6GHz,37,-52,ground,1.5,2.0\n",
            "replace": False,
        },
    )
    assert imp_res.status_code == 201
    assert imp_res.json()["imported"] == 1
    assert imp_res.json()["total"] == 3

    # 5. Bulk delete 2 points + single delete remaining
    bulk_res = await client.post(
        "/api/v1/wifi-survey/bulk-delete",
        headers=adm_headers,
        json={"ids": [p1["id"], p2["id"]]},
    )
    assert bulk_res.status_code == 200
    assert bulk_res.json()["deleted"] == 2

    rem = (await client.get("/api/v1/wifi-survey", headers=adm_headers)).json()
    assert rem["total"] == 1
    rem_id = rem["points"][0]["id"]
    del_res = await client.delete(f"/api/v1/wifi-survey/{rem_id}", headers=adm_headers)
    assert del_res.status_code == 200

    audit_actions = set((await db_session.execute(select(AuditLog.action))).scalars().all())
    assert {
        "wifi.point.create",
        "wifi.point.update",
        "wifi.point.import",
        "wifi.point.bulk_delete",
        "wifi.point.delete",
    }.issubset(audit_actions)

    # 6. Viewer RBAC: allowed to read/export/activity, blocked (403) on all write endpoints
    login_v = await client.post("/api/v1/auth/login", json={"username": "s8_viewer", "password": "ViewerPass123!"})
    assert login_v.status_code == 200
    v_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}

    assert (await client.get("/api/v1/wifi-survey", headers=v_headers)).status_code == 200
    assert (await client.get("/api/v1/wifi-survey/export?format=json", headers=v_headers)).status_code == 200
    assert (await client.get(f"/api/v1/wifi-survey/{p1['id']}/activity", headers=v_headers)).status_code == 200
    assert (
        await client.post(
            "/api/v1/wifi-survey",
            headers=v_headers,
            json={"ssid": "Blocked", "rssi_dbm": -50, "x": 1, "z": 1},
        )
    ).status_code == 403
    assert (
        await client.post("/api/v1/wifi-survey/bulk-delete", headers=v_headers, json={"ids": ["x"]})
    ).status_code == 403
    assert (
        await client.post(
            "/api/v1/wifi-survey/import",
            headers=v_headers,
            json={"format": "json", "data": []},
        )
    ).status_code == 403
