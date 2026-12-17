"""
test_env_configuration.py — Tests for unified .env configuration engine:
- Pydantic Settings validation (invalid enums, ports, JSON, strict prod SECRET_KEY)
- Docker secrets *_FILE convention
- Split DB_* URL assembly (PostgreSQL, MySQL, MariaDB)
- Declarative DATASOURCES_JSON & indexed DATASOURCE_N_* / CAMERA_N_* parsing
- Strict precedence (.env > DB > default), env_locked response & secret non-leakage
- Idempotent zero-touch seeding & /api/v1/settings/reload RBAC
"""
import pytest
from sqlalchemy import select

from backend.app.core.config import (
    DEFAULT_INSECURE_SECRET,
    Settings,
    get_env_controlled_map,
)
from backend.app.core.security import hash_password
from backend.app.db.models.data_source import DataSource
from backend.app.db.models.security import SecurityDevice
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User
from backend.app.main import _seed_declarative_env_resources


def test_settings_validation_and_strict_production():
    bad = Settings(
        _env_file=None,
        APP_ENV="staging",
        DEFAULT_LANGUAGE="de",
        DEFAULT_THEME="purple",
        UI_DEFAULT_QUALITY="ultra",
        LOG_LEVEL="VERBOSE",
        MQTT_PORT=70000,
        TELEMETRY_RETENTION_DAYS=0,
        DATASOURCES_JSON="{not-json",
        CAMERAS_JSON="{}",
    )
    errs = bad.validate_startup(strict=False)
    assert len(errs) >= 8
    assert any("APP_ENV" in e for e in errs)
    assert any("I18N_DEFAULT_LANG" in e for e in errs)
    assert any("THEME_DEFAULT" in e for e in errs)
    assert any("MQTT_PORT" in e for e in errs)
    assert any("DATASOURCES_JSON" in e for e in errs)

    # Strict production must reject default SECRET_KEY and short ADMIN_PASSWORD
    prod_bad = Settings(
        _env_file=None,
        APP_ENV="production",
        SECRET_KEY=DEFAULT_INSECURE_SECRET,
        ADMIN_PASSWORD="short",
    )
    prod_errs = prod_bad.validate_startup(strict=True)
    assert any("SECRET_KEY" in e for e in prod_errs)
    assert any("ADMIN_PASSWORD" in e for e in prod_errs)


def test_docker_secret_files_and_split_db_urls(tmp_path, monkeypatch):
    pw_file = tmp_path / "db_pw.txt"
    pw_file.write_text("s3cr3t@pw!\n", encoding="utf-8")
    adm_file = tmp_path / "adm_pw.txt"
    adm_file.write_text("SuperAdminSecret99!\n", encoding="utf-8")

    monkeypatch.setenv("DB_PASSWORD_FILE", str(pw_file))
    monkeypatch.setenv("ADMIN_PASSWORD_FILE", str(adm_file))

    pg = Settings(_env_file=None, DATABASE_URL=None, DB_TYPE="postgresql", DB_HOST="pg.internal", DB_PORT=5432, DB_NAME="monits", DB_USER="pguser")
    assert pg.DATABASE_URL == "postgresql+asyncpg://pguser:s3cr3t%40pw%21@pg.internal:5432/monits"
    assert pg.ADMIN_PASSWORD == "SuperAdminSecret99!"

    maria = Settings(_env_file=None, DATABASE_URL=None, DB_TYPE="mariadb", DB_HOST="maria.internal", DB_NAME="monits", DB_USER="muser")
    assert maria.DATABASE_URL == "mysql+asyncmy://muser:s3cr3t%40pw%21@maria.internal:3306/monits"


def test_declarative_datasources_and_cameras_parsing(tmp_path, monkeypatch):
    env_file = tmp_path / ".env"
    env_file.write_text(
        "DATASOURCE_1_NAME=Indexed MySQL\n"
        "DATASOURCE_1_TYPE=mysql\n"
        "DATASOURCE_1_HOST=10.10.0.2\n"
        "DATASOURCE_1_PORT=3306\n"
        "DATASOURCE_1_DATABASE=sensors\n"
        "DATASOURCE_1_USERNAME=reader\n"
        "DATASOURCE_1_PASSWORD=topsecret\n"
        "CAMERA_1_NAME=Env Lobby Cam\n"
        "CAMERA_1_STREAM_URL=http://frigate:1984/api/streams?src=lobby\n"
        "CAMERA_1_FLOOR=ground\n"
        "CAMERA_1_X=3.5\n"
        "CAMERA_1_Z=2.1\n",
        encoding="utf-8",
    )
    s = Settings(
        _env_file=None,
        DATASOURCES_JSON='[{"name":"JSON PG","source_type":"postgresql","config":{"host":"10.10.0.3","port":5432}}]',
    )
    ds = s.get_env_datasources(env_path=env_file)
    assert [d["name"] for d in ds] == ["JSON PG", "Indexed MySQL"]
    assert ds[1]["config"]["port"] == 3306

    cams = s.get_env_cameras(env_path=env_file)
    assert len(cams) == 1
    assert cams[0]["name"] == "Env Lobby Cam"
    assert cams[0]["pos_x"] == 3.5


