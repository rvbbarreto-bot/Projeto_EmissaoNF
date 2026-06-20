"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withTenantTransaction = withTenantTransaction;
const pool_1 = require("./pool");
const pg_tenant_session_1 = require("./pg-tenant-session");
async function withTenantTransaction(tenantIdUuid, fn) {
    const pool = (0, pool_1.getPool)();
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await (0, pg_tenant_session_1.setTenantSession)(client, tenantIdUuid);
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
}
