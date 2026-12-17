import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote_plus
from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from cryptography.fernet import Fernet


# Determine project root directory (where .env lives)
CURRENT_FILE = Path(__file__).resolve()
BACKEND_DIR = CURRENT_FILE.parent.parent.parent
ROOT_DIR = BACKEND_DIR.parent
ENV_FILE = ROOT_DIR / ".env"
DATA_DIR = Path(os.getenv("DATA_DIR", ROOT_DIR / "data"))
FERNET_KEY_FILE = DATA_DIR / "fernet.key"

DEFAULT_INSECURE_SECRET = "default-insecure-secret-key-change-in-production-12345678"

# Secret fields that support the Docker *_FILE convention
SECRET_FILE_FIELDS = (
    "SECRET_KEY",
    "FERNET_KEY",
    "DB_PASSWORD",
    "ADMIN_PASSWORD",
    "FRIGATE_PASSWORD",
    "FRIGATE_TOKEN",
    "MQTT_PASSWORD",
    "SURVEY_AGENT_TOKEN",
    "ALERT_DEFAULT_WEBHOOK_URL",
)

# Mapping from Settings UI key -> list of ENV variable names (primary first, legacy alias second)
SETTINGS_KEY_TO_ENV_VARS: Dict[str, Tuple[str, ...]] = {
    "default_theme": ("THEME_DEFAULT", "DEFAULT_THEME"),
    "default_language": ("I18N_DEFAULT_LANG", "DEFAULT_LANGUAGE"),
    "telemetry_retention_days": ("RETENTION_TELEMETRY_DAYS", "TELEMETRY_RETENTION_DAYS"),
    "audio_chime_enabled": ("SOUND_ALERT_CHIME_ENABLED",),
    "site_latitude": ("SITE_LATITUDE",),
    "site_longitude": ("SITE_LONGITUDE",),
    "ui_default_quality": ("UI_DEFAULT_QUALITY",),
    "go2rtc_url": ("FRIGATE_URL", "GO2RTC_API_URL"),
    "go2rtc_username": ("FRIGATE_USERNAME",),
    "go2rtc_password": ("FRIGATE_PASSWORD", "FRIGATE_PASSWORD_FILE"),
    "go2rtc_token": ("FRIGATE_TOKEN", "FRIGATE_TOKEN_FILE"),
    "go2rtc_verify_tls": ("FRIGATE_VERIFY_TLS",),
    "mqtt_host": ("MQTT_HOST",),
    "mqtt_port": ("MQTT_PORT",),
    "mqtt_username": ("MQTT_USERNAME",),
    "mqtt_password": ("MQTT_PASSWORD", "MQTT_PASSWORD_FILE"),
    "mqtt_tls": ("MQTT_TLS",),
    "mqtt_client_id": ("MQTT_CLIENT_ID",),
    "mqtt_topics": ("MQTT_TOPICS",),
}


def _parse_env_file_raw(env_path: Optional[Path] = None) -> Dict[str, str]:
    """Parse raw key=value pairs from .env file (ignoring comments and blank lines)."""
    target = env_path if env_path is not None else ENV_FILE
    out: Dict[str, str] = {}
    if not target or not target.exists():
        return out
    try:
        for raw_line in target.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in ('"', "'"):
                v = v[1:-1]
            if k:
                out[k] = v
    except Exception:
        pass
    return out


def get_effective_raw_env(env_path: Optional[Path] = None) -> Dict[str, str]:
    """Return merged raw env dictionary (.env file overlaid by process os.environ)."""
    merged = _parse_env_file_raw(env_path)
    for k, v in os.environ.items():
        merged[k] = v
    return merged


def get_env_controlled_map(env_path: Optional[Path] = None) -> Dict[str, str]:
    """
    Return {settings_ui_key: ENV_VAR_NAME} for every setting explicitly configured via
    non-empty OS environment or .env variable. Drives `.env > DB > default` precedence
    and read-only lock badges in the Settings UI.
    """
    raw = get_effective_raw_env(env_path)
    locked: Dict[str, str] = {}
    for ui_key, candidates in SETTINGS_KEY_TO_ENV_VARS.items():
        for var_name in candidates:
            val = raw.get(var_name)
            if val is not None and str(val).strip() != "":
                locked[ui_key] = var_name
                break
    return locked


