import { randomUUID } from "crypto";
import { Router } from "express";
import { z } from "zod";
import { evaluatePreEmitGate } from "../../../nf-emissao/application/evaluate-pre-emit-gate";
import { AutomacaoGovernanceRepository } from "../../../nf-emissao/infrastructure/automacao-governance-repository";
import { asyncHandler } from "../../../../platform/http/async-handler";
import { authJwtMiddleware } from "../../../../platform/http/middleware/auth-jwt-middleware";
import { requireRoles } from "../../../../platform/http/middleware/rbac-middleware";
import { getPool } from "../../../../platform/persistence/pool";
import { validateNfPayloadV1 } from "../../../nf-lifecycle/application/validate-nf-payload-v1";
import { mapIssueStatusToPublic } from "../../application/invoice-status";
import {
  isMockFocusGateway,
  resolveFiscalProviderGateway
} from "../../infrastructure/focus-nfe-gateway";
import {
  clientConfirmNf,
  enqueueNf,
  fiscalApproveNf,
  getNfIssue,
  insertNfIssue,
  processNfQueueProviderResult,
  requestClientConfirmation,
  submitFiscalReview
} from "../../../nf-lifecycle/infrastructure/nf-lifecycle-repository";

let governanceRepo: AutomacaoGovernanceRepository | null = null;

function getGovernanceRepo(): AutomacaoGovernanceRepository {
  if (!governanceRepo) {
    governanceRepo = new AutomacaoGovernanceRepository();
  }
  return governanceRepo;
}

const docType = z.enum(["NFSE", "NFE", "NFCE"]);
const envType = z.enum(["homologation", "production"]);

const createInvoiceBody = z.object({
  company_id: z.string().uuid(),
  cnpj_emitente: z.string().regex(/^\d{14}$/),
  document_type: docType,
  environment: envType,
  template_version_id: z.string().uuid(),
  customer: z.object({
    name: z.string().min(1),
    document: z.string().min(1),
    email: z.string().email(),
    address: z.record(z.unknown()).optional().default({})
  }),
  items: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.number().positive(),
        unit_value: z.number().positive(),
        service_code: z.string().min(1)
      })
    )
    .min(1),
  additional_info: z.string().optional().default(""),
  payload: z
    .object({
      razao_social_prestador: z.string().min(1),
      municipio_prestador_ibge: z.string().min(6),
      municipio_tomador_ibge: z.string().min(6),
      competencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
      natureza_operacao: z.string().min(1),
      regime_tributario: z.string().min(1)
    })
    .optional()
});

const confirmBody = z.object({
  confirmation_text: z.string().min(1).max(2000)
});

const fiscalApproveBody = z.object({
  comments: z.string().max(4000).optional().nullable(),
  fiscal_rule_version: z.number().int().positive().optional().nullable()
});

function buildNfPayloadFromCreate(body: z.infer<typeof createInvoiceBody>) {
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

function actorLabel(req: { authContext?: { userId?: string } }): string {
  const uid = req.authContext?.userId?.trim();
  return uid ? `jwt:${uid}` : "jwt:anonymous";
}

export const invoicesRouter = Router();

invoicesRouter.post(
  "/",
  authJwtMiddleware,
  requireRoles("owner", "admin", "finance", "service_account"),
  asyncHandler(async (req, res) => {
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
    const result = await insertNfIssue(getPool(), {
      tenantId,
      cnpjEmitente: parsed.data.cnpj_emitente,
      operationType: "EMIT",
      idempotencyKey,
      rawPayload: payload
    });
    res.status(result.created ? 201 : 200).json({
      invoice_id: result.row.id,
      status: mapIssueStatusToPublic(result.row.status)
    });
  })
);

/** Somente validação técnica do payload + pedido de confirmação ao cliente (sem confirmação nem aprovação fiscal). */
invoicesRouter.post(
  "/:invoiceId/validate",
  authJwtMiddleware,
  requireRoles("owner", "admin", "finance", "service_account"),
  asyncHandler(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
      res.status(400).json({ error: "tenant_missing" });
      return;
    }
    const invoiceId = z.string().uuid().parse(req.params.invoiceId);
    const issue = await getNfIssue(getPool(), tenantId, invoiceId);
    if (!issue) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const structural = validateNfPayloadV1(issue.payload);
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
    const after = await requestClientConfirmation(getPool(), {
      tenantId,
      issueId: invoiceId,
      actorUserId: actorLabel(req)
    });
    res.json({
      status: "PENDING_CLIENT_CONFIRMATION",
      invoice_status: mapIssueStatusToPublic(after.status),
      nf_issue_status: after.status,
      message:
        "Validacao tecnica concluida. Proximo passo obrigatorio: POST /v1/invoices/:invoiceId/confirm com confirmation_text."
    });
  })
);

invoicesRouter.post(
  "/:invoiceId/confirm",
  authJwtMiddleware,
  requireRoles("owner", "admin", "finance"),
  asyncHandler(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
      res.status(400).json({ error: "tenant_missing" });
      return;
    }
    const invoiceId = z.string().uuid().parse(req.params.invoiceId);
    const parsed = confirmBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: "validation_error", details: parsed.error.flatten() });
      return;
    }
    try {
      const after = await clientConfirmNf(getPool(), {
        tenantId,
        issueId: invoiceId,
        userId: actorLabel(req),
        ip: req.ip ?? null,
        userAgent: String(req.headers["user-agent"] ?? "") || null,
        confirmationText: parsed.data.confirmation_text
      });
      res.json({
        status: "CLIENT_CONFIRMED",
        invoice_status: mapIssueStatusToPublic(after.status),
        nf_issue_status: after.status,
        message: "Confirmação registrada. Envie para revisão fiscal com POST .../submit-fiscal-review."
      });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m === "nf_lifecycle_confirm_status") {
        res.status(409).json({ error: m, message: "NF não está aguardando confirmação do cliente." });
        return;
      }
      throw e;
    }
  })
);

