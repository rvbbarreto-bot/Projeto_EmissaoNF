import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

describe("POST /v1/portal/auth/token/mock — piloto", () => {
  const prevNode = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = prevNode;
  });

  it("retorna 404 em NODE_ENV=production", async () => {
    process.env.NODE_ENV = "production";
    const app = createApp();
    const res = await request(app).post("/v1/portal/auth/token/mock").send({
      email: "any@example.com",
      tenant_id: "any-tenant"
    });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("not_found");
  });
});
