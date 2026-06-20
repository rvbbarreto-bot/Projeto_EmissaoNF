"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveAutomacaoTenantId = resolveAutomacaoTenantId;
exports.resolveAutomacaoTenant = resolveAutomacaoTenant;
const pool_1 = require("../persistence/pool");
/**
 * Resolve identificador do escritório no schema `automacao` (id em texto ou slug).
 * Usado pelo portal e rotas que não passam pelo catálogo `public.tenants`.
 */
async function resolveAutomacaoTenantId(raw) {
    const tenant = await resolveAutomacaoTenant(raw);
    if (!tenant || tenant.ativo === false) {
        return null;
    }
    return tenant.id;
}
async function resolveAutomacaoTenant(raw) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 256) {
        return null;
    }
    let pool;
    try {
        pool = (0, pool_1.getPool)();
    }
    catch {
        return null;
    }
    const r = await pool.query(`SELECT id::text AS id, slug, ativo
     FROM automacao.tenants
     WHERE id::text = $1
        OR lower(trim(slug)) = lower(trim($1))
     LIMIT 1`, [trimmed]);
    return r.rows[0] ?? null;
}
