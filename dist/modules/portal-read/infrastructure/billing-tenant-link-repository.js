"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPublicTenantIdForAutomacao = getPublicTenantIdForAutomacao;
const pool_1 = require("../../../platform/persistence/pool");
/**
 * UUID em `public.tenants` associado ao escritório `automacao.tenants` (id texto).
 */
async function getPublicTenantIdForAutomacao(automacaoTenantId) {
    const pool = (0, pool_1.getPool)();
    const r = await pool.query(`SELECT public_tenant_id::text AS public_tenant_id
     FROM portal.billing_tenant_link
     WHERE automacao_tenant_id = $1
     LIMIT 1`, [automacaoTenantId]);
    return r.rows[0]?.public_tenant_id ?? null;
}
