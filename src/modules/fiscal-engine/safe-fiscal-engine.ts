import type { FiscalEngineInput, FiscalEngineMode } from "./domain/types";
import type { SafeFiscalCalculationResult } from "./domain/fiscal-safe-result";
import type { TenantFiscalPolicy } from "./domain/tenant-fiscal-policy";
import { resolveFiscalEngineMode, resolveIntendedModeIgnoringForceFlag } from "./fiscal-policy-factory";
import { TaxEngine, type TenantFiscalConfig } from "./tax-engine";
import type { FiscalStructuredLogger } from "./fiscal-logger";
import { consoleFiscalLogger } from "./fiscal-logger";

/**
 * Orquestração de alto nível: resolve modo (Factory) + executa Strategy com fallback seguro.
 * Não interrompe a operação do cliente: falhas do modo RTC caem para legado com log.
 */
export class SafeFiscalEngine {
  constructor(
    private readonly engine = new TaxEngine(),
    private readonly logger: FiscalStructuredLogger = consoleFiscalLogger
  ) {}

  /**
   * @param input - sem campo `mode`; o modo é sempre resolvido internamente.
   */
  calculateSafe(
    input: Omit<FiscalEngineInput, "mode">,
    policy: TenantFiscalPolicy
  ): SafeFiscalCalculationResult {
    if (input.tenantId !== policy.tenantId) {
      this.logger.error("FISCAL_TENANT_MISMATCH", {
        inputTenantId: input.tenantId,
        policyTenantId: policy.tenantId
      });
      throw new Error("TENANT_MISMATCH");
    }

    const intendedMode = resolveIntendedModeIgnoringForceFlag(input.competenceDate, policy);
    let mode = resolveFiscalEngineMode(input.competenceDate, policy);

    if (mode === "rtc_declarativo_2026" && !policy.rtcRates) {
      this.logger.warn("FISCAL_FALLBACK_RTC_RATES_MISSING", {
        tenantId: policy.tenantId,
        competenceDate: input.competenceDate,
        intendedMode
      });
      mode = "legacy_nfse_nacional";
      return this.runLegacy(input, policy, intendedMode, "RTC_RATES_MISSING");
    }

    const fullInput: FiscalEngineInput = { ...input, mode };
    const config: TenantFiscalConfig = {
      tenantId: policy.tenantId,
      defaultMode: mode,
      rtcRates: policy.rtcRates
    };

    if (mode === "legacy_nfse_nacional") {
      const trail = this.engine.calculate(fullInput, config);
      return {
        trail,
        resolvedMode: "legacy_nfse_nacional",
        intendedMode,
        fallbackApplied: policy.forceLegacyOnly && intendedMode === "rtc_declarativo_2026",
        fallbackReason: policy.forceLegacyOnly ? "FORCE_LEGACY_ONLY" : undefined
      };
    }

    try {
      const trail = this.engine.calculate(fullInput, config);
      return {
        trail,
        resolvedMode: "rtc_declarativo_2026",
        intendedMode,
        fallbackApplied: false
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error("FISCAL_RTC_ENGINE_FAILED", {
        tenantId: policy.tenantId,
        competenceDate: input.competenceDate,
        error: message
      });
      return this.runLegacy(input, policy, intendedMode, "RTC_ENGINE_EXCEPTION", message);
    }
  }

  private runLegacy(
    input: Omit<FiscalEngineInput, "mode">,
    policy: TenantFiscalPolicy,
    intendedMode: FiscalEngineMode,
    reason: string,
    errorDetail?: string
  ): SafeFiscalCalculationResult {
    const legacyInput: FiscalEngineInput = {
      ...input,
      mode: "legacy_nfse_nacional"
    };
    const trail = this.engine.calculate(legacyInput, {
      tenantId: policy.tenantId,
      defaultMode: "legacy_nfse_nacional"
    });
    return {
      trail,
      resolvedMode: "legacy_nfse_nacional",
      intendedMode,
      fallbackApplied: true,
      fallbackReason: reason,
      errorDetail
    };
  }
}
