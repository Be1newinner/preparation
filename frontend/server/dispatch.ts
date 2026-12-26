import { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { PassThrough } from "node:stream";
import { app } from "@server/app";

export interface DispatchResult {
  status: number;
  text: string;
}

/**
 * Runs a request directly through the Express `app` in-process instead of making an HTTP
 * loopback to `https://<VERCEL_URL>/api/v1` or `http://127.0.0.1:9121/api/v1`.
 * Avoids Vercel Deployment Protection blocks, loopback cold starts, and port mismatches.
 */
export function dispatchApiRequest(opts: {
  method: "GET" | "POST" | "PATCH";
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
}): Promise<DispatchResult> {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new IncomingMessage(socket as unknown as Socket);
    req.method = opts.method;
    req.url = `/api/v1${opts.path}`;

    const headers: Record<string, string> = { host: "localhost" };
    for (const [k, v] of Object.entries(opts.headers ?? {})) {
      headers[k.toLowerCase()] = v;
    }

    let payload: Buffer | null = null;
    if (opts.body !== undefined) {
      payload = Buffer.from(JSON.stringify(opts.body), "utf8");
      headers["content-type"] ??= "application/json";
      headers["content-length"] = String(payload.length);
    }
    req.headers = headers;

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    let settled = false;

    const collect = (chunk: unknown, encoding?: BufferEncoding) => {
      if (chunk == null) return;
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
      else if (typeof chunk === "string") chunks.push(Buffer.from(chunk, encoding ?? "utf8"));
      else if (chunk instanceof Uint8Array) chunks.push(Buffer.from(chunk));
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      resolve({
        status: res.statusCode || 200,
        text: Buffer.concat(chunks).toString("utf8"),
      });
    };

    const origWrite = res.write.bind(res);
    res.write = ((chunk: unknown, encodingOrCb?: BufferEncoding | ((err?: Error | null) => void), cb?: (err?: Error | null) => void) => {
      const encoding = typeof encodingOrCb === "string" ? encodingOrCb : undefined;
      collect(chunk, encoding);
      return origWrite(chunk as string, encodingOrCb as BufferEncoding, cb);
    }) as typeof res.write;

    const origEnd = res.end.bind(res);
    res.end = ((chunk?: unknown, encodingOrCb?: BufferEncoding | (() => void), cb?: () => void) => {
      const encoding = typeof encodingOrCb === "string" ? encodingOrCb : undefined;
      collect(chunk, encoding);
      const out = origEnd(chunk as string, encodingOrCb as BufferEncoding, cb);
      finish();
      return out;
    }) as typeof res.end;

    res.on("finish", finish);
    res.on("error", (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
    if (payload) req.push(payload);
    req.push(null);
  });
}
