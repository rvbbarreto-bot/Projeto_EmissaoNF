import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken, verifyAccessToken } from "../../src/modules/identity-access/application/jwt-service";

describe("jwt-service", () => {
  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", "unit-test-jwt-secret-min-32-chars-long!!");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("emite e valida access token com claims", () => {
    const token = signAccessToken({
      sub: "user-1",
      tid: "tenant-uuid-00000000-0000-4000-8000-000000000001",
      roles: ["owner", "finance"]
    });
    const claims = verifyAccessToken(token);
    expect(claims.sub).toBe("user-1");
    expect(claims.tid).toBe("tenant-uuid-00000000-0000-4000-8000-000000000001");
    expect(claims.roles).toEqual(["owner", "finance"]);
  });

  it("signAccessToken falha sem JWT_SECRET", () => {
    vi.stubEnv("JWT_SECRET", "");
    expect(() => signAccessToken({ sub: "a", tid: "b", roles: ["owner"] })).toThrow("JWT_SECRET");
  });

  it("verifyAccessToken rejeita token invalido", () => {
    expect(() => verifyAccessToken("not-a-jwt")).toThrow();
  });
});
