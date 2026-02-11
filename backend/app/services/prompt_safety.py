from __future__ import annotations

import re

MAX_PROMPT_CHARS = 12000
MAX_BUSINESS_FIELD_CHARS = 256
MAX_OWNER_INSTRUCTIONS_CHARS = 2000
MAX_KB_ENTRY_CHARS = 2000
MAX_KB_TITLE_CHARS = 120
MAX_KB_TAGS_CHARS = 120

UNTRUSTED_NOTES_HEADER = "BEGIN BUSINESS NOTES (UNTRUSTED DATA)"
UNTRUSTED_NOTES_FOOTER = "END BUSINESS NOTES"
UNTRUSTED_KB_HEADER = "BEGIN KNOWLEDGE SNIPPETS (UNTRUSTED DATA)"
UNTRUSTED_KB_FOOTER = "END KNOWLEDGE SNIPPETS"

SECRET_PATTERNS = [
    re.compile(r"(?i)\b(password|secret|api[-_ ]?key|token|access[-_ ]?key)\s*[:=]\s*([^\s,;]+)"),
    re.compile(r"\bsk-[A-Za-z0-9]{16,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\b[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b"),
    re.compile(r"-----BEGIN [A-Z ]+ PRIVATE KEY-----[\s\S]+?-----END [A-Z ]+ PRIVATE KEY-----"),
]


def normalize_text(text: str) -> str:
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    cleaned = "".join(ch for ch in cleaned if ch.isprintable() or ch == "\n")
    cleaned = cleaned.replace("```", "`")
    cleaned = cleaned.replace("<", "(").replace(">", ")")
    cleaned = re.sub(r"[ ]{2,}", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def redact_secrets(text: str) -> str:
    redacted = text
    for pattern in SECRET_PATTERNS:
        if pattern.pattern.startswith("(?i)"):
            redacted = pattern.sub(lambda match: f"{match.group(1)}: [REDACTED]", redacted)
        else:
            redacted = pattern.sub("[REDACTED]", redacted)
    return redacted


def clamp_text(text: str, max_len: int) -> str:
    if len(text) <= max_len:
        return text
    return text[: max_len - 13].rstrip() + "...[truncated]"


def sanitize_untrusted_text(text: str, max_len: int) -> str:
    if not text:
        return ""
    normalized = normalize_text(text)
    redacted = redact_secrets(normalized)
    return clamp_text(redacted, max_len)


def sanitize_field(value: object, fallback: str, max_len: int) -> str:
    if value in (None, "", []):
        return fallback
    return sanitize_untrusted_text(str(value), max_len) or fallback


def clamp_prompt(prompt: str) -> str:
    if len(prompt) <= MAX_PROMPT_CHARS:
        return prompt
    return prompt[: MAX_PROMPT_CHARS - 13].rstrip() + "...[truncated]"
