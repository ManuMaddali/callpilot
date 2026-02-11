FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=off \
    PIP_DISABLE_PIP_VERSION_CHECK=on \
    POETRY_VIRTUALENVS_CREATE=false

WORKDIR /app

# System deps: build tools, Postgres, curl, FFmpeg + libs for MoviePy
RUN apt-get update \
    && apt-get install --no-install-recommends -y \
       build-essential \
       libpq-dev \
       curl \
       ffmpeg \
       libsm6 \
       libxext6 \
    && rm -rf /var/lib/apt/lists/*

# Copy project metadata first for better caching
COPY pyproject.toml README.md ./

RUN pip install --upgrade pip setuptools wheel

# Install your app (and its dependencies from pyproject)
COPY . .
RUN pip install --no-cache-dir .

ENV APP_MODULE=app.main_plumber:app \
    GUNICORN_CONF=/app/gunicorn_conf.py \
    HOST=0.0.0.0 \
    PORT=8000

EXPOSE 8000

CMD ["/bin/sh", "-c", "alembic upgrade head && exec gunicorn -c /app/gunicorn_conf.py app.main_plumber:app"]
