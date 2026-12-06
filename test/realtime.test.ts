import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getRealtimeAccess, REALTIME_TOKEN_TTL_SECONDS, signJwt } from "@/lib/realtime";

const SECRET = "test-jwt-secret";

function decode(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("signJwt", () => {
  it("produces an HS256 token whose signature verifies with the secret", () => {
    const token = signJwt({ role: "authenticated" }, SECRET);
    const [header, body, signature] = token.split(".");
    expect(decode(header)).toEqual({ alg: "HS256", typ: "JWT" });
    expect(decode(body)).toEqual({ role: "authenticated" });
    expect(signature).toBe(createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url"));
  });
});

describe("getRealtimeAccess", () => {
  it("is disabled when Supabase env is missing", () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("SUPABASE_JWT_SECRET", SECRET);
    expect(getRealtimeAccess()).toEqual({ enabled: false });
  });

  it("returns a short-lived authenticated token", () => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co/");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("SUPABASE_JWT_SECRET", SECRET);

    const now = 1_700_000_000_000;
    const access = getRealtimeAccess(now);
    if (!access.enabled) throw new Error("expected enabled");

    expect(access.url).toBe("https://abc.supabase.co");
    expect(access.apiKey).toBe("pk");
    expect(access.expiresAt).toBe(now + REALTIME_TOKEN_TTL_SECONDS * 1000);
    expect(decode(access.token.split(".")[1])).toMatchObject({
      role: "authenticated",
      aud: "authenticated",
      iat: now / 1000,
      exp: now / 1000 + REALTIME_TOKEN_TTL_SECONDS,
    });
  });
});
