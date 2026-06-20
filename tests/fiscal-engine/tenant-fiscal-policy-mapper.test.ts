import { describe, expect, it } from "vitest";
import { mapAutomacaoTenantRowToPolicy } from "../../src/modules/fiscal-engine/infrastructure/tenant-fiscal-policy-mapper";

describe("mapAutomacaoTenantRowToPolicy", () => {
  it("desliga motor => forceLegacyOnly true", () => {
    const p = mapAutomacaoTenantRowToPolicy({
      tenant_id: "t1",
      fiscal_engine_enabled: false,
      fiscal_force_legacy_only: false
    });
    expect(p.tenantId).toBe("t1");
    expect(p.forceLegacyOnly).toBe(true);
  });

  it("motor ligado e sem kill-switch => forceLegacyOnly false", () => {
    const p = mapAutomacaoTenantRowToPolicy({
      tenant_id: "t2",
      fiscal_engine_enabled: true,
      fiscal_force_legacy_only: false,
      rtc_declarative_effective_from: "2026-01-01",
      rtc_cbs_rate: "0.009",
      rtc_ibs_rate: "0.001"
    });
    expect(p.forceLegacyOnly).toBe(false);
    expect(p.rtcRates).toEqual({ cbsRate: "0.009", ibsRate: "0.001" });
    expect(p.rtcDeclarativeEffectiveFrom).toBe("2026-01-01");
  });

  it("kill-switch força legado mesmo com motor ligado", () => {
    const p = mapAutomacaoTenantRowToPolicy({
      tenant_id: "t3",
      fiscal_engine_enabled: true,
      fiscal_force_legacy_only: true
    });
    expect(p.forceLegacyOnly).toBe(true);
  });

  it("sem taxas completas => rtcRates omitido", () => {
    const p = mapAutomacaoTenantRowToPolicy({
      tenant_id: "t4",
      fiscal_engine_enabled: true,
      fiscal_force_legacy_only: false,
      rtc_cbs_rate: "0.009"
    });
    expect(p.rtcRates).toBeUndefined();
  });
});
