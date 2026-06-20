"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveTenantUuid = resolveTenantUuid;
exports.resolveTenantPublicRecord = resolveTenantPublicRecord;
const pool_1 = require("../persistence/pool");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEMO_TENANT_ID = "00000000-0000-4000-8000-000000000001";
/**
 * Resolve identificador de tenant (UUID ou slug) para UUID canonico no banco.
 * Sem DATABASE_URL e modo teste: apenas slug "demo" mapeia para UUID fixo de seed.
 */
async function resolveTenantUuid(raw) {
    const resolved = await resolveTenantPublicRecord(raw);
    if (!resolved)
        return null;
    return resolved.id;
}
async function resolveTenantPublicRecord(raw) {
    const trimmed = raw.trim();
    if (!trimmed)
        return null;
    if (process.env.SKIP_DB === "true") {
        if (trimmed.toLowerCase() === "demo" || trimmed === DEMO_TENANT_ID) {
            return { id: DEMO_TENANT_ID, slug: "demo", status: "active" };
        }
        return null;
    }
    let pool;
    try {
        pool = (0, pool_1.getPool)();
    }
    catch {
        return null;
    }
    if (UUID_RE.test(trimmed)) {
        const r = await pool.query("SELECT id::text, slug, status FROM tenants WHERE id = $1::uuid", [trimmed]);
        return r.rows[0] ?? null;
    }
    const r = await pool.query("SELECT id::text, slug, status FROM tenants WHERE lower(slug) = lower($1)", [trimmed]);
    return r.rows[0] ?? null;
}
