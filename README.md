# Server_Monits — Data Center 3D Monitoring Platform

A self-hosted, 100% air-gapped **3D Data Center Infrastructure Management (DCIM) & Facility Monitoring Platform** built with **FastAPI**, **Three.js**, and **SQLAlchemy (AsyncIO)**.

## Key Features

- **3D Floor Plan & CAD Editor (`/`)**: Multi-floor 3D facility viewer & 2D/3D CAD editor with real-world metric snapping, Dark (Neon) & Light themes, English (`en`) & Indonesian (`id`) localization, and Time Travel history replay.
- **Environmental Telemetry & Heatmaps**: Temperature & humidity sensors, 24h sparklines, spatial wall-aware IDW heatmaps (temperature, humidity, Wi-Fi RSSI), external Mosquitto MQTT broker, HTTP poller, and webhook ingestion.
- **Racks, Elevation & Cable Trace (`/racks`)**: 4U–70U front/rear elevation views, drag-and-drop multi-U hardware with WebP device photos, power & U-space utilization, 3D click-to-inspect rack popups, and **NetBox-style end-to-end SVG cable trace**.
- **Security & CCTV Wall (`/security`)**: Frigate / go2rtc CCTV live snapshots & streams (supports Frigate JWT login, Basic Auth, Bearer Token), biometric door access, motion/contact sensors, 3D FOV cones, and live alert overlays.
- **Alerting, Incidents & Reports (`/alerts`)**: Full CRUD threshold rules, live rule evaluator, unified environmental + security incident timeline, and exportable DCIM reports (CSV, JSON, printable HTML/PDF).
- **Enterprise Security**: Argon2id passwords, DB-backed sessions & login lockouts, CSRF protection, optional TOTP 2FA with backup codes, RBAC, Fernet encryption at rest, Admin-only `/metrics`, and `/healthz` + `/ready` probes.
- **Cross-Database Support**: PostgreSQL 16 (default), MySQL 8.0, MariaDB 11.x (and SQLite for local development only).

---

## 1. How to Run Locally (Development)

### Option A: Run Directly with Python (Fastest for Dev)

**Prerequisites:** Python 3.12+

1. **Clone the repository and create `.env`:**
   ```bash
   git clone <your-repo-url>
   cd Server_Monits
   cp .env.example .env
   ```

2. **Edit `.env` for local SQLite development:**
   ```env
   APP_ENV=development
   DEBUG=true
   DATABASE_URL=sqlite+aiosqlite:///server_monits_dev.db
   SECRET_KEY=dev-local-secret-change-in-production
   ```

3. **Install dependencies:**
   ```bash
   pip install -r backend/requirements.txt
   ```

4. **Start the server:**
   ```bash
   uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

5. **Open in browser:**
   - First run: `http://localhost:8000/setup` (complete the 4-step Setup Wizard).
   - Login: `http://localhost:8000/login`
   - Health & Readiness: `http://localhost:8000/healthz` and `http://localhost:8000/ready`

### Option B: Run Locally with Docker Compose

```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

### Running Tests

```bash
# Backend unit & integration tests
python -m pytest backend/tests/ -q

# Full headless Playwright E2E smoke test (uses isolated SQLite DB)
python scripts/browser_smoke_test.py
```

---

## 2. How to Pack & Push to Docker Hub (`kenconex/srv-room_monits`)

The [Dockerfile](Dockerfile) and [.dockerignore](.dockerignore) are tuned for **fast incremental BuildKit builds**:
- `.dockerignore` strips `reference/` (~872 MB), `.git/`, local DBs, `.env`, tests, and `__pycache__/` so the build context stays ~20 MB instead of ~906 MB.
- `apt-get` and `pip install` use BuildKit cache mounts (`--mount=type=cache`) and stay cached unless `backend/requirements.txt` changes.
- Static assets (`rack_assets`, `vendor`, `neonplan3d`) are copied in separate `--chown` layers **before** UI JS/CSS/templates and Python code, with no trailing `chown -R` duplication layer. Updating code only rebuilds & pushes the tiny (~1 MB) changed layer (`Layer already exists` for everything else).

### Prerequisites
- Docker Engine / Docker Desktop with BuildKit enabled (default in Docker 23+).
- A Docker Hub account with access to `kenconex/srv-room_monits`.

### Step 1: Log in to Docker Hub

```bash
docker login
# Enter Docker Hub username (kenconex) and Personal Access Token / password
```

### Step 2: Build, Test & Push with `docker compose` (Incremental — Never Rebuilds from Zero)

All BuildKit caching (`cache_from: kenconex/srv-room_monits:latest` and `BUILDKIT_INLINE_CACHE=1`) is already configured inside [docker-compose.yml](docker-compose.yml), [Dockerfile](Dockerfile), and [.dockerignore](.dockerignore). Just run regular `docker compose` commands from the repository root:

```bash
# 1. Incremental rebuild & start (reuses cached apt/pip/assets; only modified layers rebuild)
docker compose up -d --build

