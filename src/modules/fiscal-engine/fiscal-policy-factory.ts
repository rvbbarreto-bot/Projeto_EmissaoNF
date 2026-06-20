import type { FiscalEngineMode } from "./domain/types";
import type { TenantFiscalPolicy } from "./domain/tenant-fiscal-policy";

/**
 * Factory: decide qual Strategy (via modo) aplicar com base na competência e no perfil do tenant.
 * Comparação de datas em ISO YYYY-MM-DD é lexicograficamente segura.
 */
export function resolveFiscalEngineMode(
  competenceDate: string,
  policy: TenantFiscalPolicy
): FiscalEngineMode {
  if (policy.forceLegacyOnly) {
    return "legacy_nfse_nacional";
  }

  const from = policy.rtcDeclarativeEffectiveFrom?.trim();
  if (!from) {
    return "legacy_nfse_nacional";
  }

  if (competenceDate < from) {
    return "legacy_nfse_nacional";
  }

  return "rtc_declarativo_2026";
}

/** Modo que seria usado se não houvesse forceLegacyOnly (útil para logs / auditoria) */
export function resolveIntendedModeIgnoringForceFlag(
  competenceDate: string,
  policy: Pick<TenantFiscalPolicy, "rtcDeclarativeEffectiveFrom">
): FiscalEngineMode {
  const from = policy.rtcDeclarativeEffectiveFrom?.trim();
  if (!from || competenceDate < from) {
    return "legacy_nfse_nacional";
  }
  return "rtc_declarativo_2026";
}
