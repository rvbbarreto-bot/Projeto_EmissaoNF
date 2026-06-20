"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tenantResolutionMiddleware = tenantResolutionMiddleware;
const tenant_resolution_1 = require("../../tenancy/tenant-resolution");
const resolve_tenant_uuid_1 = require("../../tenancy/resolve-tenant-uuid");
async function tenantResolutionMiddleware(req, res, next) {
    try {
        const raw = (0, tenant_resolution_1.getTenantRawCandidate)(req);
        if (!raw) {
            res.status(400).json({
                error: "tenant_resolution_failed",
                message: "Tenant nao identificado. Envie x-tenant-id (UUID ou slug) ou subdominio valido."
            });
            return;
        }
        const tenant = await (0, resolve_tenant_uuid_1.resolveTenantPublicRecord)(raw);
        if (!tenant) {
            res.status(404).json({
                error: "unknown_tenant",
                message: "Tenant nao encontrado ou DATABASE_URL invalido."
            });
            return;
        }
        if (tenant.status !== "active") {
            res.status(403).json({
                error: "tenant_inactive",
                message: `Tenant em status '${tenant.status}' sem permissao para operar.`
            });
            return;
        }
        const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw);
        req.tenantContext = {
            tenantId: tenant.id,
            tenantSlug: looksLikeUuid ? undefined : raw,
            tenantStatus: tenant.status
        };
        next();
    }
    catch (error) {
        next(error);
    }
}
