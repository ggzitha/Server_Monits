import asyncio
import logging
from typing import Any, Dict, Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.deps import get_db, require_permission
from backend.app.core.audit import record_audit_log
from backend.app.core.config import (
    get_env_controlled_map,
    reload_settings,
    settings,
)
from backend.app.core.security import encrypt_secret, decrypt_secret
from backend.app.db.models.system_config import SystemConfig
from backend.app.services.mqtt_service import mqtt_service

logger = logging.getLogger("server_monits.settings")

router = APIRouter(prefix="/settings", tags=["settings"])

SECRET_SETTINGS_KEYS = {"mqtt_password", "go2rtc_password", "go2rtc_token"}


class UpdateSettingsRequest(BaseModel):
    settings: Dict[str, str]


class TestGatewayRequest(BaseModel):
    url: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    token: Optional[str] = None


class TestMqttRequest(BaseModel):
    host: str
    port: int = 1883
    username: Optional[str] = None
    password: Optional[str] = None
    tls: bool = False
    topic: str = "sensors/#"
    timeout: float = Field(default=5.0, ge=1.0, le=30.0)


def _env_value_for_ui_key(ui_key: str) -> Optional[str]:
    """Return effective non-secret .env string value for a Settings UI key (secrets return masked sentinel)."""
    mapping = {
        "default_theme": settings.DEFAULT_THEME,
        "default_language": settings.DEFAULT_LANGUAGE,
        "telemetry_retention_days": str(settings.TELEMETRY_RETENTION_DAYS),
        "audio_chime_enabled": "true" if settings.SOUND_ALERT_CHIME_ENABLED else "false",
        "site_latitude": f"{settings.SITE_LATITUDE:.6f}",
        "site_longitude": f"{settings.SITE_LONGITUDE:.6f}",
        "ui_default_quality": settings.UI_DEFAULT_QUALITY,
        "go2rtc_url": settings.GO2RTC_API_URL,
        "go2rtc_username": settings.FRIGATE_USERNAME,
        "go2rtc_password": "••••••••" if settings.FRIGATE_PASSWORD else "",
        "go2rtc_token": "••••••••" if settings.FRIGATE_TOKEN else "",
        "go2rtc_verify_tls": "true" if settings.FRIGATE_VERIFY_TLS else "false",
        "mqtt_host": settings.MQTT_HOST or "",
        "mqtt_port": str(settings.MQTT_PORT),
        "mqtt_username": settings.MQTT_USERNAME or "",
        "mqtt_password": "••••••••" if settings.MQTT_PASSWORD else "",
        "mqtt_tls": "true" if settings.MQTT_TLS else "false",
        "mqtt_client_id": settings.MQTT_CLIENT_ID,
        "mqtt_topics": settings.MQTT_TOPICS,
    }
    return mapping.get(ui_key)


