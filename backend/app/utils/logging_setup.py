from __future__ import annotations

import logging
import logging.config
from pathlib import Path

LOGGING_CONFIG_PATH = Path(__file__).resolve().parents[2] / "logging.ini"
_LOGGING_INITIALIZED = False


def init_logging() -> None:
    """Initialize logging for standalone scripts/workers."""
    global _LOGGING_INITIALIZED
    if _LOGGING_INITIALIZED:
        return

    try:
        logging.config.fileConfig(
            LOGGING_CONFIG_PATH,
            disable_existing_loggers=False,
        )
        logging.getLogger("app").debug("Logging configured from %s", LOGGING_CONFIG_PATH)
    except Exception as exc:  # noqa: BLE001 - keep worker alive on logging issues
        logging.basicConfig(level=logging.INFO)
        logging.getLogger("app").warning(
            "Falling back to basic logging config: %s",
            exc,
        )

    _LOGGING_INITIALIZED = True
