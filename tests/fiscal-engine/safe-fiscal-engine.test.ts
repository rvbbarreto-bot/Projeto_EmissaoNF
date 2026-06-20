import { describe, expect, it, vi } from "vitest";
import { SafeFiscalEngine } from "../../src/modules/fiscal-engine/safe-fiscal-engine";
import { TaxEngine } from "../../src/modules/fiscal-engine/tax-engine";
import type { TaxCalculationStrategy } from "../../src/modules/fiscal-engine/strategies/tax-calculation-strategy";
import { noopFiscalLogger } from "../../src/modules/fiscal-engine/fiscal-logger";
import {
  mockTenantLegacyOnly,
  mockTenantRtcReady,
  mockTenantUndecided
} from "./fixtures/mock-tenants";

const baseInput = {
  tenantId: "tenant-rtc-br",
  competenceDate: "2026-04-15",
  serviceValue: "100.00" as const
};

describe("SafeFiscalEngine — anti-quebra", () => {
  it("RTC bem-sucedido não aplica fallback", () => {
    const safe = new SafeFiscalEngine();
    const r = safe.calculateSafe(baseInput, mockTenantRtcReady);
    expect(r.fallbackApplied).toBe(false);
    expect(r.resolvedMode).toBe("rtc_declarativo_2026");
    expect(r.trail.lines.some((l) => l.code === "CBS_DECL")).toBe(true);
  });

  it("sem rtcRates faz fallback para legado com motivo", () => {
    const policy = { ...mockTenantRtcReady, rtcRates: undefined };
    const safe = new SafeFiscalEngine();
    const r = safe.calculateSafe(baseInput, policy);
    expect(r.fallbackApplied).toBe(true);
    expect(r.fallbackReason).toBe("RTC_RATES_MISSING");
    expect(r.resolvedMode).toBe("legacy_nfse_nacional");
    expect(r.trail.strategyId).toBe("legacy_nfse_nacional");
  });

  it("forceLegacyOnly mantém legado e marca auditoria quando intenção era RTC", () => {
    const safe = new SafeFiscalEngine();
    const r = safe.calculateSafe(
      { ...baseInput, tenantId: mockTenantLegacyOnly.tenantId },
      mockTenantLegacyOnly
    );
    expect(r.resolvedMode).toBe("legacy_nfse_nacional");
    expect(r.intendedMode).toBe("rtc_declarativo_2026");
    expect(r.fallbackApplied).toBe(true);
    expect(r.fallbackReason).toBe("FORCE_LEGACY_ONLY");
  });

  it("exceção no motor RTC cai para legado e registra erro", () => {
    const throwingRtc: TaxCalculationStrategy = {
      id: "rtc_declarativo_2026",
      calculate: () => {
        throw new Error("SIMULATED_RTC_FAILURE");
      }
    };
    const throwingEngine = new TaxEngine({
      rtc_declarativo_2026: throwingRtc
    });
    const warn = vi.fn();
    const err = vi.fn();
    const safe = new SafeFiscalEngine(throwingEngine, { warn, error: err });
    const r = safe.calculateSafe(baseInput, mockTenantRtcReady);
    expect(r.fallbackApplied).toBe(true);
    expect(r.fallbackReason).toBe("RTC_ENGINE_EXCEPTION");
    expect(r.errorDetail).toBe("SIMULATED_RTC_FAILURE");
    expect(r.trail.strategyId).toBe("legacy_nfse_nacional");
    expect(err).toHaveBeenCalled();
  });

  it("tenant mismatch lança (segurança)", () => {
    const safe = new SafeFiscalEngine(new TaxEngine(), noopFiscalLogger);
    expect(() =>
      safe.calculateSafe({ ...baseInput, tenantId: "outro" }, mockTenantRtcReady)
    ).toThrow("TENANT_MISMATCH");
  });
});