@router.get("", dependencies=[Depends(require_permission("settings:read"))])
async def get_system_settings(db: AsyncSession = Depends(get_db)):
    """
    Fetch effective system settings applying `.env > DB > default` precedence.
    Sensitive values are strictly masked; `env_locked` lists keys controlled by `.env`.
    """
    stmt = select(SystemConfig)
    res = await db.execute(stmt)
    rows = res.scalars().all()
    result: Dict[str, Any] = {}
    for row in rows:
        if row.key in SECRET_SETTINGS_KEYS:
            result[f"{row.key}_set"] = bool(row.value)
            result[row.key] = "••••••••" if row.value else ""
        else:
            result[row.key] = row.value

    # Built-in defaults if not in DB
    defaults = {
        "go2rtc_url": settings.GO2RTC_API_URL or "http://frigate:1984",
        "go2rtc_username": settings.FRIGATE_USERNAME or "",
        "go2rtc_verify_tls": "true" if settings.FRIGATE_VERIFY_TLS else "false",
        "mqtt_host": settings.MQTT_HOST or "",
        "mqtt_port": str(settings.MQTT_PORT or 1883),
        "mqtt_username": settings.MQTT_USERNAME or "",
        "mqtt_tls": "true" if settings.MQTT_TLS else "false",
        "mqtt_client_id": settings.MQTT_CLIENT_ID or "server_monits_client",
        "mqtt_topics": settings.MQTT_TOPICS or "sensors/#",
        "telemetry_retention_days": str(settings.TELEMETRY_RETENTION_DAYS),
        "default_theme": settings.DEFAULT_THEME,
        "default_language": settings.DEFAULT_LANGUAGE,
        "ui_default_quality": settings.UI_DEFAULT_QUALITY,
        "audio_chime_enabled": "true" if settings.SOUND_ALERT_CHIME_ENABLED else "false",
        "site_latitude": f"{settings.SITE_LATITUDE:.6f}",
        "site_longitude": f"{settings.SITE_LONGITUDE:.6f}",
    }
    for k, v in defaults.items():
        if k not in result or result[k] == "":
            result[k] = v

    # Apply strict `.env > DB > default` precedence for any explicitly-set ENV var
    env_locked = get_env_controlled_map()
    for ui_key, env_var in env_locked.items():
        env_val = _env_value_for_ui_key(ui_key)
        if ui_key in SECRET_SETTINGS_KEYS:
            has_secret = bool(env_val)
            result[f"{ui_key}_set"] = has_secret
            result[ui_key] = "••••••••" if has_secret else ""
        elif env_val is not None:
            result[ui_key] = env_val

    result["env_locked"] = env_locked
    return result


