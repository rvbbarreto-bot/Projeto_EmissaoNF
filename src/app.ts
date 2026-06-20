import "dotenv/config";
import express from "express";
import { asyncHandler } from "./platform/http/async-handler";
import { correlationIdMiddleware } from "./platform/http/middleware/correlation-id";
import { optionalPortalCorsMiddleware } from "./platform/http/middleware/optional-cors-middleware";
import { tenantResolutionMiddleware } from "./platform/http/middleware/tenant-resolution-middleware";
import {
  authRateLimiter,
  defaultRateLimiter,
  internalRateLimiter,
  invoicesRateLimiter,
  webhookRateLimiter
} from "./platform/http/middleware/rate-limit-middleware";
import { authRouter } from "./modules/identity-access/interfaces/http/auth-router";
import { tenantRouter } from "./modules/tenant-provisioning/interfaces/http/tenant-router";
import { billingRouter } from "./modules/billing-core/interfaces/http/billing-router";
import { inboxRouter } from "./modules/inbox/interfaces/http/inbox-router";
import { invoicesRouter } from "./modules/invoices/interfaces/http/invoices-router";
import { createFiscalInternalRouter } from "./modules/fiscal-engine/interfaces/http/fiscal-internal-router";
import { createPortalRouter } from "./modules/portal-read/interfaces/http/portal-router";
import { createEmissionGovernanceInternalRouter } from "./modules/nf-emissao/interfaces/http/emission-governance-internal-router";
import { createInternalAdminRouter } from "./modules/platform-admin/interfaces/http/internal-admin-router";
import { createRtFiscalDeterministicInternalRouter } from "./modules/rt-fiscal-deterministic/interfaces/http/rt-fiscal-deterministic-internal-router";
import { createNfLifecycleInternalRouter } from "./modules/nf-lifecycle/interfaces/http/nf-lifecycle-internal-router";
import type { AutomacaoGovernanceRepository } from "./modules/nf-emissao/infrastructure/automacao-governance-repository";
import type { PublicTenantAdminRepository } from "./modules/platform-admin/infrastructure/public-tenant-admin-repository";
import { buildOpenApiDocument } from "./platform/http/openapi-document";

export type CreateAppOptions = {
  emissionGovernanceRepo?: AutomacaoGovernanceRepository;
  publicTenantAdminRepo?: PublicTenantAdminRepository;
};

export function createApp(opts?: CreateAppOptions) {
  const app = express();

  app.use(correlationIdMiddleware);
  app.use(optionalPortalCorsMiddleware);

  app.use("/internal", internalRateLimiter);
  app.use("/internal/fiscal", createFiscalInternalRouter());
  app.use(
    "/internal/emission-governance",
    createEmissionGovernanceInternalRouter({ governanceRepo: opts?.emissionGovernanceRepo })
  );
  app.use("/internal/admin", createInternalAdminRouter({ tenantRepo: opts?.publicTenantAdminRepo }));
  app.use("/internal/rt-fiscal", createRtFiscalDeterministicInternalRouter());
  app.use("/internal/nf-lifecycle", createNfLifecycleInternalRouter());

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "automacao-cobranca-saas-core"
    });
  });

  app.get("/v1/openapi.json", (_req, res) => {
    res.json(buildOpenApiDocument());
  });

  const v1 = express.Router();
  v1.use(express.json({ limit: "2mb" }));
  v1.use(defaultRateLimiter);
  v1.use("/portal/auth/login", authRateLimiter);
  v1.use("/auth/token/mock", authRateLimiter);
  v1.use("/inbox/webhooks", webhookRateLimiter);
  v1.use("/invoices", invoicesRateLimiter);
  /** Portal NF: rotas montadas antes do tenant `public.tenants` — usam `automacao.tenants` + `portal.membership`. */
  v1.use("/portal", createPortalRouter());
  v1.use(asyncHandler(tenantResolutionMiddleware));

  v1.use("/auth", authRouter);
  v1.use("/tenants", tenantRouter);
  v1.use("/billing", billingRouter);
  v1.use("/invoices", invoicesRouter);
  v1.use("/inbox", inboxRouter);

  app.use("/v1", v1);

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = error instanceof Error ? error.message : "Erro interno";
    res.status(500).json({
      error: "internal_error",
      message
    });
  });

  return app;
}
