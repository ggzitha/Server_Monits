# syntax=docker/dockerfile:1.7

# Stage 1: Build Python dependencies (cached unless backend/requirements.txt changes)
FROM python:3.12-slim AS backend-builder

WORKDIR /app

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    rm -f /etc/apt/apt.conf.d/docker-clean \
    && apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl

COPY backend/requirements.txt /app/requirements.txt
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --prefix=/install -r requirements.txt

# Stage 2: Final runtime container
FROM python:3.12-slim AS runner

WORKDIR /app

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    rm -f /etc/apt/apt.conf.d/docker-clean \
    && apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && useradd --create-home --uid 10001 --shell /bin/bash monits \
    && mkdir -p /app/data \
    && chown -R monits:monits /app

COPY --from=backend-builder /install /usr/local

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Incremental non-overlapping COPY layers (least-frequently changed -> most-frequently changed).
# Using --chown avoids a trailing `chown -R` step that would duplicate and re-push all files.

# 1. Heavy static hardware photos & vendor libs (~11.4 MB — rarely change)
COPY --chown=monits:monits backend/app/static/rack_assets /app/backend/app/static/rack_assets
COPY --chown=monits:monits backend/app/static/vendor /app/backend/app/static/vendor
COPY --chown=monits:monits backend/app/static/nextfloor /app/backend/app/static/nextfloor

# 2. 3D engine bundles (~6.5 MB — change occasionally)
COPY --chown=monits:monits backend/app/static/neonplan3d /app/backend/app/static/neonplan3d

# 3. Docs & Alembic config/migrations (~0.1 MB)
COPY --chown=monits:monits docs /app/docs
COPY --chown=monits:monits alembic.ini /app/alembic.ini
COPY --chown=monits:monits backend/alembic /app/backend/alembic

# 4. Frontend JS, CSS, templates & i18n (~0.7 MB — frequent UI edits)
COPY --chown=monits:monits backend/app/static/css /app/backend/app/static/css
COPY --chown=monits:monits backend/app/static/js /app/backend/app/static/js
COPY --chown=monits:monits backend/app/templates /app/backend/app/templates
COPY --chown=monits:monits backend/app/i18n /app/backend/app/i18n

# 5. Python backend source (~1.0 MB — most frequent edits, fastest delta build & push)
COPY --chown=monits:monits backend/app/core /app/backend/app/core
COPY --chown=monits:monits backend/app/db /app/backend/app/db
COPY --chown=monits:monits backend/app/services /app/backend/app/services
COPY --chown=monits:monits backend/app/api /app/backend/app/api
COPY --chown=monits:monits backend/app/main.py /app/backend/app/main.py

USER monits

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/ready || exit 1

CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