@router.put("", dependencies=[Depends(require_permission("settings:write"))])
async def update_system_settings(
    req: UpdateSettingsRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Update DB-backed system settings. Keys controlled by `.env` are skipped (locked)."""
    env_locked = get_env_controlled_map()
    mqtt_config_changed = False
    updated_keys = []
    skipped_env_keys = []

    for key, val in req.settings.items():
        if key in env_locked:
            skipped_env_keys.append(key)
            continue

        if key.startswith("mqtt_"):
            mqtt_config_changed = True

        # Handle sensitive encryption
        if key in SECRET_SETTINGS_KEYS:
            if val and val != "••••••••":
                encrypted_val = encrypt_secret(val)
                cfg = (await db.execute(select(SystemConfig).where(SystemConfig.key == key))).scalar_one_or_none()
                if cfg:
                    cfg.value = encrypted_val
                else:
                    db.add(SystemConfig(key=key, value=encrypted_val))
                updated_keys.append(key)
            elif val == "":
                cfg = (await db.execute(select(SystemConfig).where(SystemConfig.key == key))).scalar_one_or_none()
                if cfg:
                    cfg.value = ""
                    updated_keys.append(key)
            continue

        cfg = (await db.execute(select(SystemConfig).where(SystemConfig.key == key))).scalar_one_or_none()
        if cfg:
            cfg.value = str(val)
        else:
            db.add(SystemConfig(key=key, value=str(val)))
        updated_keys.append(key)

    await db.commit()
    await record_audit_log(
        db,
        "SETTINGS_UPDATE",
        resource_type="settings",
        details={"updated_keys": updated_keys, "skipped_env_locked": skipped_env_keys},
        request=request,
    )

    # If MQTT settings were updated, reconfigure the running MQTT service
    if mqtt_config_changed:
        try:
            stmt = select(SystemConfig).where(SystemConfig.key.like("mqtt_%"))
            res = await db.execute(stmt)
            cfgs = {r.key: r.value for r in res.scalars().all()}

            m_host = settings.MQTT_HOST if "mqtt_host" in env_locked else cfgs.get("mqtt_host", settings.MQTT_HOST)
            m_port = settings.MQTT_PORT if "mqtt_port" in env_locked else int(cfgs.get("mqtt_port", settings.MQTT_PORT or 1883))
            m_user = settings.MQTT_USERNAME if "mqtt_username" in env_locked else cfgs.get("mqtt_username", settings.MQTT_USERNAME)
            m_pass_enc = (
                encrypt_secret(settings.MQTT_PASSWORD)
                if ("mqtt_password" in env_locked and settings.MQTT_PASSWORD)
                else cfgs.get("mqtt_password")
            )
            m_tls = (
                settings.MQTT_TLS
                if "mqtt_tls" in env_locked
                else cfgs.get("mqtt_tls", "false").lower() in ("true", "1", "yes")
            )
            m_client_id = settings.MQTT_CLIENT_ID if "mqtt_client_id" in env_locked else cfgs.get("mqtt_client_id", settings.MQTT_CLIENT_ID)

            if m_host:
                mqtt_service.set_config(
                    host=m_host,
                    port=m_port,
                    username=m_user,
                    password_encrypted=m_pass_enc,
                    tls_enabled=m_tls,
                    client_id=m_client_id,
                )
                asyncio.create_task(mqtt_service.start())
        except Exception as e:
            logger.error(f"Failed to apply new MQTT settings to running service: {e}")

    return {
        "success": True,
        "message": "Settings updated",
        "updated_keys": updated_keys,
        "skipped_env_locked": skipped_env_keys,
    }


@router.post("/reload", dependencies=[Depends(require_permission("settings:write"))])
async def reload_env_configuration(request: Request, db: AsyncSession = Depends(get_db)):
    """Re-read .env-driven configuration values without restarting the process."""
    reload_settings()
    errors = settings.validate_startup(strict=False)
    await record_audit_log(
        db,
        "SETTINGS_RELOAD_ENV",
        resource_type="settings",
        details={"validation_warnings": errors},
        request=request,
    )
    return {
        "success": len(errors) == 0,
        "message": "Configuration reloaded from .env" if not errors else "Reloaded with validation warnings",
        "warnings": errors,
        "env_locked": get_env_controlled_map(),
    }


@router.post("/test-gateway", dependencies=[Depends(require_permission("settings:read"))])
async def test_gateway(req: TestGatewayRequest, db: AsyncSession = Depends(get_db)):
    """Test connection to Frigate / go2rtc REST API endpoint using effective (.env > DB) credentials."""
    env_locked = get_env_controlled_map()
    cfg_rows = (await db.execute(
        select(SystemConfig).where(SystemConfig.key.in_(("go2rtc_url", "go2rtc_username", "go2rtc_password", "go2rtc_token")))
    )).scalars().all()
    cfg_map = {r.key: r.value for r in cfg_rows}

    eff_url = settings.GO2RTC_API_URL if "go2rtc_url" in env_locked else (req.url or cfg_map.get("go2rtc_url") or settings.GO2RTC_API_URL or "http://frigate:1984")
    target_url = (eff_url or "").strip().rstrip("/")
    if not target_url:
        return {"success": False, "message": "No Stream Gateway URL provided"}

    if "go2rtc_username" in env_locked:
        username = (settings.FRIGATE_USERNAME or "").strip()
    else:
        username = (req.username if req.username is not None else cfg_map.get("go2rtc_username") or settings.FRIGATE_USERNAME or "").strip()

    if "go2rtc_password" in env_locked:
        password = settings.FRIGATE_PASSWORD or ""
    else:
        password = req.password
        if not password or password == "••••••••":
            raw_pw = cfg_map.get("go2rtc_password") or ""
            try:
                password = decrypt_secret(raw_pw) if raw_pw else (settings.FRIGATE_PASSWORD or "")
            except Exception:
                password = settings.FRIGATE_PASSWORD or ""

    if "go2rtc_token" in env_locked:
        token = settings.FRIGATE_TOKEN or ""
    else:
        token = req.token
        if not token or token == "••••••••":
            raw_tok = cfg_map.get("go2rtc_token") or ""
            try:
                token = decrypt_secret(raw_tok) if raw_tok else (settings.FRIGATE_TOKEN or "")
            except Exception:
                token = settings.FRIGATE_TOKEN or ""

    auth = httpx.BasicAuth(username, password) if (username or password) else None
    headers = {"Authorization": f"Bearer {token.strip()}"} if token and token.strip() else {}

    from urllib.parse import urlparse
    parsed_u = urlparse(target_url)
    origin = f"{parsed_u.scheme}://{parsed_u.netloc}" if parsed_u.scheme and parsed_u.netloc else target_url

    low = target_url.lower()
    if low.endswith("/api/streams") or low.endswith("/api/go2rtc/streams"):
        candidates = [target_url]
    elif "/api/go2rtc/streams/" in low:
        candidates = [target_url, target_url.rsplit("/", 1)[0]]
    else:
        candidates = [f"{target_url}/api/go2rtc/streams", f"{target_url}/api/streams"]

    last_status = None
    last_body = ""
    last_url = candidates[0]
    frigate_logged_in = False
    try:
        async with httpx.AsyncClient(
            timeout=6.0,
            verify=settings.FRIGATE_VERIFY_TLS,
            follow_redirects=True,
            headers=headers,
        ) as client:
            if username and password:
                try:
                    login_resp = await client.post(
                        f"{origin}/api/login",
                        json={"user": username, "password": password},
                    )
                    if login_resp.status_code == 200:
                        frigate_logged_in = True
                except Exception:
                    pass

            req_auth = None if frigate_logged_in else auth
            for api_url in candidates:
                last_url = api_url
                resp = await client.get(api_url, auth=req_auth)
                last_status = resp.status_code
                last_body = resp.text[:200]
                if resp.status_code == 200:
                    try:
                        data = resp.json()
                    except Exception:
                        continue
                    streams = list(data.keys()) if isinstance(data, dict) else []
                    mode_lbl = "Frigate JWT" if frigate_logged_in else ("Basic Auth" if req_auth else "Open")
                    return {
                        "success": True,
                        "message": f"Successfully connected to go2rtc API ({api_url}) via {mode_lbl}. {len(streams)} active stream(s) found.",
                        "streams": streams,
                    }
                if resp.status_code == 401:
                    return {
                        "success": False,
                        "message": "Gateway responded with HTTP status 401 (Authorization Required). Check your Frigate username & password.",
                    }
        return {
            "success": False,
            "message": f"Gateway responded with HTTP status {last_status}: {last_body}",
        }
    except Exception as e:
        return {
            "success": False,
            "message": f"Could not connect to go2rtc at {last_url}: {str(e)}",
        }


@router.post("/test-mqtt", dependencies=[Depends(require_permission("settings:read"))])
async def test_mqtt(req: TestMqttRequest, db: AsyncSession = Depends(get_db)):
    """Test connection to an external Mosquitto broker using effective (.env > DB) credentials."""
    env_locked = get_env_controlled_map()
    password = settings.MQTT_PASSWORD if "mqtt_password" in env_locked else req.password
    if not password or password == "••••••••":
        stmt = select(SystemConfig).where(SystemConfig.key == "mqtt_password")
        res = await db.execute(stmt)
        cfg = res.scalar_one_or_none()
        if cfg and cfg.value:
            try:
                password = decrypt_secret(cfg.value)
            except Exception:
                password = settings.MQTT_PASSWORD or ""
        else:
            password = settings.MQTT_PASSWORD or ""

    result = await mqtt_service.test_connection(
        host=settings.MQTT_HOST if ("mqtt_host" in env_locked and settings.MQTT_HOST) else req.host,
        port=settings.MQTT_PORT if "mqtt_port" in env_locked else req.port,
        username=(settings.MQTT_USERNAME or "") if "mqtt_username" in env_locked else (req.username or ""),
        password=password or "",
        tls=settings.MQTT_TLS if "mqtt_tls" in env_locked else req.tls,
        topic=req.topic,
        timeout=req.timeout,
    )
    return result


@router.get("/mqtt-status", dependencies=[Depends(require_permission("settings:read"))])
async def get_mqtt_status():
    """Get live MQTT connection status and statistics."""
    return {
        "status": mqtt_service.connection_status,
        "is_connected": mqtt_service.is_connected,
        "last_error": mqtt_service.last_error,
        "last_seen_message_at": mqtt_service.last_seen_message_at,
    }
