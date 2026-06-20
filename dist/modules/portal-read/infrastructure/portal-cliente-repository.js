"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getClienteByIdForTenant = getClienteByIdForTenant;
exports.listClientesByTenant = listClientesByTenant;
exports.listClientesByTenantPage = listClientesByTenantPage;
exports.insertCliente = insertCliente;
exports.updateClienteForTenant = updateClienteForTenant;
const pool_1 = require("../../../platform/persistence/pool");
function mapRow(row) {
    return {
        id: String(row.id),
        tenant_id: String(row.tenant_id),
        documento: String(row.documento),
        nome: String(row.nome),
        email: row.email ? String(row.email) : null,
        whatsapp_opt_in: Boolean(row.whatsapp_opt_in),
        created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at)
    };
}
async function getClienteByIdForTenant(id, automacaoTenantId, pool = (0, pool_1.getPool)()) {
    const r = await pool.query(`SELECT id, tenant_id, documento, nome, email, whatsapp_opt_in, created_at, updated_at
     FROM portal.cliente
     WHERE id = $1::uuid AND tenant_id = $2
     LIMIT 1`, [id, automacaoTenantId]);
    const row = r.rows[0];
    return row ? mapRow(row) : null;
}
async function listClientesByTenant(tenantId, pool = (0, pool_1.getPool)()) {
    const r = await pool.query(`SELECT id, tenant_id, documento, nome, email, whatsapp_opt_in, created_at, updated_at
     FROM portal.cliente
     WHERE tenant_id = $1
     ORDER BY nome ASC`, [tenantId]);
    return r.rows.map(mapRow);
}
async function listClientesByTenantPage(tenantId, options, pool = (0, pool_1.getPool)()) {
    const lim = Math.min(Math.max(Math.floor(options.limit), 1), 200);
    const fetchN = lim + 1;
    const params = [tenantId];
    let p = 2;
    let where = `WHERE tenant_id = $1`;
    if (options.cursor) {
        where += ` AND (nome, id) > ($${p}::text, $${p + 1}::uuid)`;
        params.push(options.cursor.nome, options.cursor.id);
        p += 2;
    }
    params.push(fetchN);
    const r = await pool.query(`SELECT id, tenant_id, documento, nome, email, whatsapp_opt_in, created_at, updated_at
     FROM portal.cliente
     ${where}
     ORDER BY nome ASC, id ASC
     LIMIT $${p}`, params);
    const mapped = r.rows.map(mapRow);
    const has_more = mapped.length > lim;
    const items = has_more ? mapped.slice(0, lim) : mapped;
    return { items, has_more };
}
async function insertCliente(tenantId, input, pool = (0, pool_1.getPool)()) {
    const r = await pool.query(`INSERT INTO portal.cliente (tenant_id, documento, nome, email, whatsapp_opt_in)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, tenant_id, documento, nome, email, whatsapp_opt_in, created_at, updated_at`, [tenantId, input.documento, input.nome, input.email, input.whatsappOptIn]);
    const row = r.rows[0];
    if (!row) {
        throw new Error("Falha ao inserir portal.cliente.");
    }
    return mapRow(row);
}
async function updateClienteForTenant(id, tenantId, patch, pool = (0, pool_1.getPool)()) {
    const current = await getClienteByIdForTenant(id, tenantId, pool);
    if (!current) {
        return null;
    }
    const nome = patch.nome !== undefined ? patch.nome : current.nome;
    const email = patch.email !== undefined ? patch.email : current.email;
    const whatsappOptIn = patch.whatsappOptIn !== undefined ? patch.whatsappOptIn : current.whatsapp_opt_in;
    const r = await pool.query(`UPDATE portal.cliente
     SET nome = $3, email = $4, whatsapp_opt_in = $5, updated_at = now()
     WHERE id = $1::uuid AND tenant_id = $2
     RETURNING id, tenant_id, documento, nome, email, whatsapp_opt_in, created_at, updated_at`, [id, tenantId, nome, email, whatsappOptIn]);
    const row = r.rows[0];
    return row ? mapRow(row) : null;
}