invoicesRouter.post(
  "/:invoiceId/submit-fiscal-review",
  authJwtMiddleware,
  requireRoles("owner", "admin", "finance", "fiscal_approver"),
  asyncHandler(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
      res.status(400).json({ error: "tenant_missing" });
      return;
    }
    const invoiceId = z.string().uuid().parse(req.params.invoiceId);
    try {
      const after = await submitFiscalReview(getPool(), {
        tenantId,
        issueId: invoiceId,
        actorUserId: actorLabel(req)
      });
      res.json({
        status: "PENDING_FISCAL_REVIEW",
        invoice_status: mapIssueStatusToPublic(after.status),
        nf_issue_status: after.status,
        message: "Aguardando aprovação fiscal explícita (perfil fiscal_approver, owner ou admin)."
      });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.startsWith("nf_lifecycle_invalid_transition")) {
        res.status(409).json({ error: "invalid_transition", message: m });
        return;
      }
      throw e;
    }
  })
);

invoicesRouter.post(
  "/:invoiceId/fiscal-approve",
  authJwtMiddleware,
  requireRoles("owner", "admin", "fiscal_approver"),
  asyncHandler(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
      res.status(400).json({ error: "tenant_missing" });
      return;
    }
    const invoiceId = z.string().uuid().parse(req.params.invoiceId);
    const parsed = fiscalApproveBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(422).json({ error: "validation_error", details: parsed.error.flatten() });
      return;
    }
    try {
      const after = await fiscalApproveNf(getPool(), {
        tenantId,
        issueId: invoiceId,
        approvedBy: actorLabel(req),
        comments: parsed.data.comments ?? null,
        fiscalRuleVersion: parsed.data.fiscal_rule_version ?? null
      });
      res.json({
        status: "APPROVED_FOR_ISSUE",
        invoice_status: mapIssueStatusToPublic(after.status),
        nf_issue_status: after.status,
        message: "Aprovação fiscal registrada. Emissão real exige POST .../send com provedor configurado."
      });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.startsWith("nf_lifecycle_invalid_transition")) {
        res.status(409).json({ error: "invalid_transition", message: m });
        return;
      }
      throw e;
    }
  })
);

invoicesRouter.post(
  "/:invoiceId/send",
  authJwtMiddleware,
  requireRoles("owner", "admin", "finance", "fiscal_approver", "service_account"),
  asyncHandler(async (req, res) => {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
      res.status(400).json({ error: "tenant_missing" });
      return;
    }
    const invoiceId = z.string().uuid().parse(req.params.invoiceId);
    const issue = await getNfIssue(getPool(), tenantId, invoiceId);
    if (!issue) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const governance = getGovernanceRepo();
    const gate = await evaluatePreEmitGate(
      { automacao_tenant_id: tenantId, cnpj_emissor: issue.cnpj_emitente },
      {
        fetchTenant: (id) => governance.fetchTenantGovernance(id),
        fetchLatestTemplate: () => governance.fetchLatestChecklistTemplate(),
        fetchCompletion: (tid, cnpj, ver) => governance.fetchChecklistCompletion(tid, cnpj, ver)
      }
    );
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
      gateway = resolveFiscalProviderGateway();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      res.status(503).json({
        error: "focus_gateway_misconfigured",
        message: msg
      });
      return;
    }

    if (process.env.NODE_ENV === "production" && isMockFocusGateway(gateway)) {
      res.status(422).json({
        error: "focus_mock_forbidden_in_production",
        message:
          "Emissão com gateway Focus em modo simulado não é permitida em NODE_ENV=production. Configure FOCUS_GATEWAY_MODE=live e credenciais."
      });
      return;
    }

    if (isMockFocusGateway(gateway)) {
      res.setHeader("x-emission-mode", "simulated");
    }

    try {
      await enqueueNf(getPool(), { tenantId, issueId: invoiceId, actorUserId: actorLabel(req) });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.includes("nf_lifecycle_invalid_transition") || m.includes("nf_lifecycle_queue_conflict")) {
        res.status(409).json({
          error: "emission_precondition_failed",
          message:
            "A NF precisa estar em APPROVED_FOR_ISSUE (confirmação do cliente, checklist/termos quando exigidos e aprovação fiscal)."
        });
        return;
      }
      throw e;
    }

    const providerResult = await gateway.issueInvoice({
      ref: issue.id || randomUUID(),
      payload: issue.payload,
      environment: "homologation"
    });
    const processed = await processNfQueueProviderResult(getPool(), {
      tenantId,
      issueId: invoiceId,
      provider: "FOCUS_NFE",
      actorUserId: actorLabel(req),
      providerStatusCode: providerResult.statusCode,
      providerResponseBody: providerResult.responseBody
    });
    const body: Record<string, unknown> = {
      status: mapIssueStatusToPublic(processed.status),
      provider_ref: providerResult.providerRef
    };
    if (isMockFocusGateway(gateway)) {
      body.emission_simulated = true;
    }
    res.status(202).json(body);
  })
);
