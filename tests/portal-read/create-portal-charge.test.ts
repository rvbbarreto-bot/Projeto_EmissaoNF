import { describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { createPortalChargeUseCase } from "../../src/modules/portal-read/application/create-portal-charge";
import { insertCharge } from "../../src/modules/billing-core/infrastructure/charge-repository";

vi.mock("../../src/modules/billing-core/infrastructure/charge-repository", () => ({
  insertCharge: vi.fn()
}));

const validBody = {
  reference: "ref-p",
  idempotency_key: "idem-12345678",
  amount: 15,
  due_date: "2030-06-01"
};

const chargeRow = {
  id: "c1",
  tenantId: "t",
  reference: "ref-p",
  idempotencyKey: "idem-12345678",
  amount: "15.00",
  dueDate: "2030-06-01",
  canonicalStatus: "emitida" as const,
  provider: null,
  providerChargeId: null,
  metadata: {},
  createdAt: "",
  updatedAt: ""
};

describe("createPortalChargeUseCase", () => {
  it("VALIDATION_ERROR quando Zod falha", async () => {
    await expect(createPortalChargeUseCase({} as PoolClient, "tenant-x", {})).rejects.toMatchObject({
      message: "VALIDATION_ERROR"
    });
  });

  it("PORTAL_CLIENTE_NOT_FOUND quando cliente inexistente", async () => {
    const clienteId = "44444444-4444-4444-8444-444444444444";
    const query = vi.fn().mockResolvedValue({ rowCount: 0 });
    const client = { query } as unknown as PoolClient;
    await expect(
      createPortalChargeUseCase(client, "tenant-x", { ...validBody, portal_cliente_id: clienteId })
    ).rejects.toThrow("PORTAL_CLIENTE_NOT_FOUND");
  });

  it("insere cobranca quando portal_cliente_id valido", async () => {
    const clienteId = "55555555-5555-4555-8555-555555555555";
    const query = vi.fn().mockResolvedValue({ rowCount: 1 });
    vi.mocked(insertCharge).mockResolvedValue({ charge: chargeRow, inserted: true });
    const client = { query } as unknown as PoolClient;
    const r = await createPortalChargeUseCase(client, "tenant-x", { ...validBody, portal_cliente_id: clienteId });
    expect(r.inserted).toBe(true);
    expect(insertCharge).toHaveBeenCalled();
    const meta = vi.mocked(insertCharge).mock.calls[0][1].metadata as Record<string, unknown>;
    expect(meta.portal_cliente_id).toBe(clienteId);
  });

  it("sem portal_cliente_id nao consulta cliente", async () => {
    const query = vi.fn();
    vi.mocked(insertCharge).mockResolvedValue({ charge: chargeRow, inserted: true });
    const client = { query } as unknown as PoolClient;
    await createPortalChargeUseCase(client, "tenant-x", validBody);
    expect(query).not.toHaveBeenCalled();
    expect(insertCharge).toHaveBeenCalled();
  });
});
