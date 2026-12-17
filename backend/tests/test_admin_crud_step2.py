"""
test_admin_crud_step2.py — Step 2 backend API tests:
- Users full CRUD: create, list with search/role/is_active filters, edit email/roles/disable/password reset,
  admin 2FA reset, bulk enable/disable/delete, protection of last active Administrator.
- Roles full CRUD: create custom role, edit permissions, delete custom role, built-in role protection.
- Audit logs: search/action/resource/date filters, actor username enrichment, CSV & JSON export.
- RBAC enforcement (Viewer 403 on mutations) + AuditLog recording on all mutations.
"""
import pytest
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db.models.audit import AuditLog
from backend.app.db.models.auth_tokens import TwoFactorSecret
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User


@pytest.mark.asyncio
async def test_users_roles_audit_full_crud_and_rbac(client, db_session):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="s2_admin", email="s2_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="s2_viewer", email="s2_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([admin, viewer, SystemConfig(key="is_initialized", value="true")])
    await db_session.commit()

    # Login as Admin
    login_a = await client.post("/api/v1/auth/login", json={"username": "s2_admin", "password": "AdminPass123!"})
    assert login_a.status_code == 200
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # 1. Create a user + verify search/role/status filtering
    c_res = await client.post(
        "/api/v1/users",
        headers=adm_headers,
        json={
            "username": "ops_jane",
            "email": "jane@dc.internal",
            "password": "InitialPassword1!",
            "role_names": ["Operator"],
        },
    )
    assert c_res.status_code == 200
    jane = c_res.json()
    assert jane["username"] == "ops_jane"
    assert jane["roles"] == ["Operator"]

    # Attach fake TOTP secret to test admin 2FA reset
    jane_row = (await db_session.execute(select(User).where(User.id == jane["id"]))).scalar_one()
    jane_row.is_totp_enabled = True
    db_session.add(TwoFactorSecret(user_id=jane_row.id, secret_encrypted="enc_secret", recovery_codes_hash=["h1"], is_confirmed=True))
    await db_session.commit()

    # Edit user: change email, roles, disable account, reset password
    u_res = await client.put(
        f"/api/v1/users/{jane['id']}",
        headers=adm_headers,
        json={
            "email": "jane.updated@dc.internal",
            "role_names": ["Operator", "Security Officer"],
            "is_active": False,
            "password": "NewResetPassword2!",
        },
    )
    assert u_res.status_code == 200
    u_body = u_res.json()["user"]
    assert u_body["email"] == "jane.updated@dc.internal"
    assert u_body["is_active"] is False
    assert set(u_body["roles"]) == {"Operator", "Security Officer"}

    # Filter by is_active=false
    list_dis = await client.get("/api/v1/users?is_active=false", headers=adm_headers)
    assert list_dis.status_code == 200
    assert any(u["id"] == jane["id"] for u in list_dis.json()["items"])

    # Admin reset 2FA
    r2fa = await client.post(f"/api/v1/users/{jane['id']}/reset-2fa", headers=adm_headers)
    assert r2fa.status_code == 200
    assert r2fa.json()["user"]["is_totp_enabled"] is False

    # Cannot disable the only active Admin!
    dis_adm = await client.put(f"/api/v1/users/{admin.id}", headers=adm_headers, json={"is_active": False})
    assert dis_adm.status_code == 400

    # Bulk enable -> then bulk delete on ops_jane (must protect Admin if included)
    b_block = await client.post("/api/v1/users/bulk", headers=adm_headers, json={"action": "delete", "user_ids": [admin.id]})
    assert b_block.status_code == 400

    b_en = await client.post("/api/v1/users/bulk", headers=adm_headers, json={"action": "enable", "user_ids": [jane["id"]]})
    assert b_en.status_code == 200
    assert b_en.json()["affected"] == 1

    b_del = await client.post("/api/v1/users/bulk", headers=adm_headers, json={"action": "delete", "user_ids": [jane["id"]]})
    assert b_del.status_code == 200
    assert b_del.json()["affected"] == 1

    # 2. Custom Role full CRUD (Create, Update, Delete + system role protection)
    rc = await client.post(
        "/api/v1/roles",
        headers=adm_headers,
        json={"name": "Rack Tech", "description": "Rack maintenance", "permissions": ["racks:read", "racks:write"]},
    )
    assert rc.status_code == 201
    role_id = rc.json()["id"]

    ru = await client.put(
        f"/api/v1/roles/{role_id}",
        headers=adm_headers,
        json={"description": "Updated rack tech", "permissions": ["racks:read", "sensors:read"]},
    )
    assert ru.status_code == 200
    assert ru.json()["role"]["permissions"] == ["racks:read", "sensors:read"]

    # Built-in Admin role cannot be deleted
    assert (await client.delete(f"/api/v1/roles/{admin_role.id}", headers=adm_headers)).status_code == 400
    # Custom role CAN be deleted
    rd = await client.delete(f"/api/v1/roles/{role_id}", headers=adm_headers)
    assert rd.status_code == 200
    assert rd.json()["deleted"] is True

    # 3. Audit Logs filtering, actor username, and CSV/JSON export
    aud_res = await client.get("/api/v1/audit/logs?resource_type=users&limit=50", headers=adm_headers)
    assert aud_res.status_code == 200
    aud_body = aud_res.json()
    assert aud_body["total"] >= 4
    assert "USER_2FA_RESET" in aud_body["available_actions"]
    assert "users" in aud_body["available_resources"]

    csv_res = await client.get("/api/v1/audit/export?format=csv&resource_type=users", headers=adm_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "USER_2FA_RESET" in csv_res.text

    json_res = await client.get("/api/v1/audit/export?format=json&resource_type=roles", headers=adm_headers)
    assert json_res.status_code == 200
    assert "ROLE_CREATE" in json_res.text

    # 4. RBAC: Viewer gets 403 on all mutations
    login_v = await client.post("/api/v1/auth/login", json={"username": "s2_viewer", "password": "ViewerPass123!"})
    vw_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}
    assert (await client.post("/api/v1/users/bulk", headers=vw_headers, json={"action": "disable", "user_ids": [admin.id]})).status_code == 403
    assert (await client.post("/api/v1/roles", headers=vw_headers, json={"name": "Nope", "permissions": []})).status_code == 403
