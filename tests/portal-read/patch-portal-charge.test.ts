import { describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import {
  parsePatchPortalChargeBody,
  patchPortalChargeUseCase
} from "../../src/modules/portal-read/application/patch-portal-charge";
import { patchChargeEditableFields } from "../../src/modules/billing-core/infrastructure/charge-repository";

vi.mock("../../src/modules/billing-core/infrastructure/charge-repository", () => ({
  patchChargeEditableFields: vi.fn()
}));

describe("patch-portal-charge", () => {
  const client = {} as PoolClient;

  it("parsePatchPortalChargeBody rejeita vazio", () => {
    const r = parsePatchPortalChargeBody({});
    expect(r.ok).toBe(false);
  });

  it("parsePatchPortalChargeBody aceita amount", () => {
    const r = parsePatchPortalChargeBody({ amount: 99.5 });
    expect(r.ok).toBe(true);
  });

  it("useCase retorna validation quando parse falha", async () => {
    const out = await patchPortalChargeUseCase(client, "00000000-0000-4000-8000-000000000001", {});
    expect(out.ok).toBe(false);
    if (!out.ok) {
      expect(out.kind).toBe("validation");
    }
  });

  it("useCase mapeia not_found e not_editable", async () => {
    vi.mocked(patchChargeEditableFields).mockResolvedValueOnce({ ok: false, reason: "not_found" });
    let out = await patchPortalChargeUseCase(client, "00000000-0000-4000-8000-000000000001", { amount: 1 });
    expect(out.ok).toBe(false);
    if (!out.ok) {
      expect(out.kind).toBe("not_found");
    }

    vi.mocked(patchChargeEditableFields).mockResolvedValueOnce({ ok: false, reason: "not_editable" });
    out = await patchPortalChargeUseCase(client, "00000000-0000-4000-8000-000000000001", { amount: 1 });
    expect(out.ok).toBe(false);
    if (!out.ok) {
      expect(out.kind).toBe("not_editable");
    }
  });

  it("useCase ok retorna charge", async () => {
    const charge = {
      id: "c",
      tenantId: "t",
      reference: "r",
      idempotencyKey: "i",
      amount: "1",
      dueDate: "2030-01-01",
      canonicalStatus: "emitida" as const,
      provider: null,
      providerChargeId: null,
      metadata: {},
      createdAt: "",
      updatedAt: ""
    };
    vi.mocked(patchChargeEditableFields).mockResolvedValueOnce({ ok: true, charge });
    const out = await patchPortalChargeUseCase(client, "00000000-0000-4000-8000-000000000001", { amount: 2 });
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.charge.id).toBe("c");
    }
  });
});
