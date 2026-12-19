/**
 * Every endpoint answers with one of these two shapes, so the client
 * can handle responses uniformly.
 */
export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = {
  ok: false;
  error: { code: string; message: string; details?: unknown };
};

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });
