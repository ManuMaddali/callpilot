from __future__ import annotations

import os
import time
from datetime import datetime
from typing import Any, List, Optional


class ConversationTranscriptRecorder:
    def __init__(self, call_id: str, base_dir: str = "logs/conversations") -> None:
        self.call_id = call_id
        self._items: List[dict[str, Any]] = []
        self._file: Optional[Any] = None
        self._last_agent_text: Optional[str] = None
        self._last_agent_ts: Optional[float] = None
        try:
            os.makedirs(base_dir, exist_ok=True)
            timestamp = datetime.now().strftime("%Y-%m-%d__%H%M%S")
            filename = f"{timestamp}__call_{call_id}.log"
            path = os.path.join(base_dir, filename)
            self._file = open(path, "a", encoding="utf-8")
        except Exception:
            self._file = None

    def add_line(self, role: str, text: str) -> None:
        if role not in {"CALLER", "AGENT"}:
            return
        cleaned = " ".join(str(text or "").split()).strip()
        if not cleaned:
            return
        if role == "AGENT":
            now = time.time()
            if (
                self._last_agent_text == cleaned
                and self._last_agent_ts is not None
                and (now - self._last_agent_ts) <= 5
            ):
                return
            self._last_agent_text = cleaned
            self._last_agent_ts = now
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        line = f"[{ts}] {role}: {cleaned}\n"
        try:
            if self._file is not None:
                self._file.write(line)
                self._file.flush()
        except Exception:
            pass
        self._items.append({"ts": ts, "role": role, "text": cleaned})

    def items(self) -> list[dict]:
        return list(self._items)

    def close(self) -> None:
        try:
            if self._file is not None:
                self._file.close()
        except Exception:
            pass
