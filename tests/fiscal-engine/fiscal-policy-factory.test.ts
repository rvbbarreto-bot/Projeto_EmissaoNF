import { describe, expect, it } from "vitest";
import {
  resolveFiscalEngineMode,
  resolveIntendedModeIgnoringForceFlag
} from "../../src/modules/fiscal-engine/fiscal-policy-factory";
import {
  mockTenantLegacyOnly,
  mockTenantRtcReady,
  mockTenantUndecided
} from "./fixtures/mock-tenants";

describe("resolveFiscalEngineMode (Factory)", () => {
  it("força legado quando forceLegacyOnly", () => {
    expect(resolveFiscalEngineMode("2026-06-01", mockTenantLegacyOnly)).toBe(
      "legacy_nfse_nacional"
    );
  });

  it("competência anterior à data efetiva permanece legado", () => {
    expect(resolveFiscalEngineMode("2025-12-31", mockTenantRtcReady)).toBe(
      "legacy_nfse_nacional"
    );
  });

  it("competência na ou após data efetiva usa RTC", () => {
    expect(resolveFiscalEngineMode("2026-01-01", mockTenantRtcReady)).toBe(
      "rtc_declarativo_2026"
    );
    expect(resolveFiscalEngineMode("2026-04-15", mockTenantRtcReady)).toBe(
      "rtc_declarativo_2026"
    );
  });

  it("sem rtcDeclarativeEffectiveFrom permanece legado", () => {
    expect(resolveFiscalEngineMode("2026-06-01", mockTenantUndecided)).toBe(
      "legacy_nfse_nacional"
    );
  });
});

describe("resolveIntendedModeIgnoringForceFlag", () => {
  it("ignora forceLegacyOnly para auditoria do modo ‘desejado’", () => {
    expect(
      resolveIntendedModeIgnoringForceFlag("2026-06-01", mockTenantLegacyOnly)
    ).toBe("rtc_declarativo_2026");
  });
});
