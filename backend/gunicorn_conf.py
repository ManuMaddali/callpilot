from __future__ import annotations

import multiprocessing
import os

_cpu_count = multiprocessing.cpu_count()

bind = os.getenv("GUNICORN_BIND", f"{os.getenv('API_HOST', '0.0.0.0')}:{os.getenv('API_PORT', '8000')}")
workers = int(os.getenv("GUNICORN_WORKERS", str(max(_cpu_count * 2 + 1, 2))))
threads = int(os.getenv("GUNICORN_THREADS", "1"))
timeout = int(os.getenv("GUNICORN_TIMEOUT", "60"))
graceful_timeout = int(os.getenv("GUNICORN_GRACEFUL_TIMEOUT", "30"))
worker_class = "uvicorn.workers.UvicornWorker"
preload_app = os.getenv("GUNICORN_PRELOAD", "true").lower() == "true"
loglevel = os.getenv("LOG_LEVEL", "info").lower()
accesslog = os.getenv("GUNICORN_ACCESSLOG", "-")
errorlog = os.getenv("GUNICORN_ERRORLOG", "-")
capture_output = True
keepalive = int(os.getenv("GUNICORN_KEEPALIVE", "5"))

