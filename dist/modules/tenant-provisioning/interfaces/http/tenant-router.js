"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tenantRouter = void 0;
const express_1 = require("express");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const rbac_middleware_1 = require("../../../../platform/http/middleware/rbac-middleware");
const build_provision_mock_payload_1 = require("../../application/build-provision-mock-payload");
exports.tenantRouter = (0, express_1.Router)();
exports.tenantRouter.post("/provision/mock", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin"), (req, res) => {
    const commercial = (0, build_provision_mock_payload_1.resolveCommercialPilotAssisted)(req.body);
    res.status(201).json((0, build_provision_mock_payload_1.buildProvisionMockPayload)({
        tenantId: req.tenantContext?.tenantId,
        commercialPilotAssisted: commercial
    }));
});
