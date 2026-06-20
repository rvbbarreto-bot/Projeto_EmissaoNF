"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inboxRouter = void 0;
const express_1 = require("express");
const async_handler_1 = require("../../../../platform/http/async-handler");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const rbac_middleware_1 = require("../../../../platform/http/middleware/rbac-middleware");
const with_tenant_transaction_1 = require("../../../../platform/persistence/with-tenant-transaction");
const process_webhook_inbox_1 = require("../../application/process-webhook-inbox");
const webhook_inbox_repository_1 = require("../../infrastructure/webhook-inbox-repository");
exports.inboxRouter = (0, express_1.Router)();
exports.inboxRouter.post("/webhooks/process-pending", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing", message: "Tenant obrigatorio." });
        return;
    }
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const result = await (0, process_webhook_inbox_1.processPendingWebhooksForTenant)(tenantId, limit);
    res.json(result);
}));
/**
 * Entrada de eventos externos (n8n, banco, etc.).
 * Autenticacao: opcional X-Webhook-Secret quando WEBHOOK_INBOX_SECRET estiver definido.
 * Tenant: obrigatorio via x-tenant-id (mesmo fluxo das demais rotas /v1).
 */
exports.inboxRouter.post("/webhooks", (0, async_handler_1.asyncHandler)(async (req, res) => {
    const expected = process.env.WEBHOOK_INBOX_SECRET?.trim();
    if (expected) {
        const got = req.header("x-webhook-secret")?.trim();
        if (got !== expected) {
            res.status(401).json({
                error: "invalid_webhook_secret",
                message: "Credencial de webhook invalida."
            });
            return;
        }
    }
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const externalEventId = req.header("x-external-event-id")?.trim() ||
        (typeof req.body?.external_event_id === "string" ? req.body.external_event_id.trim() : undefined);
    const result = await (0, with_tenant_transaction_1.withTenantTransaction)(tenantId, async (client) => (0, webhook_inbox_repository_1.insertWebhookInbox)(client, {
        source: typeof req.body?.source === "string" ? req.body.source : "n8n",
        externalEventId: externalEventId || null,
        payload: req.body ?? {},
        correlationId: req.correlationId ?? null
    }));
    res.status(result.inserted ? 202 : 200).json({
        accepted: true,
        deduplicated: !result.inserted,
        id: result.row?.id
    });
}));
