# Configuration Reference (`.env`)

Server_Monits supports **100% declarative configuration via a single `.env` file** (plus Docker secrets via `*_FILE`). When required values are present, the application boots **zero-touch** — skipping the Setup Wizard, running schema creation, creating the initial Admin account, and seeding defaults, data sources, and cameras idempotently.

---

## 1. Quick-Start Minimal `.env` (Zero-Touch Production)

Only **3 variables** are strictly required to boot a production PostgreSQL instance with zero manual UI clicks:

```env
APP_ENV=production
STRICT_STARTUP_VALIDATION=true
SECRET_KEY=<run: openssl rand -hex 32>
DATABASE_URL=postgresql+asyncpg://postgres:strong_db_pass@db:5432/server_monits
ADMIN_PASSWORD=StrongAdminPassword123!
```

---

## 2. Precedence Rules

Effective configuration is resolved in strict priority order:

1. **Process Environment / `.env` file** (highest priority)
2. **Database (`system_config` table saved via Settings UI)**
3. **Built-in application defaults** (lowest priority)

### How `.env` interacts with the Settings UI
- Any setting explicitly defined in `.env` (or container environment) is displayed **read-only** in **Admin → Settings** with a lock badge: `Set by .env (VARIABLE_NAME)`.
- Secrets (`SECRET_KEY`, `FERNET_KEY`, `DB_PASSWORD`, `ADMIN_PASSWORD`, `FRIGATE_PASSWORD`, `FRIGATE_TOKEN`, `MQTT_PASSWORD`, `SURVEY_AGENT_TOKEN`) are **never** returned by the API or logged; the UI shows them masked as configured.
- Settings **not** present in `.env` remain editable in the UI and persist in the database.
- Per-user theme and language preferences remain per-user in the database; `THEME_DEFAULT` and `I18N_DEFAULT_LANG` control defaults for new users and unauthenticated pages.

### Hot Reload vs. Docker Container Restart
- Calling **Reload configuration** (`POST /api/v1/settings/reload`) re-reads `.env` from disk for bare-metal/bind-mounted deployments.
- **Docker Compose note:** Docker injects `env_file:` variables into the container environment at container creation time. After editing `.env` on a Docker host, run `docker compose up -d` (recreates the container with updated environment variables) to apply changes cleanly.

---

## 3. Database Examples (PostgreSQL, MySQL 8, MariaDB 11)

### PostgreSQL 16 (Default)
```env
DATABASE_URL=postgresql+asyncpg://postgres:strong_pass@db:5432/server_monits
# Or split variables:
# DB_TYPE=postgresql
# DB_HOST=db
# DB_PORT=5432
# DB_NAME=server_monits
# DB_USER=postgres
# DB_PASSWORD=strong_pass
```

### MySQL 8.0
```env
DATABASE_URL=mysql+asyncmy://monits:strong_pass@db:3306/server_monits
```

### MariaDB 11.x
```env
DATABASE_URL=mysql+asyncmy://monits:strong_pass@db:3306/server_monits
```
*(The application automatically upgrades `system_config.value` to `LONGTEXT` on MySQL/MariaDB so large 3D floor plans never hit the 64 KB `TEXT` limit.)*

---

## 4. Docker Secrets (`*_FILE` Convention)

Any secret variable supports a `_FILE` suffix pointing to a mounted secret file (e.g. Docker Swarm/Compose secrets):

- `SECRET_KEY_FILE`
- `FERNET_KEY_FILE`
- `DB_PASSWORD_FILE`
- `ADMIN_PASSWORD_FILE`
- `FRIGATE_PASSWORD_FILE`
- `FRIGATE_TOKEN_FILE`
- `MQTT_PASSWORD_FILE`
- `SURVEY_AGENT_TOKEN_FILE`
- `ALERT_DEFAULT_WEBHOOK_URL_FILE`

Example:
```env
ADMIN_PASSWORD_FILE=/run/secrets/monits_admin_password
MQTT_PASSWORD_FILE=/run/secrets/mqtt_password
```

---

## 5. Declarative Data Sources & Cameras

You can pre-seed external SQL/HTTP/MQTT data sources and CCTV cameras directly from `.env` using either JSON arrays or indexed variables:

### Indexed Style (easy in `.env`)
```env
DATASOURCE_1_NAME=Main Telemetry DB
DATASOURCE_1_TYPE=mysql
DATASOURCE_1_HOST=10.101.0.10
DATASOURCE_1_PORT=3306
DATASOURCE_1_DATABASE=telemetry
DATASOURCE_1_USERNAME=grafana_reader
DATASOURCE_1_PASSWORD=secret_pass

CAMERA_1_NAME=Main Lobby CCTV
CAMERA_1_STREAM_URL=https://frigate.internal/api/go2rtc/streams/main_lobby
CAMERA_1_FLOOR=ground
CAMERA_1_X=3.2
CAMERA_1_Z=1.8
CAMERA_1_FOV=90
```

### JSON Style
```env
DATASOURCES_JSON=[{"name":"Main Telemetry DB","source_type":"postgresql","config":{"host":"10.10.0.5","port":5432,"database":"metrics","username":"ro","password":"secret"}}]
```

- **Idempotency:** Restarts never duplicate existing records by name and never overwrite edits made in the UI unless `DATASOURCES_FORCE_SYNC=true` or `CAMERAS_FORCE_SYNC=true` is explicitly enabled.
- All credentials in seeded data sources are encrypted at rest with the persistent Fernet key.

---

## 6. Complete Environment Variable Reference

