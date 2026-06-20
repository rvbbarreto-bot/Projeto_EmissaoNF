import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertProductionEnvOrThrow } from "../../src/platform/boot/validate-production-env";

const KEYS = ["NODE_ENV", "JWT_SECRET", "DATABASE_URL", "WEBHOOK_INBOX_SECRET"] as const;
let snapshot: Record<string, string | undefined> = {};

describe("assertProductionEnvOrThrow", () => {
  beforeEach(() => {
    snapshot = {};
    for (const k of KEYS) {
      snapshot[k] = process.env[k];
    }
  });

  afterEach(() => {
    for (const k of KEYS) {
      const v = snapshot[k];
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
  });

  it("nao faz nada fora de production", () => {
    process.env.NODE_ENV = "test";
    delete process.env.JWT_SECRET;
    expect(() => assertProductionEnvOrThrow()).not.toThrow();
  });

  it("em production exige JWT_SECRET, DATABASE_URL e WEBHOOK_INBOX_SECRET", () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "s";
    process.env.DATABASE_URL = "postgres://x";
    process.env.WEBHOOK_INBOX_SECRET = "wh";
    expect(() => assertProductionEnvOrThrow()).not.toThrow();
  });

  it("em production falta JWT_SECRET", () => {
    process.env.NODE_ENV = "production";
    delete process.env.JWT_SECRET;
    process.env.DATABASE_URL = "postgres://x";
    process.env.WEBHOOK_INBOX_SECRET = "wh";
    expect(() => assertProductionEnvOrThrow()).toThrow(/JWT_SECRET/);
  });

  it("em production falta WEBHOOK_INBOX_SECRET", () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "s";
    process.env.DATABASE_URL = "postgres://x";
    delete process.env.WEBHOOK_INBOX_SECRET;
    expect(() => assertProductionEnvOrThrow()).toThrow(/WEBHOOK_INBOX_SECRET/);
  });
});
