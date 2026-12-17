import logging
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, Request, Response, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy import select, text

from backend.app.api.deps import (
    get_current_user_optional,
    is_system_initialized,
    verify_metrics_access,
)
from backend.app.api.v1.api_router import api_router
from backend.app.core.config import settings
from backend.app.core.csrf import validate_csrf_token, generate_csrf_token
from backend.app.core.i18n import create_i18n_helper, load_translations
from backend.app.core.rbac import SYSTEM_ROLES
from backend.app.core.security import encrypt_secret, hash_password, hash_token
from backend.app.db.base import Base
from backend.app.db.models.auth_tokens import ApiToken
from backend.app.db.models.data_source import DataSource
from backend.app.db.models.security import SecurityDevice
from backend.app.db.models.system_config import SystemConfig
from backend.app.db.models.user import Role, User
from backend.app.db.session import get_engine, test_database_connection

logger = logging.getLogger("server_monits")
_log_lvl = getattr(logging, (settings.LOG_LEVEL or "INFO").upper(), logging.INFO)
logging.basicConfig(level=logging.DEBUG if settings.DEBUG else _log_lvl)

APP_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = APP_DIR / "templates"
STATIC_DIR = APP_DIR / "static"

templates = Jinja2Templates(directory=str(TEMPLATES_DIR))


async def _seed_declarative_env_resources(session, admin_user: Optional[User] = None):
    """Idempotently seed .env-defined data sources, cameras, and survey agent token."""
    # 1. Data Sources (DATASOURCES_JSON / DATASOURCE_N_*)
    env_sources = settings.get_env_datasources()
    for ds_spec in env_sources:
        name = str(ds_spec["name"]).strip()
        stype = str(ds_spec["source_type"]).strip()
        raw_cfg = dict(ds_spec.get("config") or {})
        # Encrypt sensitive fields at rest with Fernet
        enc_cfg = {}
        for ck, cv in raw_cfg.items():
            if any(s in ck.lower() for s in ("password", "token", "secret", "api_key")) and cv:
                enc_cfg[ck] = encrypt_secret(str(cv))
            else:
                enc_cfg[ck] = cv

        existing = (await session.execute(select(DataSource).where(DataSource.name == name))).scalar_one_or_none()
        if existing is None:
            session.add(DataSource(
                name=name,
                source_type=stype,
                config=enc_cfg,
                is_active=bool(ds_spec.get("is_active", True)),
            ))
        elif settings.DATASOURCES_FORCE_SYNC:
            existing.source_type = stype
            existing.config = enc_cfg
            existing.is_active = bool(ds_spec.get("is_active", True))

    # 2. CCTV Cameras (CAMERAS_JSON / CAMERA_N_*)
    import re as _re
    env_cams = settings.get_env_cameras()
    for cam in env_cams:
        name = str(cam["name"]).strip()
        slug = _re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_") or "camera"
        entity_id = f"camera.{slug}"
        existing = (await session.execute(
            select(SecurityDevice).where((SecurityDevice.name == name) | (SecurityDevice.entity_id == entity_id))
        )).scalar_one_or_none()
        if existing is None:
            session.add(SecurityDevice(
                entity_id=entity_id,
                name=name,
                device_kind="cctv",
                floor_id=cam.get("floor_id", "ground"),
                pos_x=float(cam.get("pos_x", 2.0)),
                pos_z=float(cam.get("pos_z", 2.0)),
                pos_y=float(cam.get("pos_y", 2.8)),
                rotation=float(cam.get("rotation", 0.0)),
                fov_deg=float(cam.get("fov_deg", 85.0)),
                reach_m=float(cam.get("reach_m", 7.5)),
                stream_url=cam.get("stream_url", ""),
                snapshot_url=cam.get("snapshot_url", ""),
                cone_enabled=True,
                state="recording",
            ))
        elif settings.CAMERAS_FORCE_SYNC:
            existing.stream_url = cam.get("stream_url", existing.stream_url)
            existing.snapshot_url = cam.get("snapshot_url", existing.snapshot_url)
            existing.floor_id = cam.get("floor_id", existing.floor_id)
            existing.pos_x = float(cam.get("pos_x", existing.pos_x))
            existing.pos_z = float(cam.get("pos_z", existing.pos_z))

    # 3. Survey Agent Bootstrap Token (SURVEY_AGENT_TOKEN)
    if settings.SURVEY_AGENT_TOKEN and admin_user is not None:
        thash = hash_token(settings.SURVEY_AGENT_TOKEN)
        existing_tok = (await session.execute(select(ApiToken).where(ApiToken.token_hash == thash))).scalar_one_or_none()
        if existing_tok is None:
            session.add(ApiToken(
                user_id=admin_user.id,
                name="ENV Survey Agent Token",
                token_hash=thash,
                scopes=["sensors:read", "sensors:write"],
            ))


