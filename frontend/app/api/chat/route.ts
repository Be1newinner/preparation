/**
 * Relays the "Ask Claude" panel's message to the backend (POST /chat/stream) and streams its
 * server-sent events back. Closing the panel aborts the request, which stops the CLI run.
 */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:9120/api/v1";

export async function POST(request: Request) {
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      signal: request.signal,
      cache: "no-store",
    });
  } catch {
    const message = `Backend not reachable at ${API_URL}. Is \`pnpm dev\` running?`;
    return new Response(`data: ${JSON.stringify({ type: "error", message })}\n\n`, {
      headers: { "Content-Type": "text/event-stream" },
    });
  }
  if (!upstream.ok || !upstream.body) {
    const body = await upstream.json().catch(() => null);
    const message = body?.message ?? `HTTP ${upstream.status}`;
    return new Response(`data: ${JSON.stringify({ type: "error", message })}\n\n`, {
      headers: { "Content-Type": "text/event-stream" },
    });
  }
  return new Response(upstream.body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
