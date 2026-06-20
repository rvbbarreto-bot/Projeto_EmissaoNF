import { Router } from "express";
import { authJwtMiddleware } from "../../../../platform/http/middleware/auth-jwt-middleware";
import { requireRoles } from "../../../../platform/http/middleware/rbac-middleware";
import {
  buildProvisionMockPayload,
  resolveCommercialPilotAssisted
} from "../../application/build-provision-mock-payload";

export const tenantRouter = Router();

tenantRouter.post(
  "/provision/mock",
  authJwtMiddleware,
  requireRoles("owner", "admin"),
  (req, res) => {
    const commercial = resolveCommercialPilotAssisted(req.body);
    res.status(201).json(
      buildProvisionMockPayload({
        tenantId: req.tenantContext?.tenantId,
        commercialPilotAssisted: commercial
      })
    );
  }
);
