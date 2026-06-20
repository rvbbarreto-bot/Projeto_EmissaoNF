import type { FiscalAuditTrail } from "../domain/fiscal-result";
import type { FiscalEngineInput } from "../domain/types";

/**
 * Strategy: uma implementação por regime/era tributária.
 * Novas reformas → nova classe, sem alterar orquestrador.
 */
export interface TaxCalculationStrategy {
  readonly id: string;

  /**
   * @param ratesInjected — alíquotas RTC/tenant vindas do repositório de configuração do tenant (nunca global).
   */
  calculate(input: FiscalEngineInput, ratesInjected: unknown): FiscalAuditTrail;
}
