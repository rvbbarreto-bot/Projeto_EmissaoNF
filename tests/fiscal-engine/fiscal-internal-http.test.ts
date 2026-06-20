import { describe, expect, it, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";
import { mockTenantRtcReady } from "./fixtures/mock-tenants";

describe("POST /internal/fiscal/calculate-safe", () => {
  const prev = process.env.FISCAL_INTERNAL_KEY;

  beforeEach(() => {
    process.env.FISCAL_INTERNAL_KEY = "test-key-fiscal";
  });

  afterEach(() => {
    process.env.FISCAL_INTERNAL_KEY = prev;
  });

  it("503 quando FISCAL_INTERNAL_KEY não definido no processo", async () => {
    delete process.env.FISCAL_INTERNAL_KEY;
    const app = createApp();
    const res = await request(app).post("/internal/fiscal/calculate-safe").send({});
    expect(res.status).toBe(503);
  });

  it("401 sem header x-internal-key", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/fiscal/calculate-safe")
      .send({
        input: {
          tenantId: mockTenantRtcReady.tenantId,
          competenceDate: "2026-04-15",
          serviceValue: "100.00"
        },
        policy: mockTenantRtcReady
      });
    expect(res.status).toBe(401);
  });

  it("200 com cálculo RTC quando política e chave corretos", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/fiscal/calculate-safe")
      .set("x-internal-key", "test-key-fiscal")
      .send({
        input: {
          tenantId: mockTenantRtcReady.tenantId,
          competenceDate: "2026-04-15",
          serviceValue: "100.00"
        },
        policy: mockTenantRtcReady
      });
    expect(res.status).toBe(200);
    expect(res.body.resolvedMode).toBe("rtc_declarativo_2026");
    expect(res.body.fallbackApplied).toBe(false);
    expect(res.body.trail?.lines?.some((l: { code: string }) => l.code === "CBS_DECL")).toBe(true);
  });
});
