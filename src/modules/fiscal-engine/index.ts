export type { FiscalEngineInput, FiscalEngineMode, CompetenceIsoDate } from "./domain/types";
export type { FiscalAuditTrail, FiscalLine } from "./domain/fiscal-result";
export type { SafeFiscalCalculationResult } from "./domain/fiscal-safe-result";
export type { TenantFiscalPolicy } from "./domain/tenant-fiscal-policy";
export { tenantFiscalPolicySchema, parseTenantFiscalPolicy } from "./domain/tenant-fiscal-policy";
export { TaxEngine, type TenantFiscalConfig } from "./tax-engine";
export { resolveFiscalEngineMode, resolveIntendedModeIgnoringForceFlag } from "./fiscal-policy-factory";
export { SafeFiscalEngine } from "./safe-fiscal-engine";
export type { FiscalStructuredLogger } from "./fiscal-logger";
export { consoleFiscalLogger, noopFiscalLogger } from "./fiscal-logger";
export type { TaxCalculationStrategy } from "./strategies/tax-calculation-strategy";
export { LegacyNfseNationalStrategy } from "./strategies/legacy-nfse-national-strategy";
export { RtcDeclarative2026Strategy } from "./strategies/rtc-declarative-2026-strategy";
export {
  mapAutomacaoTenantRowToPolicy,
  type AutomacaoTenantFiscalRow
} from "./infrastructure/tenant-fiscal-policy-mapper";
