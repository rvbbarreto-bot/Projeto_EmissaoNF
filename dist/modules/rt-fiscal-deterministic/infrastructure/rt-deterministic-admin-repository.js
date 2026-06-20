"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertValidIbge = assertValidIbge;
exports.assertValidCnpjDigits = assertValidCnpjDigits;
exports.listFiscalProfiles = listFiscalProfiles;
exports.insertFiscalProfileDraft = insertFiscalProfileDraft;
exports.canTransitionFiscalProfileStatus = canTransitionFiscalProfileStatus;
exports.fetchFiscalProfileById = fetchFiscalProfileById;
exports.applyFiscalProfileStatusUpdate = applyFiscalProfileStatusUpdate;
exports.upsertMunicipalTaxRule = upsertMunicipalTaxRule;
exports.listMunicipalTaxRules = listMunicipalTaxRules;
exports.listNfEmissionLog = listNfEmissionLog;
exports.canTransitionFiscalEventStatus = canTransitionFiscalEventStatus;
exports.listFiscalEvents = listFiscalEvents;
exports.fetchFiscalEventForTenant = fetchFiscalEventForTenant;
exports.updateFiscalEventStatus = updateFiscalEventStatus;
const IBGE_RE = /^[0-9]{6,7}$/;
const CNPJ_RE = /^[0-9]{14}$/;
function assertValidIbge(code) {
    return IBGE_RE.test(code);
}
function assertValidCnpjDigits(cnpj) {
    return CNPJ_RE.test(cnpj);
}
async function listFiscalProfiles(pool, args) {
    const lim = Math.min(200, Math.max(1, args.limit));
    const params = [args.tenantId];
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
    const { rows } = await pool.query(`SELECT id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
            municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
            to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.fiscal_profile ${w}
       ORDER BY cnpj ASC, versao DESC, updated_at DESC
       LIMIT $${params.length}`, params);
    return rows;
}
async function insertFiscalProfileDraft(pool, input) {
    const { rows } = await pool.query(`WITH nv AS (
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
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`, [
        input.tenantId,
        input.cnpj,
        input.regimeTributario,
        input.cnae ?? null,
        input.codigoServicoPadrao,
        input.naturezaOperacao ?? null,
        input.municipioPrestacaoPadrao,
        input.catalogVersion
    ]);
    const row = rows[0];
    if (!row) {
        throw new Error("insert_fiscal_profile_no_row");
    }
    return row;
}
const TRANSITIONS = {
    RASCUNHO: ["EM_VALIDACAO", "APROVADO", "BLOQUEADO"],
    EM_VALIDACAO: ["APROVADO", "RASCUNHO", "BLOQUEADO"],
    APROVADO: ["BLOQUEADO"],
    BLOQUEADO: []
};
function canTransitionFiscalProfileStatus(from, to) {
    if (from === to) {
        return true;
    }
    return (TRANSITIONS[from] ?? []).includes(to);
}
async function fetchFiscalProfileById(pool, tenantId, profileId) {
    const { rows } = await pool.query(`SELECT id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
            municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
            to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.fiscal_profile
      WHERE id = $1::uuid AND tenant_id = $2::uuid`, [profileId, tenantId]);
    return rows[0] ?? null;
}
/** Atualiza status após validação de transição na camada HTTP. */
async function applyFiscalProfileStatusUpdate(pool, args) {
    const aprovadoLabel = args.newStatus === "APROVADO" ? args.aprovadoPor : null;
    const { rows } = await pool.query(`UPDATE automacao.fiscal_profile SET
        status = $3,
        aprovado_por = CASE WHEN $3 = 'APROVADO' THEN $4 ELSE aprovado_por END,
        aprovado_em = CASE WHEN $3 = 'APROVADO' THEN now() ELSE aprovado_em END,
        updated_at = now()
      WHERE id = $1::uuid AND tenant_id = $2::uuid
      RETURNING id::text, tenant_id::text, cnpj, regime_tributario, cnae, codigo_servico_padrao, natureza_operacao,
                municipio_prestacao_padrao, catalog_version, status, versao, aprovado_por,
                to_char(aprovado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS aprovado_em,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`, [args.profileId, args.tenantId, args.newStatus, aprovadoLabel]);
    return rows[0] ?? null;
}
async function upsertMunicipalTaxRule(pool, input) {
    const { rows } = await pool.query(`INSERT INTO automacao.municipal_tax_rule (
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
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at`, [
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
    ]);
    const row = rows[0];
    if (!row) {
        throw new Error("upsert_municipal_tax_rule_no_row");
    }
    return row;
}
async function listMunicipalTaxRules(pool, args) {
    const lim = Math.min(500, Math.max(1, args.limit));
    const params = [args.tenantId, args.catalogVersion];
    let w = "WHERE tenant_id = $1::uuid AND catalog_version = $2";
    if (args.status) {
        params.push(args.status);
        w += ` AND status = $${params.length}`;
    }
    params.push(lim);
    const { rows } = await pool.query(`SELECT id::text, tenant_id::text, catalog_version, municipio_codigo_ibge, municipio_nome, uf,
            codigo_servico, aliquota_iss::text, retencao_padrao, regime_aplicavel,
            to_char(data_inicio_vigencia, 'YYYY-MM-DD') AS data_inicio_vigencia,
            to_char(data_fim_vigencia, 'YYYY-MM-DD') AS data_fim_vigencia,
            status, versao,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
       FROM automacao.municipal_tax_rule ${w}
       ORDER BY municipio_codigo_ibge, codigo_servico, regime_aplicavel, data_inicio_vigencia DESC
       LIMIT $${params.length}`, params);
    return rows;
}
async function listNfEmissionLog(pool, args) {
    const lim = Math.min(200, Math.max(1, args.limit));
    const { rows } = await pool.query(`SELECT id::text, tenant_id::text, cnpj, municipio_codigo_ibge, codigo_servico,
            aliquota_aplicada::text, regra_id::text, regra_versao, fiscal_profile_id::text,
            status, mensagem_retorno, correlation_id,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
       FROM automacao.nf_emission_log
      WHERE tenant_id = $1::uuid
      ORDER BY created_at DESC
      LIMIT $2`, [args.tenantId, lim]);
    return rows;
}
const FISCAL_EVENT_TRANSITIONS = {
    OPEN: ["ACK", "RESOLVED"],
    ACK: ["RESOLVED"],
    RESOLVED: []
};
function canTransitionFiscalEventStatus(from, to) {
    if (from === to) {
        return true;
    }
    return (FISCAL_EVENT_TRANSITIONS[from] ?? []).includes(to);
}
async function listFiscalEvents(pool, args) {
    const lim = Math.min(200, Math.max(1, args.limit));
    const params = [args.tenantId];
    let w = "WHERE tenant_id = $1::uuid";
    if (args.status) {
        params.push(args.status);
        w += ` AND status = $${params.length}`;
    }
    params.push(lim);
    const { rows } = await pool.query(`SELECT id::text, tenant_id::text, tipo_evento, severidade, descricao, status, metadata,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
       FROM automacao.fiscal_event ${w}
       ORDER BY created_at DESC
       LIMIT $${params.length}`, params);
    return rows;
}
async function fetchFiscalEventForTenant(pool, tenantId, eventId) {
    const { rows } = await pool.query(`SELECT id::text, status FROM automacao.fiscal_event WHERE id = $1::uuid AND tenant_id = $2::uuid`, [eventId, tenantId]);
    const row = rows[0];
    if (!row) {
        return null;
    }
    const st = row.status;
    if (st !== "OPEN" && st !== "ACK" && st !== "RESOLVED") {
        return null;
    }
    return { id: row.id, status: st };
}
/** Atualiza status (máquina OPEN→ACK|RESOLVED, ACK→RESOLVED). */
async function updateFiscalEventStatus(pool, args) {
    const cur = await fetchFiscalEventForTenant(pool, args.tenantId, args.eventId);
    if (!cur) {
        return null;
    }
    if (!canTransitionFiscalEventStatus(cur.status, args.newStatus)) {
        return null;
    }
    const { rows } = await pool.query(`UPDATE automacao.fiscal_event SET status = $3
      WHERE id = $1::uuid AND tenant_id = $2::uuid
      RETURNING id::text, tenant_id::text, tipo_evento, severidade, descricao, status, metadata,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at`, [args.eventId, args.tenantId, args.newStatus]);
    return rows[0] ?? null;
}
