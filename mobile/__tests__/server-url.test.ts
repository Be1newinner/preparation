import Constants from "expo-constants";
import { apiBase, configuredSiteUrl, normalizeServerUrl } from "@/lib/server-url";

const origin = (input: string) => {
  const r = normalizeServerUrl(input);
  return r.ok ? r.origin : `error: ${r.error}`;
};

describe("normalizeServerUrl", () => {
  it("adds https to a bare host", () => {
    expect(origin("my-prep.vercel.app")).toBe("https://my-prep.vercel.app");
  });

  it("keeps only the origin of a pasted URL", () => {
    expect(origin("  https://my-prep.vercel.app/ ")).toBe("https://my-prep.vercel.app");
    expect(origin("https://my-prep.vercel.app/api/v1")).toBe("https://my-prep.vercel.app");
    expect(origin("https://My-Prep.Vercel.App/today?x=1#y")).toBe("https://my-prep.vercel.app");
  });

  it("keeps a port", () => {
    expect(origin("http://192.168.1.20:9121")).toBe("http://192.168.1.20:9121");
  });

  it("allows plain http only for local addresses", () => {
    expect(origin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(origin("http://10.0.0.5")).toBe("http://10.0.0.5");
    expect(origin("http://172.20.1.1")).toBe("http://172.20.1.1");
    expect(origin("http://laptop.local:9121")).toBe("http://laptop.local:9121");
    expect(origin("http://my-prep.vercel.app")).toMatch(/^error: Use https/);
    expect(origin("http://172.32.0.1")).toMatch(/^error: Use https/);
  });

  it("rejects empty input, other schemes and junk", () => {
    expect(origin("")).toMatch(/^error: Enter the address/);
    expect(origin("   ")).toMatch(/^error: Enter the address/);
    expect(origin("ftp://example.com")).toMatch(/^error: Use an https/);
    expect(origin("javascript://alert(1)")).toMatch(/^error/);
    expect(origin("not a url")).toMatch(/^error/);
    expect(origin("https://")).toMatch(/^error/);
  });

  it("refuses a password inside the address", () => {
    expect(origin("https://user:secret@my-prep.vercel.app")).toMatch(/^error: Leave the password out/);
  });
});

test("apiBase", () => {
  expect(apiBase("https://x.vercel.app")).toBe("https://x.vercel.app/api/v1");
});

describe("configuredSiteUrl", () => {
  const prevEnv = process.env.EXPO_PUBLIC_SITE_URL;
  const testConstants = Constants as unknown as { __rawManifest_TEST: unknown };
  const prevManifest = testConstants.__rawManifest_TEST;

  afterEach(() => {
    if (prevEnv === undefined) delete process.env.EXPO_PUBLIC_SITE_URL;
    else process.env.EXPO_PUBLIC_SITE_URL = prevEnv;
    testConstants.__rawManifest_TEST = prevManifest;
  });

  it("returns empty string when nothing is configured", () => {
    delete process.env.EXPO_PUBLIC_SITE_URL;
    testConstants.__rawManifest_TEST = { extra: { apiBaseUrl: "" } };
    expect(configuredSiteUrl()).toBe("");
  });

  it("prefers EXPO_PUBLIC_SITE_URL from .env", () => {
    process.env.EXPO_PUBLIC_SITE_URL = "  preparation-roan-one.vercel.app  ";
    testConstants.__rawManifest_TEST = { extra: { apiBaseUrl: "other.vercel.app" } };
    expect(configuredSiteUrl()).toBe("preparation-roan-one.vercel.app");
  });

  it("falls back to expoConfig.extra.apiBaseUrl", () => {
    delete process.env.EXPO_PUBLIC_SITE_URL;
    testConstants.__rawManifest_TEST = { extra: { apiBaseUrl: "  my-prep.vercel.app " } };
    expect(configuredSiteUrl()).toBe("my-prep.vercel.app");
  });
});
