"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.portalAutomacaoTenantMiddleware = portalAutomacaoTenantMiddleware;
const resolve_automacao_tenant_id_1 = require("../../tenancy/resolve-automacao-tenant-id");
/**
 * Resolve `x-tenant-id` contra `automacao.tenants` (id texto ou slug).
 * Não usa `public.tenants` — necessário para o portal NF no mesmo banco do n8n.
 */
async function portalAutomacaoTenantMiddleware(req, res, next) {
    const raw = req.header("x-tenant-id")?.trim();
    if (!raw || raw.length > 256) {
        res.status(400).json({
            error: "tenant_resolution_failed",
            message: "Envie x-tenant-id com o id ou slug do tenant em automacao.tenants."
        });
        return;
    }
    try {
        const tenant = await (0, resolve_automacao_tenant_id_1.resolveAutomacaoTenant)(raw);
        if (!tenant) {
            res.status(404).json({
                error: "unknown_tenant",
                message: "Tenant nao encontrado em automacao.tenants."
            });
            return;
        }
        if (!tenant.ativo) {
            res.status(403).json({
                error: "tenant_inactive",
                message: "Tenant automacao inativo/bloqueado para operacao."
            });
            return;
        }
        req.tenantContext = {
            tenantId: tenant.id,
            tenantSlug: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw)
                ? undefined
                : tenant.slug
        };
        next();
    }
    catch (error) {
        next(error);
    }
}
