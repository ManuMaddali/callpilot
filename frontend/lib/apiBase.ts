const DEFAULT_API_BASE = "/api/v1";
const LOCAL_BACKEND_FALLBACK = "http://127.0.0.1:8000/api/v1";

export function getApiBaseUrl(): string {
  // Support both env var names (some parts of the app historically used different ones).
  const envValue =
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim();
  if (envValue) {
    return envValue.endsWith("/") ? envValue.slice(0, -1) : envValue;
  }

  if (typeof window !== "undefined") {
    if (window.location.port === "3000") {
      return LOCAL_BACKEND_FALLBACK;
    }
    const normalizedOrigin = window.location.origin.replace(/\/$/, "");
    return `${normalizedOrigin}${DEFAULT_API_BASE}`;
  }

  return DEFAULT_API_BASE;
}
