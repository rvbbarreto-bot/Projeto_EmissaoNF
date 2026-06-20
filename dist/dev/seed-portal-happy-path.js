"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEED_PORTAL_DEFAULT_PASSWORD = exports.SEED_AUTOMACAO_SLUG = exports.SEED_PORTAL_EMAIL = exports.DEMO_PUBLIC_TENANT_UUID = void 0;
exports.runSeedPortalHappyPath = runSeedPortalHappyPath;
const pg_1 = __importDefault(require("pg"));
const portal_password_1 = require("../modules/portal-read/application/portal-password");
const automacao_tenant_insert_1 = require("../modules/tenant-provisioning/infrastructure/automacao-tenant-insert");
/** UUID do tenant `demo` criado em `001_init_multi_tenant_rls.sql`. */
exports.DEMO_PUBLIC_TENANT_UUID = "00000000-0000-4000-8000-000000000001";
exports.SEED_PORTAL_EMAIL = "portal-seed@local.dev";
exports.SEED_AUTOMACAO_SLUG = "escritorio-demo";
exports.SEED_PORTAL_DEFAULT_PASSWORD = process.env.SEED_PORTAL_PASSWORD?.trim() || "PortalSeedDev!ChangeMe1";
async function runSeedPortalHappyPath(connectionString) {
    const client = new pg_1.default.Client({ connectionString });
    await client.connect();
    try {
        const automacaoTenantId = await ensureAutomacaoTenant(client);
        const appUserId = await ensurePortalAppUser(client);
        await ensurePortalPasswordHash(client, appUserId);
        await ensureMembership(client, appUserId, automacaoTenantId);
        await ensureBillingLink(client, automacaoTenantId);
        return {
            automacaoTenantId,
            portalEmail: exports.SEED_PORTAL_EMAIL,
            publicTenantId: exports.DEMO_PUBLIC_TENANT_UUID
        };
    }
    finally {
        await client.end();
    }
}
async function ensureAutomacaoTenant(client) {
    const existing = await client.query(`SELECT id::text AS id
     FROM automacao.tenants
     WHERE lower(trim(slug)) = lower(trim($1))
     LIMIT 1`, [exports.SEED_AUTOMACAO_SLUG]);
    if (existing.rows[0]) {
        return existing.rows[0].id;
    }
    const commercialPilot = process.env.SEED_COMMERCIAL_PILOT_ASSISTED === "1";
    if (commercialPilot) {
        const { id } = await (0, automacao_tenant_insert_1.insertAutomacaoTenantPilot)(client, {
            slug: exports.SEED_AUTOMACAO_SLUG,
            nome: "Escritorio Demo (seed dev)",
            commercialPilotAssisted: true
        });
        return id;
    }
    const ins = await client.query(`INSERT INTO automacao.tenants (slug, nome, ativo)
     VALUES ($1, $2, true)
     RETURNING id::text AS id`, [exports.SEED_AUTOMACAO_SLUG, "Escritorio Demo (seed dev)"]);
    const id = ins.rows[0]?.id;
    if (!id) {
        throw new Error("Falha ao inserir automacao.tenants no seed.");
    }
    return id;
}
async function ensurePortalAppUser(client) {
    const existing = await client.query(`SELECT id::text AS id FROM portal.app_user WHERE lower(email) = lower($1) LIMIT 1`, [exports.SEED_PORTAL_EMAIL]);
    if (existing.rows[0]) {
        return existing.rows[0].id;
    }
    const ins = await client.query(`INSERT INTO portal.app_user (email, full_name)
     VALUES ($1, $2)
     RETURNING id::text AS id`, [exports.SEED_PORTAL_EMAIL, "Usuario seed portal"]);
    const id = ins.rows[0]?.id;
    if (!id) {
        throw new Error("Falha ao inserir portal.app_user no seed.");
    }
    return id;
}
async function ensurePortalPasswordHash(client, appUserId) {
    await client.query(`ALTER TABLE portal.app_user ADD COLUMN IF NOT EXISTS password_hash TEXT NULL`);
    const hash = await (0, portal_password_1.hashPortalPassword)(exports.SEED_PORTAL_DEFAULT_PASSWORD);
    await client.query(`UPDATE portal.app_user SET password_hash = $2 WHERE id = $1::uuid`, [appUserId, hash]);
}
async function ensureMembership(client, appUserId, automacaoTenantId) {
    const existing = await client.query(`SELECT '1' AS n FROM portal.membership
     WHERE app_user_id = $1::uuid AND tenant_id = $2 AND role = 'admin_escritorio'
     LIMIT 1`, [appUserId, automacaoTenantId]);
    if (existing.rows[0]) {
        return;
    }
    await client.query(`INSERT INTO portal.membership (app_user_id, tenant_id, role)
     VALUES ($1::uuid, $2, 'admin_escritorio')`, [appUserId, automacaoTenantId]);
}
async function ensureBillingLink(client, automacaoTenantId) {
    await client.query(`INSERT INTO portal.billing_tenant_link (automacao_tenant_id, public_tenant_id)
     VALUES ($1, $2::uuid)
     ON CONFLICT (automacao_tenant_id) DO UPDATE
       SET public_tenant_id = EXCLUDED.public_tenant_id`, [automacaoTenantId, exports.DEMO_PUBLIC_TENANT_UUID]);
}
