import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { processPendingWebhooksForTenant } from "../../src/modules/inbox/application/process-webhook-inbox";
import {
  listPendingWebhookInbox,
  markWebhookInboxDead,
  markWebhookInboxProcessed
} from "../../src/modules/inbox/infrastructure/webhook-inbox-repository";
import { updateChargeCanonicalStatus } from "../../src/modules/billing-core/infrastructure/charge-repository";

vi.mock("../../src/platform/persistence/with-tenant-transaction", () => ({
  withTenantTransaction: vi.fn(async (_tid: string, fn: (c: PoolClient) => Promise<unknown>) => {
    return fn({} as PoolClient);
  })
}));

vi.mock("../../src/modules/inbox/infrastructure/webhook-inbox-repository", () => ({
  listPendingWebhookInbox: vi.fn(),
  markWebhookInboxDead: vi.fn(),
  markWebhookInboxProcessed: vi.fn()
}));

vi.mock("../../src/modules/billing-core/infrastructure/charge-repository", () => ({
  updateChargeCanonicalStatus: vi.fn()
}));

describe("processPendingWebhooksForTenant", () => {
  beforeEach(() => {
    vi.mocked(listPendingWebhookInbox).mockReset();
    vi.mocked(markWebhookInboxDead).mockReset();
    vi.mocked(markWebhookInboxProcessed).mockReset();
    vi.mocked(updateChargeCanonicalStatus).mockReset();
  });

  it("fila vazia retorna zeros", async () => {
    vi.mocked(listPendingWebhookInbox).mockResolvedValueOnce([]);
    const r = await processPendingWebhooksForTenant("00000000-0000-4000-8000-000000000001", 10);
    expect(r).toEqual({
      scanned: 0,
      updated: 0,
      dead: 0,
      dead_parse: 0,
      dead_not_found: 0,
      dead_illegal_transition: 0
    });
  });

  it("payload invalido marca dead_parse", async () => {
    vi.mocked(listPendingWebhookInbox).mockResolvedValueOnce([
      { id: "w1", payload: { not: "valid" } }
    ] as never);
    const r = await processPendingWebhooksForTenant("00000000-0000-4000-8000-000000000001", 10);
    expect(r.dead_parse).toBe(1);
    expect(r.dead).toBe(1);
    expect(markWebhookInboxDead).toHaveBeenCalled();
  });

  it("transicao ilegal incrementa dead_illegal_transition", async () => {
    vi.mocked(listPendingWebhookInbox).mockResolvedValueOnce([
      {
        id: "w2",
        payload: {
          reference: "r-x",
          canonical_status: "paga",
          provider_charge_id: "p1"
        }
      }
    ] as never);
    vi.mocked(updateChargeCanonicalStatus).mockResolvedValueOnce({
      ok: false,
      reason: "illegal_transition",
      from: "emitida",
      to: "paga"
    });
    const r = await processPendingWebhooksForTenant("00000000-0000-4000-8000-000000000001", 10);
    expect(r.dead_illegal_transition).toBe(1);
    expect(markWebhookInboxDead).toHaveBeenCalled();
  });

  it("cobranca nao encontrada marca NO_MATCHING_CHARGE", async () => {
    vi.mocked(listPendingWebhookInbox).mockResolvedValueOnce([
      {
        id: "w3",
        payload: {
          reference: "missing",
          canonical_status: "paga",
          provider_charge_id: "p1"
        }
      }
    ] as never);
    vi.mocked(updateChargeCanonicalStatus).mockResolvedValueOnce({ ok: false, reason: "not_found" });
    const r = await processPendingWebhooksForTenant("00000000-0000-4000-8000-000000000001", 10);
    expect(r.dead_not_found).toBe(1);
  });

  it("sucesso chama markWebhookInboxProcessed", async () => {
    vi.mocked(listPendingWebhookInbox).mockResolvedValueOnce([
      {
        id: "w4",
        payload: {
          reference: "ok-ref",
          canonical_status: "paga",
          provider_charge_id: "p1"
        }
      }
    ] as never);
    vi.mocked(updateChargeCanonicalStatus).mockResolvedValueOnce({ ok: true });
    const r = await processPendingWebhooksForTenant("00000000-0000-4000-8000-000000000001", 10);
    expect(r.updated).toBe(1);
    expect(markWebhookInboxProcessed).toHaveBeenCalledWith(expect.anything(), "w4");
  });
});
