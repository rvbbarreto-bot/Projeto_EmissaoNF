"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNfLifecycleInternalRouter = createNfLifecycleInternalRouter;
const express_1 = __importStar(require("express"));
const zod_1 = require("zod");
const async_handler_1 = require("../../../../platform/http/async-handler");
const structured_log_1 = require("../../../../platform/logging/structured-log");
const pool_1 = require("../../../../platform/persistence/pool");
const nf_lifecycle_repository_1 = require("../../infrastructure/nf-lifecycle-repository");
function resolveInternalAutomacaoKey() {
    const a = process.env.INTERNAL_AUTOMACAO_KEY?.trim();
    if (a) {
        return a;
    }
    return process.env.FISCAL_INTERNAL_KEY?.trim() || null;
}
function assertInternalKey(req, res) {
    const expected = resolveInternalAutomacaoKey();
    if (!expected) {
        res.status(503).json({
            error: "nf_lifecycle_internal_disabled",
            message: "Defina INTERNAL_AUTOMACAO_KEY (ou FISCAL_INTERNAL_KEY) para /internal/nf-lifecycle."
        });
        return false;
    }
    const sent = String(req.headers["x-internal-key"] ?? "").trim();
    if (sent !== expected) {
        res.status(401).json({ error: "unauthorized" });
        return false;
    }
    return true;
}
const tenantId = zod_1.z.string().uuid();
const idParam = zod_1.z.string().uuid();
const createBody = zod_1.z.object({
    tenant_id: tenantId,
    cnpj_emitente: zod_1.z.string().regex(/^\d{14}$/),
    operation_type: zod_1.z.enum(["EMIT", "CANCEL", "STATUS_SYNC", "XML_DOWNLOAD", "PDF_DOWNLOAD"]).optional().default("EMIT"),
    idempotency_key: zod_1.z.string().min(1).max(256),
    payload: zod_1.z.unknown()
});
const patchBody = zod_1.z.object({
    tenant_id: tenantId,
    payload: zod_1.z.unknown(),
    actor_user_id: zod_1.z.string().min(1).max(200).optional().nullable()
});
const onlyTenant = zod_1.z.object({ tenant_id: tenantId, actor_user_id: zod_1.z.string().min(1).max(200).optional().nullable() });
const confirmBody = zod_1.z.object({
    tenant_id: tenantId,
    user_id: zod_1.z.string().min(1).max(200).optional().nullable(),
    confirmation_text: zod_1.z.string().min(1).max(2000)
});
const fiscalApproveBody = zod_1.z.object({
    tenant_id: tenantId,
    approved_by: zod_1.z.string().min(1).max(200),
    comments: zod_1.z.string().max(4000).optional().nullable(),
    fiscal_rule_version: zod_1.z.number().int().positive().optional().nullable()
});
const processBody = zod_1.z.object({
    tenant_id: tenantId,
    provider: zod_1.z.string().min(1).max(64).optional().default("MOCK"),
    actor_user_id: zod_1.z.string().min(1).max(200).optional().nullable()
});
function errStatus(e) {
    const m = e instanceof Error ? e.message : String(e);
    if (m === "not_found") {
        return { code: "not_found", status: 404 };
    }
    if (m === "nf_lifecycle_structural_error") {
        return { code: m, status: 400 };
    }
    if (m === "nf_lifecycle_cnpj_mismatch") {
        return { code: m, status: 400 };
    }
    if (m === "nf_lifecycle_confirm_status" || m === "nf_lifecycle_request_invalid") {
        return { code: m, status: 409 };
    }
    if (m === "nf_lifecycle_patch_forbidden" || m === "nf_lifecycle_process_status" || m === "nf_lifecycle_no_queue" || m === "nf_lifecycle_queue_conflict") {
        return { code: m, status: 409 };
    }
    if (m.startsWith("nf_lifecycle_invalid_transition:") || m.startsWith("nf_queue_invalid_transition:")) {
        return { code: "invalid_transition", status: 409 };
    }
    return { code: "internal", status: 500 };
}
function createNfLifecycleInternalRouter() {
    const r = (0, express_1.Router)();
    r.use(express_1.default.json({ limit: "512kb" }));
    r.post("/issues", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const parsed = createBody.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "validation", details: parsed.error.flatten() });
        }
        const pool = (0, pool_1.getPool)();
        try {
            const out = await (0, nf_lifecycle_repository_1.insertNfIssue)(pool, {
                tenantId: parsed.data.tenant_id,
                cnpjEmitente: parsed.data.cnpj_emitente,
                operationType: parsed.data.operation_type,
                idempotencyKey: parsed.data.idempotency_key,
                rawPayload: parsed.data.payload
            });
            (0, structured_log_1.logFromRequest)(req, {
                level: "info",
                event_code: "NF_LIFECYCLE_CREATE",
                message: "NF issue criada ou idempotente.",
                payload_redacted: { issue_id: out.row.id, created: out.created }
            });
            return res.status(out.created ? 201 : 200).json({ issue: out.row, created: out.created });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            if (status === 500) {
                (0, structured_log_1.logFromRequest)(req, { level: "error", event_code: "NF_LIFECYCLE_ERR", message: String(e) });
            }
            return res.status(status).json({ error: code });
        }
    }));
    r.get("/issues/:id", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const t = tenantId.safeParse(req.query.tenant_id);
        if (!id.success || !t.success) {
            return res.status(400).json({ error: "validation" });
        }
        const row = await (0, nf_lifecycle_repository_1.getNfIssue)((0, pool_1.getPool)(), t.data, id.data);
        if (!row) {
            return res.status(404).json({ error: "not_found" });
        }
        return res.json({ issue: row });
    }));
    r.patch("/issues/:id", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = patchBody.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.patchNfIssuePayload)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                rawPayload: parsed.data.payload,
                actorUserId: parsed.data.actor_user_id ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/request-client-confirmation", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = onlyTenant.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.requestClientConfirmation)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                actorUserId: parsed.data.actor_user_id ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/client-confirm", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = confirmBody.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]?.trim() || null;
        const userAgent = String(req.headers["user-agent"] ?? "") || null;
        try {
            const out = await (0, nf_lifecycle_repository_1.clientConfirmNf)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                userId: parsed.data.user_id ?? null,
                ip,
                userAgent,
                confirmationText: parsed.data.confirmation_text
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/submit-fiscal-review", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = onlyTenant.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.submitFiscalReview)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                actorUserId: parsed.data.actor_user_id ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/fiscal-approve", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = fiscalApproveBody.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.fiscalApproveNf)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                approvedBy: parsed.data.approved_by,
                comments: parsed.data.comments ?? null,
                fiscalRuleVersion: parsed.data.fiscal_rule_version ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/enqueue", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = onlyTenant.safeParse(req.body);
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.enqueueNf)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                actorUserId: parsed.data.actor_user_id ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    r.post("/issues/:id/process-mock-success", (0, async_handler_1.asyncHandler)(async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const id = idParam.safeParse(req.params.id);
        const parsed = processBody.safeParse(req.body ?? {});
        if (!id.success || !parsed.success) {
            return res.status(400).json({ error: "validation" });
        }
        try {
            const out = await (0, nf_lifecycle_repository_1.processNfQueueMockSuccess)((0, pool_1.getPool)(), {
                tenantId: parsed.data.tenant_id,
                issueId: id.data,
                provider: parsed.data.provider,
                actorUserId: parsed.data.actor_user_id ?? null
            });
            return res.json({ issue: out });
        }
        catch (e) {
            const { code, status } = errStatus(e);
            return res.status(status).json({ error: code });
        }
    }));
    return r;
}