async def auto_initialize_from_env():
    """Perform zero-touch idempotent setup & env seeding when DATABASE_URL and ADMIN_PASSWORD are configured."""
    if not settings.DATABASE_URL:
        return

    engine = get_engine()
    if engine is None:
        return

    try:
        from backend.app.db.session import _session_factory
        if _session_factory is None:
            return

        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with _session_factory() as session:
            initialized = await is_system_initialized(session)

            # Even if already initialized, idempotently sync declarative env resources (never duplicates)
            if initialized:
                admin_user = (await session.execute(select(User).where(User.username == settings.ADMIN_USERNAME))).scalar_one_or_none()
                await _seed_declarative_env_resources(session, admin_user)
                await session.commit()
                return

            if not settings.ADMIN_PASSWORD:
                return

            logger.info("Zero-touch auto-initializing platform from .env variables...")
            # Seed system roles
            for role_name, role_info in SYSTEM_ROLES.items():
                res = await session.execute(select(Role).where(Role.name == role_name))
                if not res.scalar_one_or_none():
                    session.add(Role(
                        name=role_name,
                        description=role_info["description"],
                        permissions=role_info["permissions"],
                        is_system=role_info["is_system"],
                    ))
            await session.flush()

            # Seed initial Admin
            admin_role = (await session.execute(select(Role).where(Role.name == "Admin"))).scalar_one()
            admin_user = (await session.execute(select(User).where(User.username == settings.ADMIN_USERNAME))).scalar_one_or_none()
            if not admin_user:
                admin_user = User(
                    username=settings.ADMIN_USERNAME,
                    email=settings.ADMIN_EMAIL,
                    password_hash=hash_password(settings.ADMIN_PASSWORD),
                    preferred_lang=settings.DEFAULT_LANGUAGE,
                    preferred_theme=settings.DEFAULT_THEME,
                    is_active=True,
                )
                admin_user.roles.append(admin_role)
                session.add(admin_user)
                await session.flush()

            # Seed System Config defaults from .env
            cfgs = {
                "is_initialized": "true",
                "default_language": settings.DEFAULT_LANGUAGE,
                "default_theme": settings.DEFAULT_THEME,
                "telemetry_retention_days": str(settings.TELEMETRY_RETENTION_DAYS),
                "audio_chime_enabled": "true" if settings.SOUND_ALERT_CHIME_ENABLED else "false",
                "site_latitude": f"{settings.SITE_LATITUDE:.6f}",
                "site_longitude": f"{settings.SITE_LONGITUDE:.6f}",
                "go2rtc_url": settings.GO2RTC_API_URL,
            }
            if settings.FRIGATE_USERNAME:
                cfgs["go2rtc_username"] = settings.FRIGATE_USERNAME
            if settings.FRIGATE_PASSWORD:
                cfgs["go2rtc_password"] = encrypt_secret(settings.FRIGATE_PASSWORD)
            if settings.FRIGATE_TOKEN:
                cfgs["go2rtc_token"] = encrypt_secret(settings.FRIGATE_TOKEN)
            if settings.MQTT_HOST:
                cfgs["mqtt_host"] = settings.MQTT_HOST
                cfgs["mqtt_port"] = str(settings.MQTT_PORT)
                cfgs["mqtt_tls"] = "true" if settings.MQTT_TLS else "false"
                cfgs["mqtt_client_id"] = settings.MQTT_CLIENT_ID
                if settings.MQTT_USERNAME:
                    cfgs["mqtt_username"] = settings.MQTT_USERNAME
                if settings.MQTT_PASSWORD:
                    cfgs["mqtt_password"] = encrypt_secret(settings.MQTT_PASSWORD)

            for k, v in cfgs.items():
                existing = (await session.execute(select(SystemConfig).where(SystemConfig.key == k))).scalar_one_or_none()
                if existing:
                    existing.value = v
                else:
                    session.add(SystemConfig(key=k, value=v))

            await _seed_declarative_env_resources(session, admin_user)
            await session.commit()
            logger.info("Zero-touch auto-initialization completed successfully.")
    except Exception as e:
        logger.warning(f"Auto-initialization check skipped or failed: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup & shutdown events."""
    validation_errors = settings.validate_startup()
    if validation_errors:
        msg = "Configuration validation errors:\n  - " + "\n  - ".join(validation_errors)
        if settings.STRICT_STARTUP_VALIDATION:
            logger.error(msg)
            raise RuntimeError(msg)
        logger.warning(msg)

    load_translations()
    engine = get_engine()
    if engine is not None:
        try:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
                # Ensure Phase 5 rack image columns exist on pre-existing dev databases
                for tbl, col_ddl in [
                    ("rack_devices", "is_full_depth BOOLEAN NOT NULL DEFAULT 1"),
                    ("rack_devices", "slug VARCHAR(140) NOT NULL DEFAULT ''"),
                    ("rack_devices", "front_image VARCHAR(300) NOT NULL DEFAULT ''"),
                    ("rack_devices", "rear_image VARCHAR(300) NOT NULL DEFAULT ''"),
                    ("rack_device_templates", "slug VARCHAR(140) NOT NULL DEFAULT ''"),
                    ("rack_device_templates", "front_image VARCHAR(300) NOT NULL DEFAULT ''"),
                    ("rack_device_templates", "rear_image VARCHAR(300) NOT NULL DEFAULT ''"),
                ]:
                    try:
                        await conn.execute(text(f"ALTER TABLE {tbl} ADD COLUMN {col_ddl}"))
                    except Exception:
                        pass
                # Ensure system_config.value is LONGTEXT on MySQL/MariaDB (default TEXT is 64 KB)
                if conn.dialect.name in ("mysql", "mariadb"):
                    try:
                        await conn.execute(text("ALTER TABLE system_config MODIFY COLUMN value LONGTEXT NOT NULL"))
                    except Exception as e:
                        logger.warning(f"system_config LONGTEXT upgrade skipped: {e}")
        except Exception as e:
            logger.warning(f"Schema create_all skipped: {e}")
    await auto_initialize_from_env()
    yield
    # Shutdown
    engine = get_engine()
    if engine:
        try:
            await engine.dispose()
        except Exception:
            pass


app = FastAPI(
    title=settings.APP_NAME,
    description="Data Center 3D Floor Plan & Monitoring Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS (configured via CORS_ALLOW_ORIGINS in .env)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def csrf_middleware(request: Request, call_next):
    """Enforce CSRF double-submit token verification on mutating requests."""
    try:
        validate_csrf_token(request)
    except HTTPException as e:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=e.status_code, content={"detail": e.detail})
        
    response = await call_next(request)
    if request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-cache, must-revalidate"
    # Production security hardening headers
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response


# Mount Static Files
STATIC_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Mount API Router
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


# --- Health & Metrics Endpoints ---

@app.get("/healthz", tags=["monitoring"])
async def healthz():
    """Liveness probe: verifies database connectivity and core system state."""
    db_status = "not_configured"
    engine = get_engine()
    if engine is not None:
        try:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            db_status = "connected"
        except Exception as e:
            db_status = f"unhealthy: {e}"

    return {
        "status": "healthy" if db_status in ("connected", "not_configured") else "degraded",
        "database": db_status,
        "app_env": settings.APP_ENV,
        "timestamp": int(time.time()),
    }


@app.get("/ready", tags=["monitoring"])
async def readiness_probe():
    """Readiness probe: returns 200 when ready to serve traffic, 503 if database is unreachable."""
    from fastapi.responses import JSONResponse
    engine = get_engine()
    if engine is None:
        return {"ready": True, "database": "not_configured", "timestamp": int(time.time())}
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"ready": True, "database": "connected", "timestamp": int(time.time())}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={"ready": False, "database": f"unhealthy: {e}", "timestamp": int(time.time())},
        )


