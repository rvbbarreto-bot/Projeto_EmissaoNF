import type { Pool } from "pg";

export type FiscalProfileStatus = "RASCUNHO" | "EM_VALIDACAO" | "APROVADO" | "BLOQUEADO";

export type FiscalProfileListRow = {
  id: string;
  tenant_id: string;
  cnpj: string;
  regime_tributario: string;
  cnae: string | null;
  codigo_servico_padrao: string;
  natureza_operacao: string | null;
  municipio_prestacao_padrao: string;
  catalog_version: string;
  status: FiscalProfileStatus;
  versao: number;
  aprovado_por: string | null;
  aprovado_em: string | null;
  created_at: string;
  updated_at: string;
};

export type MunicipalTaxRuleListRow = {
  id: string;
  tenant_id: string;
  catalog_version: string;
  municipio_codigo_ibge: string;
  municipio_nome: string | null;
  uf: string | null;
  codigo_servico: string;
  aliquota_iss: string;
  retencao_padrao: boolean;
  regime_aplicavel: string;
  data_inicio_vigencia: string;
  data_fim_vigencia: string | null;
  status: "ATIVO" | "INATIVO";
  versao: number;
  created_at: string;
  updated_at: string;
};

export type NfEmissionLogListRow = {
  id: string;
  tenant_id: string;
  cnpj: string;
  municipio_codigo_ibge: string;
  codigo_servico: string;
  aliquota_aplicada: string | null;
  regra_id: string | null;
  regra_versao: number | null;
  fiscal_profile_id: string | null;
  status: string;
  mensagem_retorno: string | null;
  correlation_id: string | null;
  created_at: string;
};

const IBGE_RE = /^[0-9]{6,7}$/;
const CNPJ_RE = /^[0-9]{14}$/;

export function assertValidIbge(code: string): boolean {
  return IBGE_RE.test(code);
}

export function assertValidCnpjDigits(cnpj: string): boolean {
  return CNPJ_RE.test(cnpj);
}

export async function listFiscalProfiles(
  pool: Pool,
  args: { tenantId: string; cnpj?: string | null; status?: FiscalProfileStatus | null; limit: number }
): Promise<FiscalProfileListRow[]> {
  const lim = Math.min(200, Math.max(1, args.limit));
  const params: unknown[] = [args.tenantId];
  let w = "WHERE tenant_id = $1::uuid";
  if (args.cnpj) {
    params.push(args.cnpj);
    w += ` AND cnpj = $${params.length}`;
  }
  if (args.status) {
    params.push(args.status);
    w += ` AND status = $${params.length}`;
  }
  params.push(lim);
  const { rows } = await pool.query(
    `SELECT id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
            municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
            to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.fiscal_profile ${w}
       ORDER BY cnpj ASC, versao DESC, updated_at DESC
       LIMIT $${params.length}`,
    params
  );
  return rows as FiscalProfileListRow[];
}

export type InsertFiscalProfileDraftInput = {
  tenantId: string;
  cnpj: string;
  regimeTributario: string;
  codigoServicoPadrao: string;
  municipioPrestacaoPadrao: string;
  catalogVersion: string;
  cnae?: string | null;
  naturezaOperacao?: string | null;
};

export async function insertFiscalProfileDraft(
  pool: Pool,
  input: InsertFiscalProfileDraftInput
): Promise<FiscalProfileListRow> {
  const { rows } = await pool.query<FiscalProfileListRow>(
    `WITH nv AS (
        SELECT COALESCE(MAX(versao), 0) + 1 AS v
          FROM automacao.fiscal_profile
         WHERE tenant_id = $1::uuid AND cnpj = $2
      )
      INSERT INTO automacao.fiscal_profile (
        tenant_id, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
        municipio_prestacao_padrao, catalog_version, status, versao
      )
      SELECT $1::uuid, $2, $3, $4, $5, $6, $7, $8, 'RASCUNHO', nv.v
        FROM nv
      RETURNING id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
                municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
                to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`,
    [
      input.tenantId,
      input.cnpj,
      input.regimeTributario,
      input.cnae ?? null,
      input.codigoServicoPadrao,
      input.naturezaOperacao ?? null,
      input.municipioPrestacaoPadrao,
      input.catalogVersion
    ]
  );
  const row = rows[0];
  if (!row) {
    throw new Error("insert_fiscal_profile_no_row");
  }
  return row;
}

const TRANSITIONS: Record<FiscalProfileStatus, FiscalProfileStatus[]> = {
  RASCUNHO: ["EM_VALIDACAO", "APROVADO", "BLOQUEADO"],
  EM_VALIDACAO: ["APROVADO", "RASCUNHO", "BLOQUEADO"],
  APROVADO: ["BLOQUEADO"],
  BLOQUEADO: []
};

