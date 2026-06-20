import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { insertAutomacaoTenantPilot } from "../../src/modules/tenant-provisioning/infrastructure/automacao-tenant-insert";

describe("insertAutomacaoTenantPilot", () => {
  it("insere com strict true quando piloto comercial assistido", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ id: "tenant-uuid-1" }] });
    const db: Pick<Pool, "query"> = { query };
    const out = await insertAutomacaoTenantPilot(db, {
      slug: "esc-a",
      nome: "Escritorio A",
      commercialPilotAssisted: true
    });
    expect(out.id).toBe("tenant-uuid-1");
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO automacao.tenants"),
      ["esc-a", "Escritorio A", true, true]
    );
  });

  it("insere com strict false quando não é piloto assistido", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ id: "tenant-uuid-2" }] });
    const db: Pick<Pool, "query"> = { query };
    await insertAutomacaoTenantPilot(db, {
      slug: "esc-b",
      nome: "Escritorio B",
      commercialPilotAssisted: false
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ["esc-b", "Escritorio B", true, false]);
  });
});
