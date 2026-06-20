import type { TenantFiscalPolicy } from "../../../src/modules/fiscal-engine/domain/tenant-fiscal-policy";

/** Tenant só legado — rollout conservador */
export const mockTenantLegacyOnly: TenantFiscalPolicy = {
  tenantId: "tenant-legacy-br",
  forceLegacyOnly: true,
  rtcDeclarativeEffectiveFrom: "2026-01-01",
  rtcRates: { cbsRate: "0.009", ibsRate: "0.001" }
};

/** RTC a partir de 2026-01-01 com taxas de calibragem (mock — produção vem de tabela oficial) */
export const mockTenantRtcReady: TenantFiscalPolicy = {
  tenantId: "tenant-rtc-br",
  forceLegacyOnly: false,
  rtcDeclarativeEffectiveFrom: "2026-01-01",
  rtcRates: { cbsRate: "0.009", ibsRate: "0.001" }
};

/** Sem data efetiva → permanece legado até configurar */
export const mockTenantUndecided: TenantFiscalPolicy = {
  tenantId: "tenant-mixed",
  forceLegacyOnly: false,
  rtcRates: { cbsRate: "0.009", ibsRate: "0.001" }
};
