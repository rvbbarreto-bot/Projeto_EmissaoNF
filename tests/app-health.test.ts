import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";

describe("createApp — superficie publica", () => {
  it("GET /health retorna ok", async () => {
    const app = createApp();
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("automacao-cobranca-saas-core");
  });

  it("GET /v1/openapi.json retorna OpenAPI 3", async () => {
    const app = createApp();
    const res = await request(app).get("/v1/openapi.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
  });

  it("handler global devolve JSON em erro propagado", async () => {
    const app = createApp();
    const res = await request(app).get("/v1/auth/me");
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
