import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

async function buildApp() {
  const mod = await import("../../src/app");
  return mod.createApp();
}

describe("rate limit sensivel", () => {
  afterEach(() => {
    delete process.env.RATE_LIMIT_ENABLED;
    delete process.env.RATE_LIMIT_WINDOW_MS;
    delete process.env.RATE_LIMIT_MAX_AUTH;
    delete process.env.SKIP_DB;
    vi.resetModules();
  });

  it("retorna 429 quando excede limite de auth", async () => {
    process.env.SKIP_DB = "true";
    process.env.RATE_LIMIT_ENABLED = "true";
    process.env.RATE_LIMIT_WINDOW_MS = "60000";
    process.env.RATE_LIMIT_MAX_AUTH = "2";
    const app = await buildApp();

    await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo").expect(200);
    await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo").expect(200);
    await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo").expect(429);
  });

  it("permite desabilitar rate limit no ambiente", async () => {
    process.env.SKIP_DB = "true";
    process.env.RATE_LIMIT_ENABLED = "false";
    process.env.RATE_LIMIT_MAX_AUTH = "1";
    const app = await buildApp();

    await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo").expect(200);
    await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo").expect(200);
  });
});

