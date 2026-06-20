import express, { Router } from "express";
import { evaluatePreEmitGate } from "../../application/evaluate-pre-emit-gate";
import { recordChecklistCompletion } from "../../application/record-checklist-completion";
import { AutomacaoGovernanceRepository } from "../../infrastructure/automacao-governance-repository";
import { logFromRequest } from "../../../../platform/logging/structured-log";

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

export type EmissionGovernanceRouterOptions = {
  governanceRepo?: AutomacaoGovernanceRepository;
};

export function createEmissionGovernanceInternalRouter(opts?: EmissionGovernanceRouterOptions): Router {
  const r = Router();
  r.use(express.json({ limit: "512kb" }));
  let repo: AutomacaoGovernanceRepository | null = opts?.governanceRepo ?? null;
  function getRepo(): AutomacaoGovernanceRepository {
    if (!repo) {
      repo = new AutomacaoGovernanceRepository();
    }
    return repo;
  }

  r.post("/pre-emit-check", async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const body = req.body as { automacao_tenant_id?: string; cnpj_emissor?: string };
    if (!body?.automacao_tenant_id?.trim() || !body?.cnpj_emissor?.trim()) {
      res.status(400).json({ error: "invalid_body", message: "automacao_tenant_id e cnpj_emissor são obrigatórios." });
      return;
    }

    try {
      const result = await evaluatePreEmitGate(
        { automacao_tenant_id: body.automacao_tenant_id.trim(), cnpj_emissor: body.cnpj_emissor.trim() },
        {
          fetchTenant: (id) => getRepo().fetchTenantGovernance(id),
          fetchLatestTemplate: () => getRepo().fetchLatestChecklistTemplate(),
          fetchCompletion: (tid, cnpj, ver) => getRepo().fetchChecklistCompletion(tid, cnpj, ver)
        }
      );

      logFromRequest(req, {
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
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      if (err.code === "42P01" || err.message?.includes("automacao")) {
        logFromRequest(req, {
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
      logFromRequest(req, {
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
    const body = req.body as RecordChecklistBody;
    if (
      !body?.automacao_tenant_id?.trim() ||
      !body?.cnpj_emissor?.trim() ||
      !body?.checklist_version?.trim() ||
      !body?.completed_by_label?.trim() ||
      !body?.answers ||
      typeof body.answers !== "object"
    ) {
      res.status(400).json({
        error: "invalid_body",
        message: "automacao_tenant_id, cnpj_emissor, checklist_version, completed_by_label e answers são obrigatórios."
      });
      return;
    }

    try {
      const out = await recordChecklistCompletion(getRepo(), {
        automacao_tenant_id: body.automacao_tenant_id.trim(),
        cnpj_emissor: body.cnpj_emissor.trim(),
        checklist_version: body.checklist_version.trim(),
        answers: body.answers as Record<string, { ok?: boolean; note?: string }>,
        completed_by_label: body.completed_by_label.trim(),
        completed_by_role: body.completed_by_role?.trim() ?? null,
        signature_note: body.signature_note?.trim() ?? null
      });
      if (!out.ok) {
        res.status(400).json(out);
        return;
      }
      logFromRequest(req, {
        level: "info",
        event_code: "CHECKLIST_COMPLETION_RECORDED",
        message: "Checklist gravado.",
        tenant_id: body.automacao_tenant_id.trim(),
        payload_redacted: { checklist_version: body.checklist_version.trim() }
      });
      res.status(201).json({ ok: true });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "erro";
      res.status(500).json({ error: "internal_error", message });
    }
  });

  r.post("/accept-terms", async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }
    const body = req.body as {
      automacao_tenant_id?: string;
      terms_version?: string;
      accepted_by_label?: string;
    };
    if (!body?.automacao_tenant_id?.trim() || !body?.terms_version?.trim() || !body?.accepted_by_label?.trim()) {
      res.status(400).json({
        error: "invalid_body",
        message: "automacao_tenant_id, terms_version e accepted_by_label são obrigatórios."
      });
      return;
    }
    try {
      const { rowCount } = await getRepo().getPool().query(
        `UPDATE automacao.tenants
            SET terms_of_service_version = $2,
                terms_of_service_accepted_at = now(),
                terms_of_service_accepted_by = $3
          WHERE id = $1`,
        [body.automacao_tenant_id.trim(), body.terms_version.trim(), body.accepted_by_label.trim()]
      );
      if (rowCount === 0) {
        res.status(404).json({ error: "tenant_not_found" });
        return;
      }
      logFromRequest(req, {
        level: "info",
        event_code: "TERMS_ACCEPTED",
        message: "Termos aceitos.",
        tenant_id: body.automacao_tenant_id.trim(),
        payload_redacted: { terms_version: body.terms_version.trim() }
      });
      res.status(200).json({ ok: true });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "erro";
      res.status(500).json({ error: "internal_error", message });
    }
  });

  return r;
}

type RecordChecklistBody = {
  automacao_tenant_id?: string;
  cnpj_emissor?: string;
  checklist_version?: string;
  answers?: unknown;
  completed_by_label?: string;
  completed_by_role?: string;
  signature_note?: string;
};
