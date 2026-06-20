import { describe, expect, it } from "vitest";
import { TaxEngine } from "../../src/modules/fiscal-engine/tax-engine";

describe("TaxEngine", () => {
  const engine = new TaxEngine();

  it("rejeita tenant divergente na configuração", () => {
    expect(() =>
      engine.calculate(
        {
          tenantId: "a",
          mode: "legacy_nfse_nacional",
          competenceDate: "2026-04-15",
          serviceValue: "1.02"
        },
        { tenantId: "b", defaultMode: "legacy_nfse_nacional" }
      )
    ).toThrow("TENANT_MISMATCH");
  });

  it("modo legado retorna trilha sem IBS/CBS", () => {
    const trail = engine.calculate(
      {
        tenantId: "t1",
        mode: "legacy_nfse_nacional",
        competenceDate: "2026-04-15",
        serviceValue: "1.02"
      },
      { tenantId: "t1", defaultMode: "legacy_nfse_nacional" }
    );
    expect(trail.strategyId).toBe("legacy_nfse_nacional");
    expect(trail.lines.some((l) => l.code === "ISSQN_MUN")).toBe(true);
    expect(trail.warnings.length).toBeGreaterThan(0);
  });

  it("modo RTC declarativo calcula CBS e IBS com taxas do tenant", () => {
    const trail = engine.calculate(
      {
        tenantId: "t1",
        mode: "rtc_declarativo_2026",
        competenceDate: "2026-04-15",
        serviceValue: "1.02"
      },
      {
        tenantId: "t1",
        defaultMode: "rtc_declarativo_2026",
        rtcRates: { cbsRate: "0.009", ibsRate: "0.001" }
      }
    );
    const cbs = trail.lines.find((l) => l.code === "CBS_DECL");
    const ibs = trail.lines.find((l) => l.code === "IBS_DECL");
    expect(cbs?.amount).toBe("0.01");
    expect(ibs?.amount).toBe("0.00");
  });

  it("exige rtcRates para modo RTC", () => {
    expect(() =>
      engine.calculate(
        {
          tenantId: "t1",
          mode: "rtc_declarativo_2026",
          competenceDate: "2026-04-15",
          serviceValue: "100.00"
        },
        { tenantId: "t1", defaultMode: "rtc_declarativo_2026" }
      )
    ).toThrow("RTC_RATES_REQUIRED");
  });
});
