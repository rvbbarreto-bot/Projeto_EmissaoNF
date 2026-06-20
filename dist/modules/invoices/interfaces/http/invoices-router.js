"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoicesRouter = void 0;
const crypto_1 = require("crypto");
const express_1 = require("express");
const zod_1 = require("zod");
const evaluate_pre_emit_gate_1 = require("../../../nf-emissao/application/evaluate-pre-emit-gate");
const automacao_governance_repository_1 = require("../../../nf-emissao/infrastructure/automacao-governance-repository");
const async_handler_1 = require("../../../../platform/http/async-handler");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const rbac_middleware_1 = require("../../../../platform/http/middleware/rbac-middleware");
const pool_1 = require("../../../../platform/persistence/pool");
const validate_nf_payload_v1_1 = require("../../../nf-lifecycle/application/validate-nf-payload-v1");
const invoice_status_1 = require("../../application/invoice-status");
const focus_nfe_gateway_1 = require("../../infrastructure/focus-nfe-gateway");
const nf_lifecycle_repository_1 = require("../../../nf-lifecycle/infrastructure/nf-lifecycle-repository");
let governanceRepo = null;
function getGovernanceRepo() {
    if (!governanceRepo) {
        governanceRepo = new automacao_governance_repository_1.AutomacaoGovernanceRepository();
    }
    return governanceRepo;
}
const docType = zod_1.z.enum(["NFSE", "NFE", "NFCE"]);
const envType = zod_1.z.enum(["homologation", "production"]);
const createInvoiceBody = zod_1.z.object({
    company_id: zod_1.z.string().uuid(),
    cnpj_emitente: zod_1.z.string().regex(/^\d{14}$/),
    document_type: docType,
    environment: envType,
    template_version_id: zod_1.z.string().uuid(),
    customer: zod_1.z.object({
        name: zod_1.z.string().min(1),
        document: zod_1.z.string().min(1),
        email: zod_1.z.string().email(),
        address: zod_1.z.record(zod_1.z.unknown()).optional().default({})
    }),
    items: zod_1.z
        .array(zod_1.z.object({
        description: zod_1.z.string().min(1),
        quantity: zod_1.z.number().positive(),
        unit_value: zod_1.z.number().positive(),
        service_code: zod_1.z.string().min(1)
    }))
        .min(1),
    additional_info: zod_1.z.string().optional().default(""),
    payload: zod_1.z
        .object({
        razao_social_prestador: zod_1.z.string().min(1),
        municipio_prestador_ibge: zod_1.z.string().min(6),
        municipio_tomador_ibge: zod_1.z.string().min(6),
        competencia: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
        natureza_operacao: zod_1.z.string().min(1),
        regime_tributario: zod_1.z.string().min(1)
    })
        .optional()
});
const confirmBody = zod_1.z.object({
    confirmation_text: zod_1.z.string().min(1).max(2000)
});
const fiscalApproveBody = zod_1.z.object({
    comments: zod_1.z.string().max(4000).optional().nullable(),
    fiscal_rule_version: zod_1.z.number().int().positive().optional().nullable()
});
function buildNfPayloadFromCreate(body) {
    const item0 = body.items[0];
    return {
        cnpj_prestador: body.cnpj_emitente,
        razao_social_prestador: body.payload?.razao_social_prestador ?? "Prestador",
        municipio_prestador_ibge: body.payload?.municipio_prestador_ibge ?? "0000000",
        documento_tomador: body.customer.document,
        nome_tomador: body.customer.name,
        municipio_tomador_ibge: body.payload?.municipio_tomador_ibge ?? "0000000",
        descricao_servico: item0.description,
        codigo_servico: item0.service_code,
        valor_servico: Number((item0.quantity * item0.unit_value).toFixed(2)),
        competencia: body.payload?.competencia ?? new Date().toISOString().slice(0, 10),
        natureza_operacao: body.payload?.natureza_operacao ?? "servico",
        regime_tributario: body.payload?.regime_tributario ?? "simples",
        email_envio: body.customer.email
    };
}
function actorLabel(req) {
    const uid = req.authContext?.userId?.trim();
    return uid ? `jwt:${uid}` : "jwt:anonymous";
}
exports.invoicesRouter = (0, express_1.Router)();
exports.invoicesRouter.post("/", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const idempotencyKey = req.header("idempotency-key")?.trim();
    if (!idempotencyKey) {
        res.status(400).json({ error: "idempotency_key_required" });
        return;
    }
    const parsed = createInvoiceBody.safeParse(req.body);
    if (!parsed.success) {
        res.status(422).json({ error: "validation_error", details: parsed.error.flatten() });
        return;
    }
    const payload = buildNfPayloadFromCreate(parsed.data);
    const result = await (0, nf_lifecycle_repository_1.insertNfIssue)((0, pool_1.getPool)(), {
        tenantId,
        cnpjEmitente: parsed.data.cnpj_emitente,
        operationType: "EMIT",
        idempotencyKey,
        rawPayload: payload
    });
    res.status(result.created ? 201 : 200).json({
        invoice_id: result.row.id,
        status: (0, invoice_status_1.mapIssueStatusToPublic)(result.row.status)
    });
}));
/** Somente validação técnica do payload + pedido de confirmação ao cliente (sem confirmação nem aprovação fiscal). */
exports.invoicesRouter.post("/:invoiceId/validate", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const invoiceId = zod_1.z.string().uuid().parse(req.params.invoiceId);
    const issue = await (0, nf_lifecycle_repository_1.getNfIssue)((0, pool_1.getPool)(), tenantId, invoiceId);
    if (!issue) {
        res.status(404).json({ error: "not_found" });
        return;
    }
    const structural = (0, validate_nf_payload_v1_1.validateNfPayloadV1)(issue.payload);
    if (!structural.ok) {
        res.json({
            status: "BLOCKED",
            errors: structural.errors.map((e) => ({
                code: e.message.includes("Código de serviço") ? "NFS002" : "VALIDATION",
                message: e.message,
                severity: "blocking"
            })),
            warnings: []
        });
        return;
    }
    const after = await (0, nf_lifecycle_repository_1.requestClientConfirmation)((0, pool_1.getPool)(), {
        tenantId,
        issueId: invoiceId,
        actorUserId: actorLabel(req)
    });
    res.json({
        status: "PENDING_CLIENT_CONFIRMATION",
        invoice_status: (0, invoice_status_1.mapIssueStatusToPublic)(after.status),
        nf_issue_status: after.status,
        message: "Validacao tecnica concluida. Proximo passo obrigatorio: POST /v1/invoices/:invoiceId/confirm com confirmation_text."
    });
}));
exports.invoicesRouter.post("/:invoiceId/confirm", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const invoiceId = zod_1.z.string().uuid().parse(req.params.invoiceId);
    const parsed = confirmBody.safeParse(req.body);
    if (!parsed.success) {
        res.status(422).json({ error: "validation_error", details: parsed.error.flatten() });
        return;
    }
    try {
        const after = await (0, nf_lifecycle_repository_1.clientConfirmNf)((0, pool_1.getPool)(), {
            tenantId,
            issueId: invoiceId,
            userId: actorLabel(req),
            ip: req.ip ?? null,
            userAgent: String(req.headers["user-agent"] ?? "") || null,
            confirmationText: parsed.data.confirmation_text
        });
        res.json({
            status: "CLIENT_CONFIRMED",
            invoice_status: (0, invoice_status_1.mapIssueStatusToPublic)(after.status),
            nf_issue_status: after.status,
            message: "Confirmação registrada. Envie para revisão fiscal com POST .../submit-fiscal-review."
        });
    }
    catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        if (m === "nf_lifecycle_confirm_status") {
            res.status(409).json({ error: m, message: "NF não está aguardando confirmação do cliente." });
            return;
        }
        throw e;
    }
}));
exports.invoicesRouter.post("/:invoiceId/submit-fiscal-review", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "fiscal_approver"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const invoiceId = zod_1.z.string().uuid().parse(req.params.invoiceId);
    try {
        const after = await (0, nf_lifecycle_repository_1.submitFiscalReview)((0, pool_1.getPool)(), {
            tenantId,
            issueId: invoiceId,
            actorUserId: actorLabel(req)
        });
        res.json({
            status: "PENDING_FISCAL_REVIEW",
            invoice_status: (0, invoice_status_1.mapIssueStatusToPublic)(after.status),
            nf_issue_status: after.status,
            message: "Aguardando aprovação fiscal explícita (perfil fiscal_approver, owner ou admin)."
        });
    }
    catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        if (m.startsWith("nf_lifecycle_invalid_transition")) {
            res.status(409).json({ error: "invalid_transition", message: m });
            return;
        }
        throw e;
    }
}));
exports.invoicesRouter.post("/:invoiceId/fiscal-approve", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "fiscal_approver"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const invoiceId = zod_1.z.string().uuid().parse(req.params.invoiceId);
    const parsed = fiscalApproveBody.safeParse(req.body ?? {});
    if (!parsed.success) {
        res.status(422).json({ error: "validation_error", details: parsed.error.flatten() });
        return;
    }
    try {
        const after = await (0, nf_lifecycle_repository_1.fiscalApproveNf)((0, pool_1.getPool)(), {
            tenantId,
            issueId: invoiceId,
            approvedBy: actorLabel(req),
            comments: parsed.data.comments ?? null,
            fiscalRuleVersion: parsed.data.fiscal_rule_version ?? null
        });
        res.json({
            status: "APPROVED_FOR_ISSUE",
            invoice_status: (0, invoice_status_1.mapIssueStatusToPublic)(after.status),
            nf_issue_status: after.status,
            message: "Aprovação fiscal registrada. Emissão real exige POST .../send com provedor configurado."
        });
    }
    catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        if (m.startsWith("nf_lifecycle_invalid_transition")) {
            res.status(409).json({ error: "invalid_transition", message: m });
            return;
        }
        throw e;
    }
}));
exports.invoicesRouter.post("/:invoiceId/send", auth_jwt_middleware_1.authJwtMiddleware, (0, rbac_middleware_1.requireRoles)("owner", "admin", "finance", "fiscal_approver", "service_account"), (0, async_handler_1.asyncHandler)(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(400).json({ error: "tenant_missing" });
        return;
    }
    const invoiceId = zod_1.z.string().uuid().parse(req.params.invoiceId);
    const issue = await (0, nf_lifecycle_repository_1.getNfIssue)((0, pool_1.getPool)(), tenantId, invoiceId);
    if (!issue) {
        res.status(404).json({ error: "not_found" });
        return;
    }
    const governance = getGovernanceRepo();
    const gate = await (0, evaluate_pre_emit_gate_1.evaluatePreEmitGate)({ automacao_tenant_id: tenantId, cnpj_emissor: issue.cnpj_emitente }, {
        fetchTenant: (id) => governance.fetchTenantGovernance(id),
        fetchLatestTemplate: () => governance.fetchLatestChecklistTemplate(),
        fetchCompletion: (tid, cnpj, ver) => governance.fetchChecklistCompletion(tid, cnpj, ver)
    });
    if (!gate.ok) {
        res.status(422).json({
            error: "pre_emit_gate_blocked",
            blocked_codes: gate.blocked_codes,
            detail: gate.detail,
            checklist_version: gate.checklist_version
        });
        return;
    }
    let gateway;
    try {
        gateway = (0, focus_nfe_gateway_1.resolveFiscalProviderGateway)();
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        res.status(503).json({
            error: "focus_gateway_misconfigured",
            message: msg
        });
        return;
    }
    if (process.env.NODE_ENV === "production" && (0, focus_nfe_gateway_1.isMockFocusGateway)(gateway)) {
        res.status(422).json({
            error: "focus_mock_forbidden_in_production",
            message: "Emissão com gateway Focus em modo simulado não é permitida em NODE_ENV=production. Configure FOCUS_GATEWAY_MODE=live e credenciais."
        });
        return;
    }
    if ((0, focus_nfe_gateway_1.isMockFocusGateway)(gateway)) {
        res.setHeader("x-emission-mode", "simulated");
    }
    try {
        await (0, nf_lifecycle_repository_1.enqueueNf)((0, pool_1.getPool)(), { tenantId, issueId: invoiceId, actorUserId: actorLabel(req) });
    }
    catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        if (m.includes("nf_lifecycle_invalid_transition") || m.includes("nf_lifecycle_queue_conflict")) {
            res.status(409).json({
                error: "emission_precondition_failed",
                message: "A NF precisa estar em APPROVED_FOR_ISSUE (confirmação do cliente, checklist/termos quando exigidos e aprovação fiscal)."
            });
            return;
        }
        throw e;
    }
    const providerResult = await gateway.issueInvoice({
        ref: issue.id || (0, crypto_1.randomUUID)(),
        payload: issue.payload,
        environment: "homologation"
    });
    const processed = await (0, nf_lifecycle_repository_1.processNfQueueProviderResult)((0, pool_1.getPool)(), {
        tenantId,
        issueId: invoiceId,
        provider: "FOCUS_NFE",
        actorUserId: actorLabel(req),
        providerStatusCode: providerResult.statusCode,
        providerResponseBody: providerResult.responseBody
    });
    const body = {
        status: (0, invoice_status_1.mapIssueStatusToPublic)(processed.status),
        provider_ref: providerResult.providerRef
    };
    if ((0, focus_nfe_gateway_1.isMockFocusGateway)(gateway)) {
        body.emission_simulated = true;
    }
    res.status(202).json(body);
}));