export function canTransitionFiscalProfileStatus(from: FiscalProfileStatus, to: FiscalProfileStatus): boolean {
  if (from === to) {
    return true;
  }
  return (TRANSITIONS[from] ?? []).includes(to);
}

export async function fetchFiscalProfileById(
  pool: Pool,
  tenantId: string,
  profileId: string
): Promise<FiscalProfileListRow | null> {
  const { rows } = await pool.query<FiscalProfileListRow>(
    `SELECT id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
            municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
            to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.fiscal_profile
      WHERE id = $1::uuid AND tenant_id = $2::uuid`,
    [profileId, tenantId]
  );
  return rows[0] ?? null;
}

/** Atualiza status após validação de transição na camada HTTP. */
export async function applyFiscalProfileStatusUpdate(
  pool: Pool,
  args: {
    tenantId: string;
    profileId: string;
    newStatus: FiscalProfileStatus;
    /** Obrigatório quando `newStatus` é APROVADO. */
    aprovadoPor: string | null;
  }
): Promise<FiscalProfileListRow | null> {
  const aprovadoLabel = args.newStatus === "APROVADO" ? args.aprovadoPor : null;
  const { rows } = await pool.query<FiscalProfileListRow>(
    `UPDATE automacao.fiscal_profile SET
        status = $3,
        aprovado_por = CASE WHEN $3 = 'APROVADO' THEN $4 ELSE aprovado_por END,
        aprovado_em = CASE WHEN $3 = 'APROVADO' THEN now() ELSE aprovado_em END,
        updated_at = now()
      WHERE id = $1::uuid AND tenant_id = $2::uuid
      RETURNING id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
                municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
                to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`,
    [args.profileId, args.tenantId, args.newStatus, aprovadoLabel]
  );
  return rows[0] ?? null;
}

export type UpsertMunicipalTaxRuleInput = {
  tenantId: string;
  catalogVersion: string;
  municipioCodigoIbge: string;
  municipioNome?: string | null;
  uf?: string | null;
  codigoServico: string;
  aliquotaIss: number;
  retencaoPadrao: boolean;
  regimeAplicavel: string;
  dataInicioVigencia: string;
  dataFimVigencia?: string | null;
  status: "ATIVO" | "INATIVO";
};

export async function upsertMunicipalTaxRule(
  pool: Pool,
  input: UpsertMunicipalTaxRuleInput
): Promise<MunicipalTaxRuleListRow> {
  const { rows } = await pool.query<MunicipalTaxRuleListRow>(
    `INSERT INTO automacao.municipal_tax_rule (
        tenant_id, catalog_version, municipio_codigo_ibge, municipio_nome, uf,
        codigo_servico, aliquota_iss, retencao_padrao, regime_aplicavel,
        data_inicio_vigencia, data_fim_vigencia, status, versao
      ) VALUES (
        $1::uuid, $2, $3, $4, $5, $6, $7::numeric, $8, $9, $10::date, $11::date, $12, 1
      )
      ON CONFLICT (tenant_id, catalog_version, municipio_codigo_ibge, codigo_servico, regime_aplicavel, data_inicio_vigencia)
      DO UPDATE SET
        aliquota_iss = EXCLUDED.aliquota_iss,
        retencao_padrao = EXCLUDED.retencao_padrao,
        status = EXCLUDED.status,
        municipio_nome = COALESCE(EXCLUDED.municipio_nome, automacao.municipal_tax_rule.municipio_nome),
        uf = COALESCE(EXCLUDED.uf, automacao.municipal_tax_rule.uf),
        updated_at = now(),
        versao = automacao.municipal_tax_rule.versao + 1
      RETURNING id::text, tenant_id::text, catalog_version, municipio_codigo_ibge, municipio_nome, uf,
                codigo_servico, aliquota_iss::text, retencao_padrao, regime_aplicavel,
                to_char(data_inicio_vigencia, 'YYYY-MM-DD') AS data_inicio_vigencia,
                to_char(data_fim_vigencia, 'YYYY-MM-DD') AS data_fim_vigencia,
                status, versao,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`,
    [
      input.tenantId,
      input.catalogVersion,
      input.municipioCodigoIbge,
      input.municipioNome ?? null,
      input.uf ?? null,
      input.codigoServico,
      input.aliquotaIss,
      input.retencaoPadrao,
      input.regimeAplicavel,
      input.dataInicioVigencia,
      input.dataFimVigencia ?? null,
      input.status
    ]
  );
  const row = rows[0];
  if (!row) {
    throw new Error("upsert_municipal_tax_rule_no_row");
  }
  return row;
}

