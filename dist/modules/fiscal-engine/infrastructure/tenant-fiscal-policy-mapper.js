"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapAutomacaoTenantRowToPolicy = mapAutomacaoTenantRowToPolicy;
function str(v, fallback = "") {
    return String(v ?? fallback).trim();
}
function toBool(v, fallback) {
    if (typeof v === "boolean")
        return v;
    const s = str(v).toLowerCase();
    if (!s)
        return fallback;
    if (["1", "true", "sim", "yes", "y"].includes(s))
        return true;
    if (["0", "false", "nao", "não", "no", "n"].includes(s))
        return false;
    return fallback;
}
/** YYYY-MM-DD a partir de DATE do Postgres ou string */
function toIsoDate(v) {
    if (v == null)
        return undefined;
    if (v instanceof Date && !Number.isNaN(v.getTime())) {
        return v.toISOString().slice(0, 10);
    }
    const s = str(v);
    if (!s)
        return undefined;
    const head = s.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(head))
        return head;
    return undefined;
}
/**
 * Converte colunas do cadastro mestre em `TenantFiscalPolicy` consumida pelo SafeFiscalEngine.
 *
 * Regra: `forceLegacyOnly` = motor desligado OU kill-switch explícito.
 */
function mapAutomacaoTenantRowToPolicy(row) {
    const tenantId = str(row.tenant_id, "default");
    const engineOn = toBool(row.fiscal_engine_enabled, false);
    const forceLegacyFlag = toBool(row.fiscal_force_legacy_only, true);
    const forceLegacyOnly = !engineOn || forceLegacyFlag;
    const rtcDeclarativeEffectiveFrom = toIsoDate(row.rtc_declarative_effective_from);
    const cbs = str(row.rtc_cbs_rate);
    const ibs = str(row.rtc_ibs_rate);
    const rtcRates = cbs !== "" && ibs !== "" ? { cbsRate: cbs, ibsRate: ibs } : undefined;
    return {
        tenantId,
        forceLegacyOnly,
        ...(rtcDeclarativeEffectiveFrom ? { rtcDeclarativeEffectiveFrom } : {}),
        ...(rtcRates ? { rtcRates } : {})
    };
}