@app.get("/metrics", dependencies=[Depends(verify_metrics_access)], tags=["monitoring"])
async def metrics(request: Request):
    """Prometheus metrics endpoint. Strictly protected (Admin role only). Never trusts source IP or X-Forwarded-For."""
    lines = [
        "# HELP server_monits_up Server operational status",
        "# TYPE server_monits_up gauge",
        "server_monits_up 1",
        "# HELP server_monits_retention_days Configured telemetry retention days",
        "# TYPE server_monits_retention_days gauge",
        f"server_monits_retention_days {settings.TELEMETRY_RETENTION_DAYS}",
    ]
    return PlainTextResponse("\n".join(lines) + "\n", media_type="text/plain; version=0.0.4")


# --- WebSocket Live Streaming & Telemetry Hub ---
from backend.app.services.notifier import notifier as live_ws_manager


@app.websocket("/ws/live")
async def websocket_live_endpoint(websocket: WebSocket):
    """Realtime WebSocket telemetry, notifications, and virtual state updates."""
    await live_ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
            await websocket.send_json({"type": "pong", "timestamp": int(time.time())})
    except WebSocketDisconnect:
        live_ws_manager.disconnect(websocket)
    except Exception:
        live_ws_manager.disconnect(websocket)


# --- UI Pages & Template Context Helpers ---