@pytest.mark.asyncio
async def test_env_precedence_lock_and_idempotent_seeding(client, db_session, monkeypatch, tmp_path):
    admin_role = (await db_session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
    viewer_role = (await db_session.execute(select(Role).where(Role.name == "Viewer"))).scalar_one()

    admin = User(username="cfg_admin", email="cfg_admin@test.com", password_hash=hash_password("AdminPass123!"), is_active=True)
    admin.roles.append(admin_role)
    viewer = User(username="cfg_viewer", email="cfg_viewer@test.com", password_hash=hash_password("ViewerPass123!"), is_active=True)
    viewer.roles.append(viewer_role)
    db_session.add_all([
        admin,
        viewer,
        SystemConfig(key="is_initialized", value="true"),
        SystemConfig(key="mqtt_host", value="db-old-broker.local"),
        SystemConfig(key="default_theme", value="light"),
    ])
    await db_session.commit()

    # Override mqtt_host & mqtt_password via ENV — must win over DB value and lock in UI
    monkeypatch.setenv("MQTT_HOST", "env-broker.internal")
    monkeypatch.setenv("MQTT_PASSWORD", "never-leak-this-secret")
    monkeypatch.setattr("backend.app.api.v1.settings.settings.MQTT_HOST", "env-broker.internal")
    monkeypatch.setattr("backend.app.api.v1.settings.settings.MQTT_PASSWORD", "never-leak-this-secret")

    locked = get_env_controlled_map()
    assert locked.get("mqtt_host") == "MQTT_HOST"
    assert locked.get("mqtt_password") == "MQTT_PASSWORD"

    # Login as Admin
    login_a = await client.post("/api/v1/auth/login", json={"username": "cfg_admin", "password": "AdminPass123!"})
    adm_headers = {"X-CSRF-Token": login_a.json()["csrf_token"]}

    # GET /api/v1/settings must return .env value, mask secret, and expose env_locked
    res = await client.get("/api/v1/settings", headers=adm_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["mqtt_host"] == "env-broker.internal"
    assert body["mqtt_password"] == "••••••••"
    assert body["mqtt_password_set"] is True
    assert "never-leak-this-secret" not in res.text
    assert body["env_locked"]["mqtt_host"] == "MQTT_HOST"

    # PUT /api/v1/settings must skip env-locked mqtt_host while allowing non-locked site_latitude
    put_res = await client.put(
        "/api/v1/settings",
        headers=adm_headers,
        json={"settings": {"mqtt_host": "hacked.local", "site_latitude": "-6.200000"}},
    )
    assert put_res.status_code == 200
    assert "mqtt_host" in put_res.json()["skipped_env_locked"]
    assert "site_latitude" in put_res.json()["updated_keys"]

    # Idempotent declarative seeding (running twice creates exactly 1 row each)
    monkeypatch.setattr(
        "backend.app.main.settings.DATASOURCES_JSON",
        '[{"name":"Idem DS","source_type":"mysql","config":{"host":"10.0.0.9","password":"pw1"}}]',
    )
    monkeypatch.setattr(
        "backend.app.main.settings.CAMERAS_JSON",
        '[{"name":"Idem Cam","stream_url":"http://frigate:1984/api/streams?src=c1"}]',
    )
    await _seed_declarative_env_resources(db_session, admin)
    await db_session.commit()
    await _seed_declarative_env_resources(db_session, admin)
    await db_session.commit()

    ds_rows = (await db_session.execute(select(DataSource).where(DataSource.name == "Idem DS"))).scalars().all()
    cam_rows = (await db_session.execute(select(SecurityDevice).where(SecurityDevice.name == "Idem Cam"))).scalars().all()
    assert len(ds_rows) == 1
    assert len(cam_rows) == 1
    assert ds_rows[0].config["password"] != "pw1"  # encrypted at rest with Fernet!

    # RBAC on /api/v1/settings/reload (test Admin while logged in as Admin, then Viewer)
    monkeypatch.setattr("backend.app.core.config.ENV_FILE", tmp_path / "empty.env")
    assert (await client.post("/api/v1/settings/reload", headers=adm_headers)).status_code == 200

    login_v = await client.post("/api/v1/auth/login", json={"username": "cfg_viewer", "password": "ViewerPass123!"})
    vw_headers = {"X-CSRF-Token": login_v.json()["csrf_token"]}
    assert (await client.post("/api/v1/settings/reload", headers=vw_headers)).status_code == 403
