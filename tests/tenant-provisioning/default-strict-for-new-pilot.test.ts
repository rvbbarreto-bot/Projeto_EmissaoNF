import { describe, expect, it } from "vitest";
import { defaultStrictEmissionForNewAutomacaoTenant } from "../../src/modules/tenant-provisioning/application/default-strict-for-new-pilot";

describe("defaultStrictEmissionForNewAutomacaoTenant (RD-01)", () => {
  it("retorna true apenas para piloto comercial assistido", () => {
    expect(defaultStrictEmissionForNewAutomacaoTenant({ commercialPilotAssisted: true })).toBe(true);
    expect(defaultStrictEmissionForNewAutomacaoTenant({ commercialPilotAssisted: false })).toBe(false);
  });
});
