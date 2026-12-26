export interface HttpRequest {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  /** Makes a POST or PATCH safe to retry, if the vendor supports it. */
  idempotencyKey?: string;
}

export interface HttpResponse {
  status: number;
  /** Lower-case names. */
  headers: Record<string, string>;
  body: unknown;
}

/** The real one wraps fetch(). It must stop when the signal aborts. */
export type Transport = (request: HttpRequest, signal: AbortSignal) => Promise<HttpResponse>;

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Vendor answered ${status}`);
    this.status = status;
  }
}