def get_or_generate_fernet_key(existing_key: Optional[str] = None) -> str:
    """Return existing Fernet key from volume file or env, or generate and persist once."""
    if existing_key and len(existing_key.strip()) >= 32:
        _ensure_key_file(existing_key.strip())
        return existing_key.strip()

    # 1. Try reading from persistent volume file (/app/data/fernet.key)
    if FERNET_KEY_FILE.exists():
        try:
            key_from_file = FERNET_KEY_FILE.read_text(encoding="utf-8").strip()
            if len(key_from_file) >= 32:
                return key_from_file
        except Exception:
            pass

    # 2. Try reading directly from .env if present
    if ENV_FILE.exists():
        try:
            content = ENV_FILE.read_text(encoding="utf-8")
            match = re.search(r"^FERNET_KEY=(.+)$", content, re.MULTILINE)
            if match and len(match.group(1).strip()) >= 32:
                found_key = match.group(1).strip()
                _ensure_key_file(found_key)
                return found_key
        except Exception:
            pass

    # 3. Generate a brand-new Fernet key and persist to volume file and .env
    new_key = Fernet.generate_key().decode()
    _ensure_key_file(new_key)
    persist_env_variable("FERNET_KEY", new_key)
    return new_key


def _ensure_key_file(key: str) -> None:
    """Safely write key to persistent Docker volume path."""
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if not FERNET_KEY_FILE.exists() or FERNET_KEY_FILE.read_text(encoding="utf-8").strip() != key:
            FERNET_KEY_FILE.write_text(key, encoding="utf-8")
    except Exception:
        pass


def persist_env_variable(key: str, value: str) -> None:
    """Safely append or update a variable in the external .env file."""
    try:
        if not ENV_FILE.exists():
            ENV_FILE.write_text(f"{key}={value}\n", encoding="utf-8")
            return

        content = ENV_FILE.read_text(encoding="utf-8")
        pattern = re.compile(rf"^{re.escape(key)}=.*$", re.MULTILINE)
        if pattern.search(content):
            new_content = pattern.sub(f"{key}={value}", content)
        else:
            if not content.endswith("\n"):
                content += "\n"
            new_content = content + f"{key}={value}\n"

        ENV_FILE.write_text(new_content, encoding="utf-8")
    except Exception:
        os.environ[key] = value


class Settings(BaseSettings):
    # ── Core Application ─────────────────────────────────────────────────────
    APP_NAME: str = "Server_Monits"
    APP_ENV: str = "production"  # production | development | test
    DEBUG: bool = Field(default=False, validation_alias=AliasChoices("APP_DEBUG", "DEBUG"))
    LOG_LEVEL: str = "INFO"  # DEBUG | INFO | WARNING | ERROR
    APP_BASE_URL: str = ""
    API_V1_PREFIX: str = "/api/v1"
    STRICT_STARTUP_VALIDATION: bool = False

    # ── Network / Proxy / CORS ───────────────────────────────────────────────
    CORS_ALLOW_ORIGINS: str = "*"
    TRUSTED_HOSTS: str = "*"
    FORWARDED_ALLOW_IPS: str = "*"

    # ── Security Keys & Secrets ──────────────────────────────────────────────
    SECRET_KEY: str = DEFAULT_INSECURE_SECRET
    FERNET_KEY: str = ""

    # ── Database Connection (URL or split DB_* variables) ────────────────────
    DATABASE_URL: Optional[str] = None
    DB_TYPE: str = "postgresql"  # postgresql | mysql | mariadb | sqlite
    DB_HOST: Optional[str] = None
    DB_PORT: Optional[int] = None
    DB_NAME: str = "server_monits"
    DB_USER: Optional[str] = None
    DB_PASSWORD: Optional[str] = None

    # ── Initial Admin Account (Zero-Touch First Run) ─────────────────────────
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: Optional[str] = None
    ADMIN_EMAIL: str = "admin@datacenter.internal"

    # ── Theme, Language, Sound & Site Defaults ───────────────────────────────
    DEFAULT_LANGUAGE: str = Field(default="en", validation_alias=AliasChoices("I18N_DEFAULT_LANG", "DEFAULT_LANGUAGE"))
    DEFAULT_THEME: str = Field(default="neon", validation_alias=AliasChoices("THEME_DEFAULT", "DEFAULT_THEME"))
    UI_DEFAULT_QUALITY: str = "auto"  # auto | low | high
    SOUND_ALERT_CHIME_ENABLED: bool = True
    SITE_LATITUDE: float = -2.575550
    SITE_LONGITUDE: float = 140.686402

    # ── Sessions, Cookies, CSRF & JWT ────────────────────────────────────────
    SESSION_COOKIE_NAME: str = Field(default="monit_session", validation_alias=AliasChoices("AUTH_SESSION_COOKIE_NAME", "SESSION_COOKIE_NAME"))
    SESSION_EXPIRE_HOURS: int = Field(default=24, validation_alias=AliasChoices("AUTH_SESSION_EXPIRE_HOURS", "SESSION_EXPIRE_HOURS"))
    AUTH_COOKIE_SECURE: str = "auto"  # auto | true | false
    CSRF_COOKIE_NAME: str = Field(default="csrf_token", validation_alias=AliasChoices("SECURITY_CSRF_COOKIE_NAME", "CSRF_COOKIE_NAME"))
    CSRF_HEADER_NAME: str = Field(default="x-csrf-token", validation_alias=AliasChoices("SECURITY_CSRF_HEADER_NAME", "CSRF_HEADER_NAME"))
    JWT_ALGORITHM: str = Field(default="HS256", validation_alias=AliasChoices("AUTH_JWT_ALGORITHM", "JWT_ALGORITHM"))
    JWT_EXPIRE_MINUTES: int = Field(default=60, validation_alias=AliasChoices("AUTH_JWT_EXPIRE_MINUTES", "JWT_EXPIRE_MINUTES"))

    # ── Rate Limits, Lockout & SSRF Guard ────────────────────────────────────
    RATE_LIMIT_PER_MINUTE: int = Field(default=60, validation_alias=AliasChoices("SECURITY_RATE_LIMIT_PER_MINUTE", "RATE_LIMIT_PER_MINUTE"))
    LOGIN_LOCKOUT_ATTEMPTS: int = Field(default=5, validation_alias=AliasChoices("SECURITY_LOGIN_LOCKOUT_ATTEMPTS", "LOGIN_LOCKOUT_ATTEMPTS"))
    LOGIN_LOCKOUT_MINUTES: int = Field(default=15, validation_alias=AliasChoices("SECURITY_LOGIN_LOCKOUT_MINUTES", "LOGIN_LOCKOUT_MINUTES"))
    SECURITY_SSRF_ALLOW_PRIVATE: bool = False
    SECURITY_SSRF_ALLOWLIST: str = ""
    HTTP_POLL_TIMEOUT_SECONDS: float = 5.0
    HTTP_POLL_MAX_REDIRECTS: int = 3

    # ── Stream Gateway (Existing Frigate / go2rtc) ───────────────────────────
    GO2RTC_API_URL: str = Field(default="http://frigate:1984", validation_alias=AliasChoices("FRIGATE_URL", "GO2RTC_API_URL"))
    FRIGATE_USERNAME: str = ""
    FRIGATE_PASSWORD: str = ""
    FRIGATE_TOKEN: str = ""
    FRIGATE_VERIFY_TLS: bool = False

    # ── External Mosquitto MQTT Broker ───────────────────────────────────────
    MQTT_HOST: Optional[str] = None
    MQTT_PORT: int = 1883
    MQTT_USERNAME: Optional[str] = None
    MQTT_PASSWORD: Optional[str] = None
    MQTT_TLS: bool = False
    MQTT_CA_CERT_FILE: str = ""
    MQTT_CLIENT_ID: str = "server_monits_client"
    MQTT_TOPICS: str = "sensors/#"
    MQTT_RECONNECT_MIN_SEC: float = 2.0
    MQTT_RECONNECT_MAX_SEC: float = 60.0

    # ── Declarative Seeding (Data Sources, Cameras, Survey Token, Alerts) ────
    DATASOURCES_JSON: str = ""
    DATASOURCES_FORCE_SYNC: bool = False
    CAMERAS_JSON: str = ""
    CAMERAS_FORCE_SYNC: bool = False
    SURVEY_AGENT_TOKEN: str = ""
    ALERT_DEFAULT_WEBHOOK_URL: str = ""

    # ── Retention & Optional Redis ───────────────────────────────────────────
    TELEMETRY_RETENTION_DAYS: int = Field(default=90, validation_alias=AliasChoices("RETENTION_TELEMETRY_DAYS", "TELEMETRY_RETENTION_DAYS"))
    REDIS_URL: str = ""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @model_validator(mode="before")
    @classmethod
    def _load_docker_secret_files(cls, values: Any) -> Any:
        """Support Docker secrets *_FILE convention (e.g. DB_PASSWORD_FILE=/run/secrets/db_pw)."""
        if not isinstance(values, dict):
            return values
        raw_env = get_effective_raw_env()
        for field_name in SECRET_FILE_FIELDS:
            current_val = values.get(field_name)
            if current_val not in (None, ""):
                continue
            file_path_str = raw_env.get(f"{field_name}_FILE")
            if file_path_str:
                p = Path(file_path_str.strip())
                if p.is_file():
                    values[field_name] = p.read_text(encoding="utf-8").strip()
        return values

    @model_validator(mode="after")
    def _assemble_database_url_if_split(self) -> "Settings":
        """Build DATABASE_URL from split DB_* variables if DATABASE_URL is unset and DB_HOST is given."""
        if not self.DATABASE_URL and self.DB_HOST:
            dbt = (self.DB_TYPE or "postgresql").strip().lower()
            user = quote_plus(self.DB_USER or "postgres")
            pw = quote_plus(self.DB_PASSWORD or "")
            auth = f"{user}:{pw}@" if pw else f"{user}@"
            if dbt == "postgresql":
                port = self.DB_PORT or 5432
                self.DATABASE_URL = f"postgresql+asyncpg://{auth}{self.DB_HOST}:{port}/{self.DB_NAME}"
            elif dbt in ("mysql", "mariadb"):
                port = self.DB_PORT or 3306
                self.DATABASE_URL = f"mysql+asyncmy://{auth}{self.DB_HOST}:{port}/{self.DB_NAME}"
            elif dbt == "sqlite":
                self.DATABASE_URL = f"sqlite+aiosqlite:///{self.DB_HOST}"
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        raw = (self.CORS_ALLOW_ORIGINS or "*").strip()
        if not raw or raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def ssrf_allowlist(self) -> List[str]:
        return [d.strip() for d in (self.SECURITY_SSRF_ALLOWLIST or "").split(",") if d.strip()]

    def get_env_datasources(self, env_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        """Parse declarative data sources from DATASOURCES_JSON and indexed DATASOURCE_<N>_* vars."""
        items: List[Dict[str, Any]] = []
        raw_env = get_effective_raw_env(env_path)
        json_str = self.DATASOURCES_JSON or raw_env.get("DATASOURCES_JSON", "")
        if json_str and json_str.strip():
            try:
                parsed = json.loads(json_str)
                if isinstance(parsed, list):
                    for entry in parsed:
                        if isinstance(entry, dict) and entry.get("name") and entry.get("source_type"):
                            items.append(entry)
            except Exception:
                pass

        # Indexed DATASOURCE_1_NAME, DATASOURCE_1_TYPE, etc.
        indexed: Dict[int, Dict[str, Any]] = {}
        pat = re.compile(r"^DATASOURCE_(\d+)_([A-Z0-9_]+)$")
        for k, v in raw_env.items():
            m = pat.match(k)
            if not m or not str(v).strip():
                continue
            idx = int(m.group(1))
            sub = m.group(2).lower()
            indexed.setdefault(idx, {})[sub] = v.strip()

        for idx in sorted(indexed.keys()):
            d = indexed[idx]
            name = d.get("name")
            stype = d.get("type") or d.get("source_type")
            if not name or not stype:
                continue
            cfg: Dict[str, Any] = {}
            for ck in ("host", "port", "database", "username", "password", "url", "path", "topic", "webhook_token"):
                if ck in d:
                    cfg[ck] = int(d[ck]) if ck == "port" and d[ck].isdigit() else d[ck]
            items.append({
                "name": name,
                "source_type": stype,
                "config": cfg,
                "is_active": d.get("active", "true").lower() not in ("false", "0", "no"),
            })
        return items

    def get_env_cameras(self, env_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        """Parse declarative cameras from CAMERAS_JSON and indexed CAMERA_<N>_* vars."""
        items: List[Dict[str, Any]] = []
        raw_env = get_effective_raw_env(env_path)
        json_str = self.CAMERAS_JSON or raw_env.get("CAMERAS_JSON", "")
        if json_str and json_str.strip():
            try:
                parsed = json.loads(json_str)
                if isinstance(parsed, list):
                    for entry in parsed:
                        if isinstance(entry, dict) and entry.get("name"):
                            items.append(entry)
            except Exception:
                pass

        indexed: Dict[int, Dict[str, Any]] = {}
        pat = re.compile(r"^CAMERA_(\d+)_([A-Z0-9_]+)$")
        for k, v in raw_env.items():
            m = pat.match(k)
            if not m or not str(v).strip():
                continue
            idx = int(m.group(1))
            sub = m.group(2).lower()
            indexed.setdefault(idx, {})[sub] = v.strip()

        for idx in sorted(indexed.keys()):
            c = indexed[idx]
            if not c.get("name"):
                continue
            items.append({
                "name": c["name"],
                "stream_url": c.get("stream_url", ""),
                "stream_name": c.get("stream_name", ""),
                "floor_id": c.get("floor", c.get("floor_id", "ground")),
                "pos_x": float(c["x"]) if "x" in c else 2.0,
                "pos_z": float(c["z"]) if "z" in c else 2.0,
                "pos_y": float(c["y"]) if "y" in c else 2.8,
                "rotation": float(c["rotation"]) if "rotation" in c else 0.0,
                "fov_deg": float(c["fov"]) if "fov" in c else 85.0,
                "reach_m": float(c["reach"]) if "reach" in c else 7.5,
            })
        return items

    def validate_startup(self, strict: Optional[bool] = None) -> List[str]:
        """Validate configuration invariants; returns list of clear error strings."""
        is_strict = self.STRICT_STARTUP_VALIDATION if strict is None else strict
        errors: List[str] = []

        if self.APP_ENV not in ("production", "development", "test"):
            errors.append(f"APP_ENV must be 'production', 'development', or 'test' (got '{self.APP_ENV}')")
        if self.DEFAULT_LANGUAGE not in ("en", "id"):
            errors.append(f"I18N_DEFAULT_LANG / DEFAULT_LANGUAGE must be 'en' or 'id' (got '{self.DEFAULT_LANGUAGE}')")
        if self.DEFAULT_THEME not in ("neon", "light"):
            errors.append(f"THEME_DEFAULT / DEFAULT_THEME must be 'neon' or 'light' (got '{self.DEFAULT_THEME}')")
        if self.UI_DEFAULT_QUALITY not in ("auto", "low", "high"):
            errors.append(f"UI_DEFAULT_QUALITY must be 'auto', 'low', or 'high' (got '{self.UI_DEFAULT_QUALITY}')")
        if self.LOG_LEVEL.upper() not in ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"):
            errors.append(f"LOG_LEVEL must be DEBUG/INFO/WARNING/ERROR/CRITICAL (got '{self.LOG_LEVEL}')")
        if not (1 <= self.MQTT_PORT <= 65535):
            errors.append(f"MQTT_PORT must be 1..65535 (got {self.MQTT_PORT})")
        if not (1 <= self.TELEMETRY_RETENTION_DAYS <= 3650):
            errors.append(f"RETENTION_TELEMETRY_DAYS must be 1..3650 (got {self.TELEMETRY_RETENTION_DAYS})")
        if self.DATASOURCES_JSON.strip():
            try:
                if not isinstance(json.loads(self.DATASOURCES_JSON), list):
                    errors.append("DATASOURCES_JSON must be a JSON array")
            except Exception as exc:
                errors.append(f"DATASOURCES_JSON is invalid JSON: {exc}")
        if self.CAMERAS_JSON.strip():
            try:
                if not isinstance(json.loads(self.CAMERAS_JSON), list):
                    errors.append("CAMERAS_JSON must be a JSON array")
            except Exception as exc:
                errors.append(f"CAMERAS_JSON is invalid JSON: {exc}")
        if is_strict and self.APP_ENV == "production":
            if not self.SECRET_KEY or self.SECRET_KEY == DEFAULT_INSECURE_SECRET or len(self.SECRET_KEY) < 24:
                errors.append("SECRET_KEY must be set to a random 24+ char string in production")
            if self.ADMIN_PASSWORD is not None and len(self.ADMIN_PASSWORD) < 8:
                errors.append("ADMIN_PASSWORD must be at least 8 characters")
        return errors


def reload_settings() -> Settings:
    """Re-read .env and OS environment into the active settings object in-place."""
    prev_fernet = settings.FERNET_KEY
    fresh = Settings(_env_file=str(ENV_FILE) if ENV_FILE else None)
    for field_name in Settings.model_fields:
        setattr(settings, field_name, getattr(fresh, field_name))
    if not settings.FERNET_KEY:
        settings.FERNET_KEY = prev_fernet or get_or_generate_fernet_key()
    return settings


# Instantiate settings
settings = Settings()

# Ensure Fernet key is generated and persisted once
if not settings.FERNET_KEY:
    settings.FERNET_KEY = get_or_generate_fernet_key(settings.FERNET_KEY)
