FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=off \
    PIP_DISABLE_PIP_VERSION_CHECK=on \
    POETRY_VIRTUALENVS_CREATE=false

WORKDIR /app

RUN apt-get update \
    && apt-get install --no-install-recommends -y build-essential libpq-dev curl \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml README.md ./

RUN pip install --upgrade pip setuptools wheel

COPY . .

RUN pip install --no-cache-dir .

ENV APP_MODULE=app.main:app \
    GUNICORN_CONF=/app/gunicorn_conf.py \
    HOST=0.0.0.0 \
    PORT=8000

EXPOSE 8000

CMD ["gunicorn", "-c", "/app/gunicorn_conf.py", "app.main:app"]

