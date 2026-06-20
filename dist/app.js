"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const async_handler_1 = require("./platform/http/async-handler");
const correlation_id_1 = require("./platform/http/middleware/correlation-id");
const optional_cors_middleware_1 = require("./platform/http/middleware/optional-cors-middleware");
const tenant_resolution_middleware_1 = require("./platform/http/middleware/tenant-resolution-middleware");
const rate_limit_middleware_1 = require("./platform/http/middleware/rate-limit-middleware");
const auth_router_1 = require("./modules/identity-access/interfaces/http/auth-router");
const tenant_router_1 = require("./modules/tenant-provisioning/interfaces/http/tenant-router");
const billing_router_1 = require("./modules/billing-core/interfaces/http/billing-router");
const inbox_router_1 = require("./modules/inbox/interfaces/http/inbox-router");
const invoices_router_1 = require("./modules/invoices/interfaces/http/invoices-router");
const fiscal_internal_router_1 = require("./modules/fiscal-engine/interfaces/http/fiscal-internal-router");
const portal_router_1 = require("./modules/portal-read/interfaces/http/portal-router");
const emission_governance_internal_router_1 = require("./modules/nf-emissao/interfaces/http/emission-governance-internal-router");
const internal_admin_router_1 = require("./modules/platform-admin/interfaces/http/internal-admin-router");
const rt_fiscal_deterministic_internal_router_1 = require("./modules/rt-fiscal-deterministic/interfaces/http/rt-fiscal-deterministic-internal-router");
const nf_lifecycle_internal_router_1 = require("./modules/nf-lifecycle/interfaces/http/nf-lifecycle-internal-router");
const openapi_document_1 = require("./platform/http/openapi-document");
function createApp(opts) {
    const app = (0, express_1.default)();
    app.use(correlation_id_1.correlationIdMiddleware);
    app.use(optional_cors_middleware_1.optionalPortalCorsMiddleware);
    app.use("/internal", rate_limit_middleware_1.internalRateLimiter);
    app.use("/internal/fiscal", (0, fiscal_internal_router_1.createFiscalInternalRouter)());
    app.use("/internal/emission-governance", (0, emission_governance_internal_router_1.createEmissionGovernanceInternalRouter)({ governanceRepo: opts?.emissionGovernanceRepo }));
    app.use("/internal/admin", (0, internal_admin_router_1.createInternalAdminRouter)({ tenantRepo: opts?.publicTenantAdminRepo }));
    app.use("/internal/rt-fiscal", (0, rt_fiscal_deterministic_internal_router_1.createRtFiscalDeterministicInternalRouter)());
    app.use("/internal/nf-lifecycle", (0, nf_lifecycle_internal_router_1.createNfLifecycleInternalRouter)());
    app.get("/health", (_req, res) => {
        res.json({
            status: "ok",
            service: "automacao-cobranca-saas-core"
        });
    });
    app.get("/v1/openapi.json", (_req, res) => {
        res.json((0, openapi_document_1.buildOpenApiDocument)());
    });
    const v1 = express_1.default.Router();
    v1.use(express_1.default.json({ limit: "2mb" }));
    v1.use(rate_limit_middleware_1.defaultRateLimiter);
    v1.use("/portal/auth/login", rate_limit_middleware_1.authRateLimiter);
    v1.use("/auth/token/mock", rate_limit_middleware_1.authRateLimiter);
    v1.use("/inbox/webhooks", rate_limit_middleware_1.webhookRateLimiter);
    v1.use("/invoices", rate_limit_middleware_1.invoicesRateLimiter);
    /** Portal NF: rotas montadas antes do tenant `public.tenants` — usam `automacao.tenants` + `portal.membership`. */
    v1.use("/portal", (0, portal_router_1.createPortalRouter)());
    v1.use((0, async_handler_1.asyncHandler)(tenant_resolution_middleware_1.tenantResolutionMiddleware));
    v1.use("/auth", auth_router_1.authRouter);
    v1.use("/tenants", tenant_router_1.tenantRouter);
    v1.use("/billing", billing_router_1.billingRouter);
    v1.use("/invoices", invoices_router_1.invoicesRouter);
    v1.use("/inbox", inbox_router_1.inboxRouter);
    app.use("/v1", v1);
    app.use((error, _req, res, _next) => {
        const message = error instanceof Error ? error.message : "Erro interno";
        res.status(500).json({
            error: "internal_error",
            message
        });
    });
    return app;
}
