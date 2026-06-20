import type { FiscalAuditTrail } from "./domain/fiscal-result";
import type { FiscalEngineInput, FiscalEngineMode } from "./domain/types";
import type { TaxCalculationStrategy } from "./strategies/tax-calculation-strategy";
import { LegacyNfseNationalStrategy } from "./strategies/legacy-nfse-national-strategy";
import { RtcDeclarative2026Strategy } from "./strategies/rtc-declarative-2026-strategy";

export type TenantFiscalConfig = {
  tenantId: string;
  /** Modo efetivo para a competência (resolvido externamente por data + feature flag) */
  defaultMode: FiscalEngineMode;
  /** Taxas RTC apenas para modo rtc_declarativo_2026 — isoladas por tenant */
  rtcRates?: {
    cbsRate: string;
    ibsRate: string;
  };
};

/**
 * Orquestrador: escolhe Strategy sem if/else espalhado no restante do sistema.
 * Configuração sempre vem já escopada ao tenant (nunca global).
 */
export class TaxEngine {
  private readonly strategies: Map<FiscalEngineMode, TaxCalculationStrategy>;

  constructor(
    extra?: Partial<Record<FiscalEngineMode, TaxCalculationStrategy>>
  ) {
    const base: [FiscalEngineMode, TaxCalculationStrategy][] = [
      ["legacy_nfse_nacional", new LegacyNfseNationalStrategy()],
      ["rtc_declarativo_2026", new RtcDeclarative2026Strategy()]
    ];
    const overrides = extra
      ? (Object.entries(extra) as [FiscalEngineMode, TaxCalculationStrategy][])
      : [];
    this.strategies = new Map<FiscalEngineMode, TaxCalculationStrategy>([
      ...base,
      ...overrides
    ]);
  }

  calculate(input: FiscalEngineInput, config: TenantFiscalConfig): FiscalAuditTrail {
    if (input.tenantId !== config.tenantId) {
      throw new Error("TENANT_MISMATCH");
    }

    const strategy = this.strategies.get(input.mode);
    if (!strategy) {
      throw new Error("STRATEGY_NOT_FOUND");
    }

    if (input.mode === "rtc_declarativo_2026") {
      if (!config.rtcRates) {
        throw new Error("RTC_RATES_REQUIRED");
      }
      return strategy.calculate(input, config.rtcRates);
    }

    return strategy.calculate(input, null);
  }
}
