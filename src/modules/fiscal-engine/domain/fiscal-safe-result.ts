import type { FiscalAuditTrail } from "./fiscal-result";
import type { FiscalEngineMode } from "./types";

/**
 * Resultado do cálculo com política de não interrupção da operação:
 * em falha do modo reforma, aplica legado e registra motivo.
 */
export type SafeFiscalCalculationResult = {
  trail: FiscalAuditTrail;
  /** Modo efetivamente usado após resolução Factory + possível fallback */
  resolvedMode: FiscalEngineMode;
  /** Modo pretendido antes de qualquer fallback (auditoria) */
  intendedMode: FiscalEngineMode;
  fallbackApplied: boolean;
  fallbackReason?: string;
  errorDetail?: string;
};
