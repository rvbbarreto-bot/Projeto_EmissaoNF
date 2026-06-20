import express, { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../../../platform/http/async-handler";
import { logFromRequest } from "../../../../platform/logging/structured-log";
import { getPool } from "../../../../platform/persistence/pool";
import {
  clientConfirmNf,
  enqueueNf,
  fiscalApproveNf,
  getNfIssue,
  insertNfIssue,
  patchNfIssuePayload,
  processNfQueueMockSuccess,
  requestClientConfirmation,
  submitFiscalReview
} from "../../infrastructure/nf-lifecycle-repository";

function resolveInternalAutomacaoKey(): string | null {
  const a = process.env.INTERNAL_AUTOMACAO_KEY?.trim();
  if (a) {
    return a;
  }
  return process.env.FISCAL_INTERNAL_KEY?.trim() || null;
}

function assertInternalKey(req: express.Request, res: express.Response): boolean {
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

const tenantId = z.string().uuid();
const idParam = z.string().uuid();

const createBody = z.object({
  tenant_id: tenantId,
  cnpj_emitente: z.string().regex(/^\d{14}$/),
  operation_type: z.enum(["EMIT", "CANCEL", "STATUS_SYNC", "XML_DOWNLOAD", "PDF_DOWNLOAD"]).optional().default("EMIT"),
  idempotency_key: z.string().min(1).max(256),
  payload: z.unknown()
});

const patchBody = z.object({
  tenant_id: tenantId,
  payload: z.unknown(),
  actor_user_id: z.string().min(1).max(200).optional().nullable()
});

const onlyTenant = z.object({ tenant_id: tenantId, actor_user_id: z.string().min(1).max(200).optional().nullable() });

const confirmBody = z.object({
  tenant_id: tenantId,
  user_id: z.string().min(1).max(200).optional().nullable(),
  confirmation_text: z.string().min(1).max(2000)
});

const fiscalApproveBody = z.object({
  tenant_id: tenantId,
  approved_by: z.string().min(1).max(200),
  comments: z.string().max(4000).optional().nullable(),
  fiscal_rule_version: z.number().int().positive().optional().nullable()
});

const processBody = z.object({
  tenant_id: tenantId,
  provider: z.string().min(1).max(64).optional().default("MOCK"),
  actor_user_id: z.string().min(1).max(200).optional().nullable()
});

function errStatus(e: unknown): { code: string; status: number } {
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

export function createNfLifecycleInternalRouter(): Router {
  const r = Router();
  r.use(express.json({ limit: "512kb" }));

  r.post("/issues", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const parsed = createBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "validation", details: parsed.error.flatten() });
    }
    const pool = getPool();
    try {
      const out = await insertNfIssue(pool, {
        tenantId: parsed.data.tenant_id,
        cnpjEmitente: parsed.data.cnpj_emitente,
        operationType: parsed.data.operation_type,
        idempotencyKey: parsed.data.idempotency_key,
        rawPayload: parsed.data.payload
      });
      logFromRequest(req, {
        level: "info",
        event_code: "NF_LIFECYCLE_CREATE",
        message: "NF issue criada ou idempotente.",
        payload_redacted: { issue_id: out.row.id, created: out.created }
      });
      return res.status(out.created ? 201 : 200).json({ issue: out.row, created: out.created });
    } catch (e) {
      const { code, status } = errStatus(e);
      if (status === 500) {
        logFromRequest(req, { level: "error", event_code: "NF_LIFECYCLE_ERR", message: String(e) });
      }
      return res.status(status).json({ error: code });
    }
  }));

  r.get("/issues/:id", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const t = tenantId.safeParse(req.query.tenant_id);
    if (!id.success || !t.success) {
      return res.status(400).json({ error: "validation" });
    }
    const row = await getNfIssue(getPool(), t.data, id.data);
    if (!row) {
      return res.status(404).json({ error: "not_found" });
    }
    return res.json({ issue: row });
  }));

  r.patch("/issues/:id", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = patchBody.safeParse(req.body);
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await patchNfIssuePayload(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        rawPayload: parsed.data.payload,
        actorUserId: parsed.data.actor_user_id ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/request-client-confirmation", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = onlyTenant.safeParse(req.body);
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await requestClientConfirmation(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        actorUserId: parsed.data.actor_user_id ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/client-confirm", asyncHandler(async (req, res) => {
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
      const out = await clientConfirmNf(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        userId: parsed.data.user_id ?? null,
        ip,
        userAgent,
        confirmationText: parsed.data.confirmation_text
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/submit-fiscal-review", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = onlyTenant.safeParse(req.body);
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await submitFiscalReview(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        actorUserId: parsed.data.actor_user_id ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/fiscal-approve", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = fiscalApproveBody.safeParse(req.body);
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await fiscalApproveNf(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        approvedBy: parsed.data.approved_by,
        comments: parsed.data.comments ?? null,
        fiscalRuleVersion: parsed.data.fiscal_rule_version ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/enqueue", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = onlyTenant.safeParse(req.body);
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await enqueueNf(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        actorUserId: parsed.data.actor_user_id ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  r.post("/issues/:id/process-mock-success", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const id = idParam.safeParse(req.params.id);
    const parsed = processBody.safeParse(req.body ?? {});
    if (!id.success || !parsed.success) {
      return res.status(400).json({ error: "validation" });
    }
    try {
      const out = await processNfQueueMockSuccess(getPool(), {
        tenantId: parsed.data.tenant_id,
        issueId: id.data,
        provider: parsed.data.provider,
        actorUserId: parsed.data.actor_user_id ?? null
      });
      return res.json({ issue: out });
    } catch (e) {
      const { code, status } = errStatus(e);
      return res.status(status).json({ error: code });
    }
  }));

  return r;
}
