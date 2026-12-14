import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { canExposeErrors, hasValidPrepToken, lockMissing } from "@/lib/auth";
import { dispatchApiRequest } from "@server/dispatch";
import { errorHandler } from "@server/middlewares/errorHandler";

describe("auth & production error visibility", () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("verifies Bearer and Basic PREP_TOKEN headers", () => {
    expect(hasValidPrepToken("Bearer secret-123", "secret-123")).toBe(true);
    expect(hasValidPrepToken(`Basic ${Buffer.from("vijay:secret-123").toString("base64")}`, "secret-123")).toBe(true);
    expect(hasValidPrepToken("Bearer wrong", "secret-123")).toBe(false);
    expect(hasValidPrepToken(null, "secret-123")).toBe(false);
    expect(hasValidPrepToken("Bearer secret-123", undefined)).toBe(false);
  });

  it("keeps the hosted app locked when PREP_TOKEN is missing", () => {
    expect(lockMissing({ VERCEL: "1" })).toBe(true);
    expect(lockMissing({ VERCEL: "1", PREP_TOKEN: "" })).toBe(true);
    expect(lockMissing({ VERCEL: "1", PREP_TOKEN: "secret-123" })).toBe(false);
    expect(lockMissing({})).toBe(false);
  });

  it("exposes errors in production only when authenticated with PREP_TOKEN", () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    process.env.PREP_TOKEN = "secret-123";

    expect(canExposeErrors(null)).toBe(false);
    expect(canExposeErrors("Bearer wrong")).toBe(false);
    expect(canExposeErrors("Bearer secret-123")).toBe(true);
    expect(canExposeErrors(`Basic ${Buffer.from("user:secret-123").toString("base64")}`)).toBe(true);
  });

  it("hides 500 details in production when unauthenticated and reveals message + stack after login", async () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    process.env.PREP_TOKEN = "secret-123";

    const testApp = express();
    testApp.get("/boom", () => {
      throw new Error("DB password or pool failure");
    });
    testApp.use(errorHandler);

    const anon = await request(testApp).get("/boom");
    expect(anon.status).toBe(500);
    expect(anon.body.message).toBe("Internal Server Error");
    expect(anon.body.stack).toBeUndefined();

    const authed = await request(testApp)
      .get("/boom")
      .set("Authorization", "Bearer secret-123");
    expect(authed.status).toBe(500);
    expect(authed.body.message).toContain("DB password or pool failure");
    expect(authed.body.stack).toContain("Error: DB password or pool failure");
  });

  it("dispatches API requests directly in-process to Express", async () => {
    const res = await dispatchApiRequest({
      method: "GET",
      path: "/does-not-exist",
    });
    expect(res.status).toBe(404);
    expect(JSON.parse(res.text)).toEqual({
      success: false,
      message: "Cannot GET /api/v1/does-not-exist",
    });
  });
});