| Variable | Legacy Alias | Default | Secret | Description |
|---|---|---|---|---|
| `APP_NAME` | — | `Server_Monits` | No | Brand title in unified top bar |
| `APP_ENV` | — | `production` | No | `production` \| `development` \| `test` |
| `APP_DEBUG` | `DEBUG` | `false` | No | Enable debug mode & SQL echo |
| `LOG_LEVEL` | — | `INFO` | No | `DEBUG` \| `INFO` \| `WARNING` \| `ERROR` \| `CRITICAL` |
| `APP_BASE_URL` | — | `""` | No | Public external URL behind proxy |
| `API_V1_PREFIX` | — | `/api/v1` | No | REST API version prefix |
| `STRICT_STARTUP_VALIDATION` | — | `false` | No | Exit non-zero on invalid/insecure production config |
| `DATA_DIR` | — | `./data` | No | Directory storing persistent `fernet.key` |
| `CORS_ALLOW_ORIGINS` | — | `*` | No | Comma-separated allowed CORS origins |
| `TRUSTED_HOSTS` | — | `*` | No | Allowed host headers |
| `FORWARDED_ALLOW_IPS` | — | `*` | No | Trusted reverse proxy IPs |
| `SECRET_KEY` | — | *(insecure dev)* | **Yes** | Signing key for JWTs/sessions (24+ chars required in strict prod) |
| `FERNET_KEY` | — | *(auto-generated)* | **Yes** | Fernet symmetric encryption key for DB secrets |
| `DATABASE_URL` | — | `None` | **Yes** | Async SQLAlchemy connection string |
| `DB_TYPE` / `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD` | — | `postgresql` / `None` / `5432` | `DB_PASSWORD` | Split database parameters (used when `DATABASE_URL` unset) |
| `ADMIN_USERNAME` | — | `admin` | No | Initial admin username |
| `ADMIN_EMAIL` | — | `admin@datacenter.internal` | No | Initial admin email |
| `ADMIN_PASSWORD` | — | `None` | **Yes** | Initial admin password (8+ chars; enables zero-touch boot) |
| `AUTH_SESSION_COOKIE_NAME` | `SESSION_COOKIE_NAME` | `monit_session` | No | Browser session cookie name |
| `AUTH_SESSION_EXPIRE_HOURS` | `SESSION_EXPIRE_HOURS` | `24` | No | Session lifetime in hours |
| `AUTH_COOKIE_SECURE` | — | `auto` | No | `auto` \| `true` \| `false` |
| `AUTH_JWT_ALGORITHM` | `JWT_ALGORITHM` | `HS256` | No | JWT signing algorithm |
| `AUTH_JWT_EXPIRE_MINUTES` | `JWT_EXPIRE_MINUTES` | `60` | No | Access token TTL in minutes |
| `SECURITY_CSRF_COOKIE_NAME` | `CSRF_COOKIE_NAME` | `csrf_token` | No | Double-submit CSRF cookie name |
| `SECURITY_CSRF_HEADER_NAME` | `CSRF_HEADER_NAME` | `x-csrf-token` | No | Double-submit CSRF request header |
| `SECURITY_RATE_LIMIT_PER_MINUTE` | `RATE_LIMIT_PER_MINUTE` | `60` | No | Requests per minute rate limit |
| `SECURITY_LOGIN_LOCKOUT_ATTEMPTS` | `LOGIN_LOCKOUT_ATTEMPTS` | `5` | No | Failed logins before lockout |
| `SECURITY_LOGIN_LOCKOUT_MINUTES` | `LOGIN_LOCKOUT_MINUTES` | `15` | No | Lockout duration in minutes |
| `SECURITY_SSRF_ALLOW_PRIVATE` | — | `false` | No | Permit HTTP poller to hit private LAN subnets |
| `SECURITY_SSRF_ALLOWLIST` | — | `""` | No | Comma-separated domain allow-list for HTTP polling |
| `HTTP_POLL_TIMEOUT_SECONDS` | — | `5.0` | No | Outbound HTTP poller timeout |
| `HTTP_POLL_MAX_REDIRECTS` | — | `3` | No | Maximum redirects followed by HTTP poller |
| `THEME_DEFAULT` | `DEFAULT_THEME` | `neon` | No | Default UI theme (`neon` \| `light`) |
| `I18N_DEFAULT_LANG` | `DEFAULT_LANGUAGE` | `en` | No | Default UI language (`en` \| `id`) |
| `UI_DEFAULT_QUALITY` | — | `auto` | No | Default 3D quality (`auto` \| `low` \| `high`) |
| `SOUND_ALERT_CHIME_ENABLED` | — | `true` | No | Play soft chime on critical alerts |
| `SITE_LATITUDE` / `SITE_LONGITUDE` | — | `-2.575550` / `140.686402` | No | Sun/moon sky coordinates in 3D view |
| `FRIGATE_URL` | `GO2RTC_API_URL` | `http://frigate:1984` | No | Internal Frigate / go2rtc API base URL |
| `FRIGATE_USERNAME` | — | `""` | No | Frigate JWT / Basic Auth username |
| `FRIGATE_PASSWORD` | — | `""` | **Yes** | Frigate JWT / Basic Auth password |
| `FRIGATE_TOKEN` | — | `""` | **Yes** | Optional Bearer API token for go2rtc/Frigate |
| `FRIGATE_VERIFY_TLS` | — | `false` | No | Verify TLS certificate when calling Frigate |
| `MQTT_HOST` / `MQTT_PORT` | — | `None` / `1883` | No | External Mosquitto broker address |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | — | `None` | `MQTT_PASSWORD` | External Mosquitto credentials |
| `MQTT_TLS` / `MQTT_CA_CERT_FILE` | — | `false` / `""` | No | MQTT TLS encryption and optional CA bundle path |
| `MQTT_CLIENT_ID` / `MQTT_TOPICS` | — | `server_monits_client` / `sensors/#` | No | MQTT client ID and default topic filter |
| `MQTT_RECONNECT_MIN_SEC` / `MQTT_RECONNECT_MAX_SEC` | — | `2.0` / `60.0` | No | Exponential backoff reconnect bounds |
| `DATASOURCES_JSON` / `DATASOURCE_<N>_*` | — | `""` | Contains creds | Declarative external data sources |
| `DATASOURCES_FORCE_SYNC` | — | `false` | No | Overwrite existing data sources with same name on boot |
| `CAMERAS_JSON` / `CAMERA_<N>_*` | — | `""` | May contain creds | Declarative CCTV cameras |
| `CAMERAS_FORCE_SYNC` | — | `false` | No | Overwrite existing cameras with same name on boot |
| `SURVEY_AGENT_TOKEN` | — | `""` | **Yes** | Pre-seeded Bearer token for `wifi_survey_agent.py` |
| `ALERT_DEFAULT_WEBHOOK_URL` | — | `""` | Optional | Default outbound webhook URL for alert rules |
| `RETENTION_TELEMETRY_DAYS` | `TELEMETRY_RETENTION_DAYS` | `90` | No | Telemetry retention window (`1..3650` days) |
| `REDIS_URL` | — | `""` | Optional | Optional Redis URL for WebSocket fan-out |
