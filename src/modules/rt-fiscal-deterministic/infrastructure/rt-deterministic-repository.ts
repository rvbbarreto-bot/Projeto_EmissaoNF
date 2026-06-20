import type { Pool } from "pg";
import type { MunicipalTaxRuleRow } from "../application/resolve-deterministic-fiscal-rule";

export type FiscalProfileRow = {
  id: string;
  status: "RASCUNHO" | "EM_VALIDACAO" | "APROVADO" | "BLOQUEADO";
  catalog_version: string;
  regime_tributario: string;
};

function mapRuleRow(r: Record<string, unknown>): MunicipalTaxRuleRow {
  return {
    id: String(r.id),
    catalog_version: String(r.catalog_version),
    municipio_codigo_ibge: String(r.municipio_codigo_ibge),
    codigo_servico: String(r.codigo_servico),
    regime_aplicavel: String(r.regime_aplicavel),
    data_inicio_vigencia: String(r.data_inicio_vigencia).slice(0, 10),
    data_fim_vigencia: r.data_fim_vigencia == null ? null : String(r.data_fim_vigencia).slice(0, 10),
    aliquota_iss: String(r.aliquota_iss),
    retencao_padrao: Boolean(r.retencao_padrao),
    status: r.status === "INATIVO" ? "INATIVO" : "ATIVO",
    versao: Number(r.versao)
  };
}

/** Último perfil APROVADO por tenant + CNPJ (maior versao). */
export async function fetchApprovedFiscalProfile(
  pool: Pool,
  tenantId: string,
  cnpj: string
): Promise<FiscalProfileRow | null> {
  const { rows } = await pool.query<{
    id: string;
    status: string;
    catalog_version: string;
    regime_tributario: string;
  }>(
    `SELECT id::text, status, catalog_version, regime_tributario
       FROM automacao.fiscal_profile
      WHERE tenant_id = $1::uuid AND cnpj = $2 AND status = 'APROVADO'
      ORDER BY versao DESC, updated_at DESC
      LIMIT 1`,
    [tenantId, cnpj]
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    status: row.status as FiscalProfileRow["status"],
    catalog_version: row.catalog_version,
    regime_tributario: row.regime_tributario
  };
}

/** Regras ATIVAS do catálogo para tenant + versao de catálogo. */
export async function fetchActiveMunicipalRules(
  pool: Pool,
  tenantId: string,
  catalogVersion: string
): Promise<MunicipalTaxRuleRow[]> {
  const { rows } = await pool.query(
    `SELECT id::text, catalog_version, municipio_codigo_ibge, codigo_servico, regime_aplicavel,
            to_char(data_inicio_vigencia, 'YYYY-MM-DD') AS data_inicio_vigencia,
            to_char(data_fim_vigencia, 'YYYY-MM-DD') AS data_fim_vigencia,
            aliquota_iss::text, retencao_padrao, status, versao
       FROM automacao.municipal_tax_rule
      WHERE tenant_id = $1::uuid AND catalog_version = $2 AND status = 'ATIVO'`,
    [tenantId, catalogVersion]
  );
  return rows.map((r) => mapRuleRow(r as Record<string, unknown>));
}

export type NfEmissionLogInsert = {
  tenantId: string;
  cnpj: string;
  municipioCodigoIbge: string;
  codigoServico: string;
  aliquotaAplicada: number | null;
  regraId: string | null;
  regraVersao: number | null;
  fiscalProfileId: string | null;
  payloadEnviado: unknown;
  status: "SUCESSO" | "ERRO" | "BLOQUEADO";
  mensagemRetorno: string | null;
  correlationId: string | null;
};

export async function insertNfEmissionLog(pool: Pool, row: NfEmissionLogInsert): Promise<void> {
  await pool.query(
    `INSERT INTO automacao.nf_emission_log (
        tenant_id, cnpj, municipio_codigo_ibge, codigo_servico, aliquota_aplicada,
        regra_id, regra_versao, fiscal_profile_id, payload_enviado, status, mensagem_retorno, correlation_id
      ) VALUES (
        $1::uuid, $2, $3, $4, $5,
        $6::uuid, $7, $8::uuid, $9::jsonb, $10, $11, $12
      )`,
    [
      row.tenantId,
      row.cnpj,
      row.municipioCodigoIbge,
      row.codigoServico,
      row.aliquotaAplicada,
      row.regraId,
      row.regraVersao,
      row.fiscalProfileId,
      JSON.stringify(row.payloadEnviado),
      row.status,
      row.mensagemRetorno,
      row.correlationId
    ]
  );
}

export type FiscalEventInsert = {
  tenantId: string;
  tipoEvento: string;
  severidade: "LOW" | "MEDIUM" | "HIGH";
  descricao: string;
  metadata?: unknown;
};

/** Fase 3 mínima: alerta em `automacao.fiscal_event` (mig. 014). */
export async function insertFiscalEvent(pool: Pool, row: FiscalEventInsert): Promise<void> {
  await pool.query(
    `INSERT INTO automacao.fiscal_event (tenant_id, tipo_evento, severidade, descricao, status, metadata)
     VALUES ($1::uuid, $2, $3, $4, 'OPEN', $5::jsonb)`,
    [row.tenantId, row.tipoEvento, row.severidade, row.descricao, JSON.stringify(row.metadata ?? {})]
  );
}

/** Severidade para painel / triagem — ambiguidade e teto violado sobem para HIGH. */
export function severityForRtBlockedCodes(codes: readonly string[]): "LOW" | "MEDIUM" | "HIGH" {
  if (codes.includes("MATRIX_AMBIGUOUS") || codes.includes("RT_ALIQUOTA_EXCEEDS_CAP")) {
    return "HIGH";
  }
  return "MEDIUM";
}
