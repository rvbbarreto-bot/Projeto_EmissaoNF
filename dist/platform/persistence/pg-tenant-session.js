"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setTenantSession = setTenantSession;
async function setTenantSession(client, tenantId) {
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
}
