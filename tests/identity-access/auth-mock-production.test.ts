import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

describe("POST /v1/auth/token/mock — piloto", () => {
  const prevNode = process.env.NODE_ENV;
  const prevJwt = process.env.JWT_SECRET;
  const prevSkip = process.env.SKIP_DB;

  afterEach(() => {
    process.env.NODE_ENV = prevNode;
    process.env.JWT_SECRET = prevJwt;
    process.env.SKIP_DB = prevSkip;
  });

  it("retorna 404 em NODE_ENV=production (sem token mock em piloto)", async () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "unit-test-jwt-secret-min-32-chars-long!!";
    process.env.SKIP_DB = "true";
    const app = createApp();
    const res = await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("not_found");
  });

  it("fora de producao, com SKIP_DB e demo, emite Bearer", async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "unit-test-jwt-secret-min-32-chars-long!!";
    process.env.SKIP_DB = "true";
    const app = createApp();
    const res = await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo");
    expect(res.status).toBe(200);
    expect(res.body.access_token).toBeTruthy();
    expect(res.body.token_type).toBe("Bearer");
  });
});
