import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("pool", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    vi.resetModules();
  });

  afterEach(() => {
    vi.resetModules();
    delete process.env.DATABASE_URL;
  });

  it("getPool lanca sem DATABASE_URL", async () => {
    const { getPool } = await import("../../src/platform/persistence/pool");
    expect(() => getPool()).toThrow("DATABASE_URL");
  });

  it("closePool nao falha quando pool ainda nao existe", async () => {
    const { closePool } = await import("../../src/platform/persistence/pool");
    await expect(closePool()).resolves.toBeUndefined();
  });
});
