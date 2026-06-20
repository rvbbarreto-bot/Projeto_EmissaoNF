"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const jwt_service_1 = require("../../application/jwt-service");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const rbac_middleware_1 = require("../../../../platform/http/middleware/rbac-middleware");
exports.authRouter = (0, express_1.Router)();
exports.authRouter.post("/token/mock", (req, res) => {
    if (process.env.NODE_ENV === "production") {
        res.status(404).json({ error: "not_found" });
        return;
    }
    const tenantId = String(req.tenantContext?.tenantId || "").trim();
    if (!tenantId) {
        res.status(400).json({
            error: "tenant_missing",
            message: "Tenant context obrigatorio para emitir token."
        });
        return;
    }
    const token = (0, jwt_service_1.signAccessToken)({
        sub: "user-dev-owner",
        tid: tenantId,
        roles: ["owner"]
    });
    res.json({
        access_token: token,
        token_type: "Bearer",
        expires_in: 900
    });
});
exports.authRouter.get("/me", auth_jwt_middleware_1.authJwtMiddleware, (req, res) => {
    res.json({
        tenant: req.tenantContext,
        auth: req.authContext,
        correlation_id: req.correlationId || null
    });
});
exports.authRouter.get("/admin-only", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin"), (req, res) => {
    res.json({
        ok: true,
        message: "Acesso autorizado para owner/admin.",
        tenant_id: req.tenantContext?.tenantId
    });
});
