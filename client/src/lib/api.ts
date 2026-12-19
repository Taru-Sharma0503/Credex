/**
 * Tiny client for our Express API. Every response has the shape
 * { ok: true, data } or { ok: false, error: { code, message } }; network
 * failures are folded into the same shape so callers handle one type.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

const NETWORK_ERROR = {
  ok: false,
  error: { code: "NETWORK", message: "We couldn't reach our server. Please check your connection or fill in the form yourself." },
} as const;

async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    const body = (await res.json()) as ApiResult<T>;
    return body && typeof body === "object" && "ok" in body ? body : NETWORK_ERROR;
  } catch {
    return NETWORK_ERROR;
  }
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => call<T>(path, { signal });
export const apiPost = <T>(path: string, body: unknown, signal?: AbortSignal) =>
  call<T>(path, { method: "POST", body: JSON.stringify(body), signal });
