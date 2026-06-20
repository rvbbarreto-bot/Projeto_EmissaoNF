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
exports.createEmissionGovernanceInternalRouter = createEmissionGovernanceInternalRouter;
const express_1 = __importStar(require("express"));
const evaluate_pre_emit_gate_1 = require("../../application/evaluate-pre-emit-gate");
const record_checklist_completion_1 = require("../../application/record-checklist-completion");
const automacao_governance_repository_1 = require("../../infrastructure/automacao-governance-repository");
const structured_log_1 = require("../../../../platform/logging/structured-log");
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
            error: "governance_internal_disabled",
            message: "Defina INTERNAL_AUTOMACAO_KEY (ou FISCAL_INTERNAL_KEY) para estes endpoints."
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
function createEmissionGovernanceInternalRouter(opts) {
    const r = (0, express_1.Router)();
    r.use(express_1.default.json({ limit: "512kb" }));
    let repo = opts?.governanceRepo ?? null;
    function getRepo() {
        if (!repo) {
            repo = new automacao_governance_repository_1.AutomacaoGovernanceRepository();
        }
        return repo;
    }
    r.post("/pre-emit-check", async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const body = req.body;
        if (!body?.automacao_tenant_id?.trim() || !body?.cnpj_emissor?.trim()) {
            res.status(400).json({ error: "invalid_body", message: "automacao_tenant_id e cnpj_emissor são obrigatórios." });
            return;
        }
        try {
            const result = await (0, evaluate_pre_emit_gate_1.evaluatePreEmitGate)({ automacao_tenant_id: body.automacao_tenant_id.trim(), cnpj_emissor: body.cnpj_emissor.trim() }, {
                fetchTenant: (id) => getRepo().fetchTenantGovernance(id),
                fetchLatestTemplate: () => getRepo().fetchLatestChecklistTemplate(),
                fetchCompletion: (tid, cnpj, ver) => getRepo().fetchChecklistCompletion(tid, cnpj, ver)
            });
            (0, structured_log_1.logFromRequest)(req, {
                level: result.ok ? "info" : "warn",
                event_code: result.ok ? "PRE_EMIT_GATE_OK" : "PRE_EMIT_GATE_BLOCKED",
                message: result.ok ? "Gate pré-emissão liberado." : "Gate pré-emissão bloqueado.",
                tenant_id: body.automacao_tenant_id.trim(),
                payload_redacted: {
                    ok: result.ok,
                    strict: "strict" in result ? result.strict : undefined,
                    blocked_codes: result.ok ? undefined : result.blocked_codes
                }
            });
            res.status(200).json(result);
        }
        catch (e) {
            const err = e;
            if (err.code === "42P01" || err.message?.includes("automacao")) {
                (0, structured_log_1.logFromRequest)(req, {
                    level: "error",
                    event_code: "PRE_EMIT_GATE_SCHEMA_ERROR",
                    message: "Schema automacao indisponível ou incompleto.",
                    tenant_id: body.automacao_tenant_id.trim()
                });
                res.status(503).json({
                    error: "automacao_unavailable",
                    message: "Execute migrações e garanta schema automacao.tenants no Postgres."
                });
                return;
            }
            (0, structured_log_1.logFromRequest)(req, {
                level: "error",
                event_code: "PRE_EMIT_GATE_ERROR",
                message: err.message ?? "erro",
                tenant_id: body.automacao_tenant_id.trim()
            });
            res.status(500).json({ error: "internal_error", message: err.message ?? "erro" });
        }
    });
    r.post("/checklist-completion", async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const body = req.body;
        if (!body?.automacao_tenant_id?.trim() ||
            !body?.cnpj_emissor?.trim() ||
            !body?.checklist_version?.trim() ||
            !body?.completed_by_label?.trim() ||
            !body?.answers ||
            typeof body.answers !== "object") {
            res.status(400).json({
                error: "invalid_body",
                message: "automacao_tenant_id, cnpj_emissor, checklist_version, completed_by_label e answers são obrigatórios."
            });
            return;
        }
        try {
            const out = await (0, record_checklist_completion_1.recordChecklistCompletion)(getRepo(), {
                automacao_tenant_id: body.automacao_tenant_id.trim(),
                cnpj_emissor: body.cnpj_emissor.trim(),
                checklist_version: body.checklist_version.trim(),
                answers: body.answers,
                completed_by_label: body.completed_by_label.trim(),
                completed_by_role: body.completed_by_role?.trim() ?? null,
                signature_note: body.signature_note?.trim() ?? null
            });
            if (!out.ok) {
                res.status(400).json(out);
                return;
            }
            (0, structured_log_1.logFromRequest)(req, {
                level: "info",
                event_code: "CHECKLIST_COMPLETION_RECORDED",
                message: "Checklist gravado.",
                tenant_id: body.automacao_tenant_id.trim(),
                payload_redacted: { checklist_version: body.checklist_version.trim() }
            });
            res.status(201).json({ ok: true });
        }
        catch (e) {
            const message = e instanceof Error ? e.message : "erro";
            res.status(500).json({ error: "internal_error", message });
        }
    });
    r.post("/accept-terms", async (req, res) => {
        if (!assertInternalKey(req, res)) {
            return;
        }
        const body = req.body;
        if (!body?.automacao_tenant_id?.trim() || !body?.terms_version?.trim() || !body?.accepted_by_label?.trim()) {
            res.status(400).json({
                error: "invalid_body",
                message: "automacao_tenant_id, terms_version e accepted_by_label são obrigatórios."
            });
            return;
        }
        try {
            const { rowCount } = await getRepo().getPool().query(`UPDATE automacao.tenants
            SET terms_of_service_version = $2,
                terms_of_service_accepted_at = now(),
                terms_of_service_accepted_by = $3
          WHERE id = $1`, [body.automacao_tenant_id.trim(), body.terms_version.trim(), body.accepted_by_label.trim()]);
            if (rowCount === 0) {
                res.status(404).json({ error: "tenant_not_found" });
                return;
            }
            (0, structured_log_1.logFromRequest)(req, {
                level: "info",
                event_code: "TERMS_ACCEPTED",
                message: "Termos aceitos.",
                tenant_id: body.automacao_tenant_id.trim(),
                payload_redacted: { terms_version: body.terms_version.trim() }
            });
            res.status(200).json({ ok: true });
        }
        catch (e) {
            const message = e instanceof Error ? e.message : "erro";
            res.status(500).json({ error: "internal_error", message });
        }
    });
    return r;
}
