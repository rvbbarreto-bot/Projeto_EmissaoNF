"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.billingRouter = void 0;
const express_1 = require("express");
const pg_1 = require("pg");
const async_handler_1 = require("../../../../platform/http/async-handler");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const rbac_middleware_1 = require("../../../../platform/http/middleware/rbac-middleware");
const with_tenant_transaction_1 = require("../../../../platform/persistence/with-tenant-transaction");
const create_charge_1 = require("../../application/create-charge");
const charge_repository_1 = require("../../infrastructure/charge-repository");
exports.billingRouter = (0, express_1.Router)();
exports.billingRouter.post("/charges", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    try {
        const result = await (0, with_tenant_transaction_1.withTenantTransaction)(tenantId, async (client) => {
            return (0, create_charge_1.createChargeUseCase)(client, req.body);
        });
        res.status(result.inserted ? 201 : 200).json({
            charge: result.charge,
            idempotent: !result.inserted
        });
    }
    catch (error) {
        const err = error;
        if (err.message === "VALIDATION_ERROR") {
            res.status(422).json({
                error: "validation_error",
                issues: err.issues
            });
            return;
        }
        if (error instanceof pg_1.DatabaseError) {
            const pgErr = error;
            if (pgErr.code === "23505") {
                res.status(409).json({
                    error: "unique_violation",
                    message: "Referencia ou idempotency_key ja existente para este tenant."
                });
                return;
            }
        }
        throw error;
    }
}));
exports.billingRouter.get("/charges", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "support", "viewer", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const charges = await (0, with_tenant_transaction_1.withTenantTransaction)(tenantId, async (client) => (0, charge_repository_1.listCharges)(client, limit));
    res.json({ charges });
}));