export async function listMunicipalTaxRules(
  pool: Pool,
  args: { tenantId: string; catalogVersion: string; status?: "ATIVO" | "INATIVO" | null; limit: number }
): Promise<MunicipalTaxRuleListRow[]> {
  const lim = Math.min(500, Math.max(1, args.limit));
  const params: unknown[] = [args.tenantId, args.catalogVersion];
  let w = "WHERE tenant_id = $1::uuid AND catalog_version = $2";
  if (args.status) {
    params.push(args.status);
    w += ` AND status = $${params.length}`;
  }
  params.push(lim);
  const { rows } = await pool.query(
    `SELECT id::text, tenant_id::text, catalog_version, municipio_codigo_ibge, municipio_nome, uf,
            codigo_servico, aliquota_iss::text, retencao_padrao, regime_aplicavel,
            to_char(data_inicio_vigencia, 'YYYY-MM-DD') AS data_inicio_vigencia,
            to_char(data_fim_vigencia, 'YYYY-MM-DD') AS data_fim_vigencia,
            status, versao,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.municipal_tax_rule ${w}
       ORDER BY municipio_codigo_ibge, codigo_servico, regime_aplicavel, data_inicio_vigencia DESC
       LIMIT $${params.length}`,
    params
  );
  return rows as MunicipalTaxRuleListRow[];
}

export async function listNfEmissionLog(
  pool: Pool,
  args: { tenantId: string; limit: number }
): Promise<NfEmissionLogListRow[]> {
  const lim = Math.min(200, Math.max(1, args.limit));
  const { rows } = await pool.query(
    `SELECT id::text, tenant_id::text, cnpj, municipio_codigo_ibge, codigo_servico,
            aliquota_aplicada::text, regra_id::text, regra_versao, fiscal_profile_id::text,
            status, mensagem_retorno, correlation_id,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
       FROM automacao.nf_emission_log
      WHERE tenant_id = $1::uuid
      ORDER BY created_at DESC
      LIMIT $2`,
    [args.tenantId, lim]
  );
  return rows as NfEmissionLogListRow[];
}

export type FiscalEventListRow = {
  id: string;
  tenant_id: string;
  tipo_evento: string;
  severidade: string;
  descricao: string;
  status: string;
  metadata: unknown;
  created_at: string;
};

export type FiscalEventWorkflowStatus = "OPEN" | "ACK" | "RESOLVED";

const FISCAL_EVENT_TRANSITIONS: Record<FiscalEventWorkflowStatus, FiscalEventWorkflowStatus[]> = {
  OPEN: ["ACK", "RESOLVED"],
  ACK: ["RESOLVED"],
  RESOLVED: []
};

export function canTransitionFiscalEventStatus(
  from: FiscalEventWorkflowStatus,
  to: FiscalEventWorkflowStatus
): boolean {
  if (from === to) {
    return true;
  }
  return (FISCAL_EVENT_TRANSITIONS[from] ?? []).includes(to);
}

export async function listFiscalEvents(
  pool: Pool,
  args: { tenantId: string; status?: FiscalEventWorkflowStatus | null; limit: number }
): Promise<FiscalEventListRow[]> {
  const lim = Math.min(200, Math.max(1, args.limit));
  const params: unknown[] = [args.tenantId];
  let w = "WHERE tenant_id = $1::uuid";
  if (args.status) {
    params.push(args.status);
    w += ` AND status = $${params.length}`;
  }
  params.push(lim);
  const { rows } = await pool.query(
    `SELECT id::text, tenant_id::text, tipo_evento, severidade, descricao, status, metadata,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
       FROM automacao.fiscal_event ${w}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
    params
  );
  return rows as FiscalEventListRow[];
}

export async function fetchFiscalEventForTenant(
  pool: Pool,
  tenantId: string,
  eventId: string
): Promise<{ id: string; status: FiscalEventWorkflowStatus } | null> {
  const { rows } = await pool.query<{ id: string; status: string }>(
    `SELECT id::text, status FROM automacao.fiscal_event WHERE id = $1::uuid AND tenant_id = $2::uuid`,
    [eventId, tenantId]
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  const st = row.status as FiscalEventWorkflowStatus;
  if (st !== "OPEN" && st !== "ACK" && st !== "RESOLVED") {
    return null;
  }
  return { id: row.id, status: st };
}

/** Atualiza status (máquina OPEN→ACK|RESOLVED, ACK→RESOLVED). */
export async function updateFiscalEventStatus(
  pool: Pool,
  args: { tenantId: string; eventId: string; newStatus: FiscalEventWorkflowStatus }
): Promise<FiscalEventListRow | null> {
  const cur = await fetchFiscalEventForTenant(pool, args.tenantId, args.eventId);
  if (!cur) {
    return null;
  }
  if (!canTransitionFiscalEventStatus(cur.status, args.newStatus)) {
    return null;
  }
  const { rows } = await pool.query<FiscalEventListRow>(
    `UPDATE automacao.fiscal_event SET status = $3
      WHERE id = $1::uuid AND tenant_id = $2::uuid
      RETURNING id::text, tenant_id::text, tipo_evento, severidade, descricao, status, metadata,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at`,
    [args.eventId, args.tenantId, args.newStatus]
  );
  return rows[0] ?? null;
}
