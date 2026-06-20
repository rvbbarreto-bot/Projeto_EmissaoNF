"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicTenantAdminRepository = void 0;
const pool_1 = require("../../../platform/persistence/pool");
class PublicTenantAdminRepository {
    pool;
    constructor(pool = (0, pool_1.getPool)()) {
        this.pool = pool;
    }
    async listTenants(limit) {
        const { rows } = await this.pool.query(`SELECT id, slug, name, status, created_at
         FROM tenants
        ORDER BY created_at DESC
        LIMIT $1`, [limit]);
        return rows;
    }
    async suspendTenant(tenantId, _reason) {
        const { rowCount } = await this.pool.query(`UPDATE tenants SET status = 'suspended' WHERE id = $1::uuid AND status <> 'suspended'`, [tenantId]);
        return (rowCount ?? 0) > 0;
    }
    async ping() {
        await this.pool.query("SELECT 1 AS ok");
        return true;
    }
}
exports.PublicTenantAdminRepository = PublicTenantAdminRepository;
