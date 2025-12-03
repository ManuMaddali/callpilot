import { useMemo } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

function getAuthToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem("lag_token");
}

type ParsedBody = {
  detail?: string;
  [key: string]: unknown;
};

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  const headers = new Headers(init.headers || {});

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const rawBody = await response.text();

  if (!response.ok) {
    let parsed: unknown = null;
    if (rawBody) {
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        parsed = rawBody;
      }
    }
    const detail =
      typeof parsed === "object" && parsed !== null && "detail" in parsed
        ? (parsed as ParsedBody).detail
        : undefined;
    const message = detail || response.statusText || "Request failed";
    throw new ApiError(message, response.status, parsed);
  }

  if (!rawBody) {
    return undefined as T;
  }

  try {
    return JSON.parse(rawBody) as T;
  } catch {
    return rawBody as unknown as T;
  }
}

export function useApi() {
  return useMemo(
    () => ({
      get: <T,>(path: string) => request<T>(path),
      post: <T,>(path: string, body?: unknown) =>
        request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
      postForm: <T,>(path: string, formData: FormData) => request<T>(path, { method: "POST", body: formData }),
      patch: <T,>(path: string, body?: unknown) =>
        request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
      put: <T,>(path: string, body?: unknown) =>
        request<T>(path, { method: "PUT", body: body ? JSON.stringify(body) : undefined }),
      del: <T,>(path: string) => request<T>(path, { method: "DELETE" }),
    }),
    []
  );
}

export type ApiClient = ReturnType<typeof useApi>;

