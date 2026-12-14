import { verifyCredentials } from "@/auth/session";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
}));

const respond = (status: number, body: string, headers: Record<string, string> = {}) =>
  jest.fn(async () => new Response(body, { status, headers })) as unknown as typeof fetch;

describe("verifyCredentials", () => {
  it("accepts a working address and password", async () => {
    const fetch = respond(200, JSON.stringify({ success: true, data: {} }));
    const r = await verifyCredentials("p.vercel.app/", "  tok  ", fetch);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.origin).toBe("https://p.vercel.app");
    const [url, init] = (fetch as unknown as jest.Mock).mock.calls[0];
    expect(url).toBe("https://p.vercel.app/api/v1/dsa/stats");
    expect(init.headers.Authorization).toBe("Bearer tok");
  });

  it("checks the address before sending anything", async () => {
    const fetch = respond(200, "");
    const r = await verifyCredentials("http://p.vercel.app", "tok", fetch);
    expect(r.ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("needs a password", async () => {
    const fetch = respond(200, "");
    const r = await verifyCredentials("p.vercel.app", "   ", fetch);
    expect(r).toEqual({ ok: false, error: "Enter your Prep password." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says when the password is wrong", async () => {
    const fetch = respond(401, "Authentication required", { "WWW-Authenticate": 'Basic realm="Prep"' });
    const r = await verifyCredentials("p.vercel.app", "wrong", fetch);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not accepted/);
  });

  it("says when the address has no Prep API", async () => {
    const fetch = respond(404, "<html>404</html>");
    const r = await verifyCredentials("example.com", "tok", fetch);
    expect(r).toEqual({ ok: false, error: "No Prep API at that address. Check the address." });
  });
});
