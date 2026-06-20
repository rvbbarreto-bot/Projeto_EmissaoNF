import { describe, expect, it } from "vitest";
import {
  buildProvisionMockPayload,
  resolveCommercialPilotAssisted
} from "../../src/modules/tenant-provisioning/application/build-provision-mock-payload";

describe("resolveCommercialPilotAssisted", () => {
  it("false por omissão ou valor inválido", () => {
    expect(resolveCommercialPilotAssisted(undefined)).toBe(false);
    expect(resolveCommercialPilotAssisted(null)).toBe(false);
    expect(resolveCommercialPilotAssisted({})).toBe(false);
    expect(resolveCommercialPilotAssisted({ commercial_pilot_assisted: false })).toBe(false);
  });

  it("true apenas com flag explícita", () => {
    expect(resolveCommercialPilotAssisted({ commercial_pilot_assisted: true })).toBe(true);
  });
});

describe("buildProvisionMockPayload", () => {
  it("inclui strict_emission_enabled_default alinhado ao piloto", () => {
    const withPilot = buildProvisionMockPayload({
      tenantId: "00000000-0000-4000-8000-000000000001",
      commercialPilotAssisted: true
    });
    expect(withPilot.strict_emission_enabled_default).toBe(true);
    expect(withPilot.tenant_id).toBe("00000000-0000-4000-8000-000000000001");

    const without = buildProvisionMockPayload({
      tenantId: undefined,
      commercialPilotAssisted: false
    });
    expect(without.strict_emission_enabled_default).toBe(false);
  });
});
