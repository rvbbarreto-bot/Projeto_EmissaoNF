/**
 * Tipos compartilhados do motor fiscal.
 * Valores monetários em string decimal para evitar float (uso em JSON / NF).
 */

export type TenantId = string;

/** Data de competência (fato gerador) no formato ISO YYYY-MM-DD */
export type CompetenceIsoDate = string;

/**
 * Modo de cálculo tributário selecionável por tenant + competência.
 * - legacy_nfse_nacional: foco ISS / totTrib / campos atuais da DPS nacional (pré-enriquecimento RTC).
 * - rtc_declarativo_2026: destaque informativo IBS/CBS conforme parametrização (não substitui leiaute oficial).
 */
export type FiscalEngineMode = "legacy_nfse_nacional" | "rtc_declarativo_2026";

export type MoneyDecimalString = string;

export type FiscalEngineInput = {
  tenantId: TenantId;
  mode: FiscalEngineMode;
  competenceDate: CompetenceIsoDate;
  /** Valor do serviço (base para cálculos declarativos) */
  serviceValue: MoneyDecimalString;
  /** Metadados livres (ex.: cTribNac, NBS) — nunca cruzar entre tenants */
  metadata?: Record<string, unknown>;
};

export type RtcDeclarativeRates = {
  /** Ex.: "0.009" para 0,9% — fonte: tabela oficial / política do tenant */
  cbsRate: MoneyDecimalString;
  /** Ex.: "0.001" para 0,1% */
  ibsRate: MoneyDecimalString;
};