# 2. (Optional) Verify the updated container is healthy
curl -f http://localhost:8000/ready

# 3. Push ONLY newly modified layers to Docker Hub ("Layer already exists" for unchanged layers)
docker compose push
# (or: docker push kenconex/srv-room_monits:latest)
```

> **Note:** On the very first build after pulling the optimized `Dockerfile`, Docker builds the new layer layout once. Every subsequent `docker compose up --build` or `docker compose build` skips unchanged steps (`CACHED`) and finishes in seconds.
>
> **To tag a release version without rebuilding anything:**
> ```bash
> docker tag kenconex/srv-room_monits:latest kenconex/srv-room_monits:1.0.0
> docker push kenconex/srv-room_monits:1.0.0
> ```
> Avoid `--no-cache` and `docker builder prune -a` between routine updates (use `docker image prune` to clean old unused images while keeping layer cache).

### Step 2 (Alternative): Multi-Architecture Incremental Build (`linux/amd64` + `linux/arm64`)

Uses a persistent registry build cache (`kenconex/srv-room_monits:buildcache`) so even multi-arch builds never start from step 1:

```bash
# Create & bootstrap a buildx builder (one-time setup)
docker buildx create --name monits-builder --use
docker buildx inspect --bootstrap

# Incremental multi-arch build & push
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --cache-from type=registry,ref=kenconex/srv-room_monits:buildcache \
  --cache-to type=registry,ref=kenconex/srv-room_monits:buildcache,mode=max \
  -t kenconex/srv-room_monits:latest \
  --push .
```

Verify the published image on Docker Hub: `https://hub.docker.com/r/kenconex/srv-room_monits`

---

## 3. How to Deploy on Any Docker Server

You do **not** need to clone this repository on your production server. Only a folder with `docker-compose.yml` and `.env` is required.

### Step 1: Create Deployment Directory

```bash
mkdir -p /opt/server-monits
cd /opt/server-monits
```

### Step 2: Create `.env`

Generate a strong `SECRET_KEY` and database password:

```bash
SECRET_KEY=$(openssl rand -hex 32)
cat <<EOF > .env
APP_ENV=production
DEBUG=false
SECRET_KEY=${SECRET_KEY}

# Database credentials (PostgreSQL default)
DB_USER=postgres
DB_PASSWORD=change_this_strong_db_password
DB_NAME=server_monits
DATABASE_URL=postgresql+asyncpg://postgres:change_this_strong_db_password@db:5432/server_monits

# Optional: Headless auto-initialization (leave ADMIN_PASSWORD empty to use the web Setup Wizard)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=
ADMIN_EMAIL=admin@datacenter.internal

# UI Defaults
DEFAULT_LANGUAGE=en
DEFAULT_THEME=neon

# External Integrations (also configurable later in /admin/settings)
GO2RTC_API_URL=http://frigate:1984
MQTT_HOST=
MQTT_PORT=1883
MQTT_USERNAME=
MQTT_PASSWORD=
MQTT_TLS=false

# Telemetry Retention (days)
TELEMETRY_RETENTION_DAYS=90
EOF

chmod 600 .env
```

> **Using MariaDB or MySQL instead of PostgreSQL?**
> Update `DATABASE_URL` in `.env` to:
> ```env
> DATABASE_URL=mysql+asyncmy://monit_user:strong_pass@db:3306/server_monits
> ```
> and swap the `db` service image in `docker-compose.yml` to `mariadb:11.2` or `mysql:8.0`.

### Step 3: Create `docker-compose.yml`

```yaml
services:
  app:
    image: kenconex/srv-room_monits:latest
    container_name: server_monits_app
    restart: unless-stopped
    ports:
      # Expose on port 8000 for direct LAN access, OR comment out when using Nginx Proxy Manager on a shared Docker network
      - "8000:8000"
    env_file:
      - .env
    volumes:
      # Persists /app/data/fernet.key (CRITICAL: back up with your database!)
      - app_data:/app/data
      - ./.env:/app/.env
    depends_on:
      db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/ready"]
      interval: 15s
      timeout: 5s
      retries: 3
      start_period: 10s
    networks:
      - monits_net

  db:
    image: postgres:16-alpine
    container_name: server_monits_db
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-change_this_strong_db_password}
      POSTGRES_DB: ${DB_NAME:-server_monits}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-postgres} -d ${DB_NAME:-server_monits}"]
      interval: 5s
      timeout: 5s
      retries: 5
    networks:
      - monits_net

volumes:
  app_data:
  postgres_data:

networks:
  monits_net:
    driver: bridge
```

