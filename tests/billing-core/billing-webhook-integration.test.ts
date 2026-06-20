import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BILLING_WEBHOOK_EVENTS,
  sendBillingWebhookEvent
} from "../../src/modules/billing-core/application/billing-webhook-integration";

describe("sendBillingWebhookEvent", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.BILLING_WEBHOOK_URL;
    delete process.env.BILLING_WEBHOOK_SECRET;
    delete process.env.BILLING_WEBHOOK_TIMEOUT_MS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns url_not_configured when BILLING_WEBHOOK_URL is unset", async () => {
    const result = await sendBillingWebhookEvent(BILLING_WEBHOOK_EVENTS.chargeCreated, { id: "1" });
    expect(result).toEqual({ ok: false, reason: "url_not_configured" });
  });

  it("POSTs envelope JSON and returns ok on 2xx", async () => {
    process.env.BILLING_WEBHOOK_URL = "https://billing.example/hook";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '{"received":true}'
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await sendBillingWebhookEvent(
      BILLING_WEBHOOK_EVENTS.chargeStatusChanged,
      { reference: "REF-1", canonical_status: "paga" },
      { idempotencyKey: "idem-abc" }
    );

    expect(result.ok && result.statusCode).toBe(202);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://billing.example/hook");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers["Idempotency-Key"]).toBe("idem-abc");
    const body = JSON.parse(init.body as string);
    expect(body.event).toBe("charge.status_changed");
    expect(body.data).toEqual({ reference: "REF-1", canonical_status: "paga" });
    expect(typeof body.sent_at).toBe("string");
  });

  it("adds x-billing-signature when BILLING_WEBHOOK_SECRET is set", async () => {
    process.env.BILLING_WEBHOOK_URL = "https://billing.example/hook";
    process.env.BILLING_WEBHOOK_SECRET = "test-secret";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => ""
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await sendBillingWebhookEvent(BILLING_WEBHOOK_EVENTS.chargeCreated, { x: 1 });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    const rawBody = init.body as string;
    expect(headers["x-billing-signature"]).toMatch(/^sha256=[a-f0-9]{64}$/);

    const { createHmac } = await import("node:crypto");
    const expected = `sha256=${createHmac("sha256", "test-secret").update(rawBody, "utf8").digest("hex")}`;
    expect(headers["x-billing-signature"]).toBe(expected);
  });

  it("returns http_error on non-2xx", async () => {
    process.env.BILLING_WEBHOOK_URL = "https://billing.example/hook";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => "unavailable"
    }) as unknown as typeof fetch;

    const result = await sendBillingWebhookEvent(BILLING_WEBHOOK_EVENTS.chargeCreated, {});
    expect(result).toEqual({
      ok: false,
      reason: "http_error",
      statusCode: 503,
      rawBody: "unavailable"
    });
  });
});
