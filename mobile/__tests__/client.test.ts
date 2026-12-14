import { ApiError, createClient, errorFromResponse, isAuthError, READ_TIMEOUT_MS } from "@/api/client";

type Call = { url: string; init: RequestInit };

/** A fetch that records calls and answers with the given status, body and headers. */
function fakeFetch(status: number, body: string, headers: Record<string, string> = {}) {
  const calls: Call[] = [];
  const fn = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(body, { status, headers });
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

const ok = (data: unknown) => JSON.stringify({ success: true, message: "ok", data });

describe("createClient", () => {
  it("sends the password as a Bearer header to <origin>/api/v1", async () => {
    const f = fakeFetch(200, ok({ solved: 3 }));
    const client = createClient({ origin: "https://p.vercel.app", token: "s3cret", fetch: f.fetch });
    await expect(client.get("/dsa/stats")).resolves.toEqual({ solved: 3 });
    expect(f.calls[0]!.url).toBe("https://p.vercel.app/api/v1/dsa/stats");
    const headers = f.calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer s3cret");
    expect(f.calls[0]!.init.method).toBe("GET");
    expect(f.calls[0]!.init.body).toBeUndefined();
  });

  it("posts JSON", async () => {
    const f = fakeFetch(200, ok({ grade: "correct" }));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await client.post("/review/cards/C1/grade", { answer: "" });
    const init = f.calls[0]!.init;
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ answer: "" }));
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("posts an empty object when there is no body", async () => {
    const f = fakeFetch(200, ok(null));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await client.post("/stories/3/check/start");
    expect(f.calls[0]!.init.body).toBe("{}");
  });

  it("returns null data as null", async () => {
    const f = fakeFetch(200, ok(null));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await expect(client.get("/x")).resolves.toBeNull();
  });

  it("treats the proxy's 401 as a refused password", async () => {
    const f = fakeFetch(401, "Authentication required", { "WWW-Authenticate": 'Basic realm="Prep", charset="UTF-8"' });
    const client = createClient({ origin: "https://p.vercel.app", token: "old", fetch: f.fetch });
    const err = await client.get("/dsa/stats").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(isAuthError(err)).toBe(true);
  });

  it("tells Vercel Deployment Protection apart from a wrong password", async () => {
    const f = fakeFetch(401, "<!doctype html><html>Vercel</html>");
    const client = createClient({ origin: "https://p-git-x.vercel.app", token: "t", fetch: f.fetch });
    const err = (await client.get("/dsa/stats").catch((e: unknown) => e)) as ApiError;
    expect(err.kind).toBe("protected");
    expect(isAuthError(err)).toBe(false);
  });

  it("shows the API's own message for an error", async () => {
    const f = fakeFetch(404, JSON.stringify({ success: false, message: "Problem not found", data: null }));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await expect(client.get("/dsa/problems/9999")).rejects.toMatchObject({ status: 404, kind: "http", message: "Problem not found" });
  });

  it("fails clearly on a 200 that isn't the envelope", async () => {
    const f = fakeFetch(200, "<html>a login page</html>");
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await expect(client.get("/dsa/stats")).rejects.toMatchObject({ kind: "http", message: expect.stringMatching(/couldn't read/) });
  });

  it("fails on success: false even with HTTP 200", async () => {
    const f = fakeFetch(200, JSON.stringify({ success: false, message: "Nope" }));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await expect(client.get("/x")).rejects.toMatchObject({ message: "Nope" });
  });

  it("turns a network failure into a network error", async () => {
    const fetchFail = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as unknown as typeof fetch;
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: fetchFail });
    await expect(client.get("/x")).rejects.toMatchObject({ kind: "network", status: 0, message: expect.stringMatching(/Can't reach/) });
  });

  it("gives up on a read that takes too long", async () => {
    jest.useFakeTimers();
    try {
      const hanging = jest.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_, reject) => {
            init.signal?.addEventListener("abort", () => {
              const e = new Error("Aborted");
              e.name = "AbortError";
              reject(e);
            });
          }),
      ) as unknown as typeof fetch;
      const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: hanging });
      const pending = client.get("/x").catch((e: unknown) => e);
      jest.advanceTimersByTime(READ_TIMEOUT_MS + 1);
      const err = (await pending) as ApiError;
      expect(err.kind).toBe("network");
      expect(err.message).toMatch(/too long/);
    } finally {
      jest.useRealTimers();
    }
  });

  it("refuses a path without a leading slash", async () => {
    const f = fakeFetch(200, ok(1));
    const client = createClient({ origin: "https://p.vercel.app", token: "t", fetch: f.fetch });
    await expect(client.get("dsa/stats")).rejects.toThrow(/must start with/);
    expect(f.calls).toHaveLength(0);
  });
});

describe("errorFromResponse", () => {
  it("uses plain text that isn't HTML", () => {
    const e = errorFromResponse(503, null, "PREP_TOKEN is not set on this deployment.");
    expect(e.message).toBe("PREP_TOKEN is not set on this deployment.");
    expect(e.kind).toBe("http");
  });

  it("never shows an HTML page as a message", () => {
    expect(errorFromResponse(502, null, "  <html>Bad gateway</html>").message).toBe("The server answered HTTP 502.");
  });

  it("caps long text", () => {
    expect(errorFromResponse(500, null, "x".repeat(1000)).message).toHaveLength(300);
  });

  it("matches the Prep realm with or without quotes", () => {
    expect(errorFromResponse(401, "Basic realm=Prep", "").kind).toBe("auth");
    expect(errorFromResponse(401, 'Basic realm="Other"', "").kind).toBe("protected");
  });
});