def get_template_context(request: Request, current_user: Optional[User] = None) -> dict:
    """Prepare context variables for Jinja2 templates (i18n, theme, user, csrf)."""
    user_lang = request.cookies.get("monit_lang")
    user_theme = request.cookies.get("monit_theme")

    if current_user:
        user_lang = user_lang or current_user.preferred_lang
        user_theme = user_theme or current_user.preferred_theme

    user_lang = user_lang if user_lang in ("en", "id") else settings.DEFAULT_LANGUAGE
    user_theme = user_theme if user_theme in ("neon", "light") else settings.DEFAULT_THEME

    csrf_token = request.cookies.get(settings.CSRF_COOKIE_NAME, "")
    if not csrf_token:
        csrf_token = generate_csrf_token()

    return {
        "request": request,
        "app_name": settings.APP_NAME,
        "current_user": current_user,
        "current_lang": user_lang,
        "current_theme": user_theme,
        "csrf_token": csrf_token,
        "debug": settings.DEBUG,
        "_": create_i18n_helper(user_lang),
    }


async def _render_unified_shell(
    request: Request,
    current_user: Optional[User],
    initial_route: str,
):
    """Render the ONE unified Server_Monits SPA shell for every authenticated workspace route."""
    from backend.app.db.session import _session_factory
    if _session_factory is not None:
        async with _session_factory() as session:
            if not await is_system_initialized(session):
                return RedirectResponse(url="/setup", status_code=302)

    if not current_user:
        return RedirectResponse(url="/login", status_code=302)

    ctx = get_template_context(request, current_user)
    ctx["initial_route"] = initial_route
    return templates.TemplateResponse(request=request, name="app.html", context=ctx)


@app.get("/", response_class=HTMLResponse)
@app.get("/editor", response_class=HTMLResponse)
@app.get("/sensors", response_class=HTMLResponse)
@app.get("/cables", response_class=HTMLResponse)
@app.get("/wifi", response_class=HTMLResponse)
@app.get("/racks", response_class=HTMLResponse)
@app.get("/security", response_class=HTMLResponse)
@app.get("/alerts", response_class=HTMLResponse)
@app.get("/admin/users", response_class=HTMLResponse)
@app.get("/admin/settings", response_class=HTMLResponse)
@app.get("/admin/audit", response_class=HTMLResponse)
async def page_unified_shell(
    request: Request,
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """Unified single-shell entry point for all views, modules, and administration routes."""
    return await _render_unified_shell(request, current_user, request.url.path)


@app.get("/setup", response_class=HTMLResponse)
async def page_setup(request: Request):
    """First-run setup wizard. Redirects away if already initialized."""
    from backend.app.db.session import _session_factory
    if _session_factory is not None:
        try:
            async with _session_factory() as session:
                if await is_system_initialized(session):
                    return RedirectResponse(url="/login", status_code=302)
        except Exception:
            pass

    ctx = get_template_context(request, None)
    ctx["show_nav"] = False
    return templates.TemplateResponse(request=request, name="setup.html", context=ctx)


@app.get("/login", response_class=HTMLResponse)
async def page_login(
    request: Request,
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """User authentication page."""
    if current_user:
        return RedirectResponse(url="/", status_code=302)

    ctx = get_template_context(request, None)
    ctx["show_nav"] = False
    return templates.TemplateResponse(request=request, name="login.html", context=ctx)