### Step 4: Pull & Start the Stack

```bash
docker compose pull
docker compose up -d
```

### Deploying with Dockge

Dockge saves whatever you paste into its **`.env`** box directly as `.env` in `/opt/stacks/<stack>/` next to `compose.yaml`.

1. In Dockge, click **+ Compose**, name your stack (e.g. `server-monits`), and paste the `compose.yaml` above (keep `env_file: - .env` and do **not** add a hardcoded `environment:` block on `app`, because `environment:` overrides `.env`).
2. In Dockge's **`.env`** panel below the compose editor, paste your environment variables in plain `KEY=VALUE` format (no leading `-`, no `${...}` wrappers):
   ```env
   APP_ENV=production
   SECRET_KEY=replace-with-32-byte-random-hex

   # Database (PostgreSQL default, or swap to mysql+asyncmy://... for MariaDB/MySQL)
   DB_USER=postgres
   DB_PASSWORD=change_this_strong_db_password
   DB_NAME=server_monits
   DATABASE_URL=postgresql+asyncpg://postgres:change_this_strong_db_password@db:5432/server_monits

   # Optional: Zero-touch admin bootstrap (skips Setup Wizard)
   ADMIN_USERNAME=admin
   ADMIN_EMAIL=admin@datacenter.internal
   ADMIN_PASSWORD=

   # Stream Gateway (Frigate / go2rtc)
   FRIGATE_URL=http://frigate:1984
   FRIGATE_USERNAME=
   FRIGATE_PASSWORD=

   # External MQTT Broker (optional)
   MQTT_HOST=
   MQTT_PORT=1883
   MQTT_USERNAME=
   MQTT_PASSWORD=
   MQTT_TLS=false
   ```
   > **Important:** In Dockge, you do **not** need `- ./.env:/app/.env` under `volumes:` because `env_file: - .env` already passes every variable into the container.
3. Click **Deploy** (and whenever you edit Dockge's `.env` later, click **Update / Restart** to apply the new values).

### Step 5: Verify Health & Complete Setup

```bash
# Check container status
docker compose ps

# Check readiness & health probes
curl -s http://localhost:8000/ready
curl -s http://localhost:8000/healthz
```

1. Open `http://<your-server-ip>:8000` (or your HTTPS domain via Nginx Proxy Manager).
2. Complete the **Setup Wizard** (`/setup`) to test DB connection, run migrations, and create the initial Admin user.
3. Once finished, `/api/v1/setup/*` automatically locks down with `HTTP 403 Forbidden`.

### Step 6: Reverse Proxy (Nginx Proxy Manager / Nginx / Caddy)

- Forward to `server_monits_app:8000` (over shared Docker network) or `<host-ip>:8000`.
- **Enable WebSockets Support (`ON`)** — required for `/ws/live` real-time telemetry and alerts.
- Enable **Force SSL / HTTP2 / HSTS** for production HTTPS.
- See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full Nginx Proxy Manager, Mosquitto ACL, and Frigate integration details.

---

## 4. Upgrading & Backups

### Upgrading to a Newer Version

```bash
cd /opt/server-monits
docker compose pull
docker compose up -d
```

### Backup (Database + Fernet Key)

> **Important:** Always back up **both** the database and `/app/data/fernet.key` together. Encrypted credentials (MQTT password, Frigate credentials, API secrets) cannot be decrypted without the matching `fernet.key`.

```bash
BACKUP_DATE=$(date +%F_%H%M%S)
docker exec -t server_monits_db pg_dump -U postgres server_monits | gzip > "backup_db_${BACKUP_DATE}.sql.gz"
docker cp server_monits_app:/app/data/fernet.key "./backup_fernet_${BACKUP_DATE}.key"
chmod 600 "backup_fernet_${BACKUP_DATE}.key" "backup_db_${BACKUP_DATE}.sql.gz"
```

---

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Production deployment with Nginx Proxy Manager, Mosquitto MQTT, Frigate go2rtc, and backup/restore drills.
- [docs/PLAN.md](docs/PLAN.md) — System architecture, database schema, API overview, and 7-phase roadmap.
- [docs/DECISIONS.md](docs/DECISIONS.md) — Architectural & security decisions log.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — Open-source licenses & attributions.
