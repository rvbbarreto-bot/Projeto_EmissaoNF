import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { createChargeUseCase } from "../../src/modules/billing-core/application/create-charge";
import { insertCharge } from "../../src/modules/billing-core/infrastructure/charge-repository";

vi.mock("../../src/modules/billing-core/infrastructure/charge-repository", () => ({
  insertCharge: vi.fn()
}));

describe("createChargeUseCase", () => {
  const client = {} as PoolClient;

  beforeEach(() => {
    vi.mocked(insertCharge).mockReset();
  });

  it("VALIDATION_ERROR quando body invalido", async () => {
    await expect(createChargeUseCase(client, {})).rejects.toMatchObject({ message: "VALIDATION_ERROR" });
    expect(insertCharge).not.toHaveBeenCalled();
  });

  it("delega insertCharge com dados validados", async () => {
    vi.mocked(insertCharge).mockResolvedValue({
      charge: {
        id: "c1",
        tenantId: "t",
        reference: "r1",
        idempotencyKey: "idem-12345678",
        amount: "10.00",
        dueDate: "2030-01-01",
        canonicalStatus: "emitida",
        provider: null,
        providerChargeId: null,
        metadata: {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      inserted: true
    });
    const raw = {
      reference: "r1",
      idempotency_key: "idem-12345678",
      amount: 10,
      due_date: "2030-01-01"
    };
    const r = await createChargeUseCase(client, raw);
    expect(r.inserted).toBe(true);
    expect(insertCharge).toHaveBeenCalledWith(client, expect.objectContaining({ reference: "r1" }));
  });
});
