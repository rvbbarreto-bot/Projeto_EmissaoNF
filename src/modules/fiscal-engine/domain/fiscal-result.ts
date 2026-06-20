import type { FiscalEngineInput, MoneyDecimalString, TenantId } from "./types";

/**
 * Trilha mínima de auditoria por operação (imutável após criação).
 * Persistir em banco com tenant_id e referência da nota/cobrança.
 */
export type FiscalAuditTrail = {
  tenantId: TenantId;
  engineVersion: string;
  strategyId: string;
  inputSnapshot: FiscalEngineInput;
  computedAtIso: string;
  /** Valores derivados documentados para conferência humana e integração com DPS */
  lines: FiscalLine[];
  warnings: string[];
};

export type FiscalLine = {
  code: string;
  description: string;
  base: MoneyDecimalString;
  rate: MoneyDecimalString | null;
  amount: MoneyDecimalString;
  /** declarativo | informativo | apuracao_municipal — conforme estratégia */
  nature: "declarativo" | "informativo" | "apuracao_municipal";
};
