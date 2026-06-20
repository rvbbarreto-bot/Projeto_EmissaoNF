import express, { Router } from "express";
import { logFromRequest } from "../../../../platform/logging/structured-log";
import { getPool } from "../../../../platform/persistence/pool";
import { parseFiscalMatrixCsv } from "../../../fiscal-matrix/application/parse-fiscal-matrix-csv";
import type { FiscalMatrixRow } from "../../../fiscal-matrix/application/resolve-parameter-matrix";
import { insertAutomacaoTenantPilot } from "../../../tenant-provisioning/infrastructure/automacao-tenant-insert";
import { PublicTenantAdminRepository } from "../../infrastructure/public-tenant-admin-repository";
import { mountRtFiscalDeterministicAdminRoutes } from "../../../rt-fiscal-deterministic/interfaces/http/rt-fiscal-admin-routes";

export type InternalAdminRouterOptions = {
  tenantRepo?: PublicTenantAdminRepository;
};

function assertPlatformAdmin(req: express.Request, res: express.Response): boolean {
  const expected = process.env.PLATFORM_ADMIN_TOKEN?.trim();
  if (!expected) {
    res.status(503).json({
      error: "admin_disabled",
      message: "Defina PLATFORM_ADMIN_TOKEN para habilitar o admin interno."
    });
    return false;
  }
  const sent = String(req.headers["x-platform-admin-token"] ?? "").trim();
  if (sent !== expected) {
    res.status(401).json({ error: "unauthorized" });
    return false;
  }
  return true;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MATRIX_UPSERT_SQL = `INSERT INTO automacao.fiscal_parameter_matrix_row (
  matrix_version,
  ibge_municipio_code,
  codigo_servico,
  regime_tributario,
  vigencia_inicio,
  vigencia_fim,
  aliquota_iss,
  source_label
) VALUES ($1, $2, $3, $4, $5::date, $6::date, $7::numeric, $8)
ON CONFLICT ON CONSTRAINT uq_fiscal_matrix_natural
DO UPDATE SET
  aliquota_iss = EXCLUDED.aliquota_iss,
  source_label = EXCLUDED.source_label`;

function matrixRowValues(row: FiscalMatrixRow): unknown[] {
  return [
    row.matrix_version,
    row.ibge_municipio_code,
    row.codigo_servico,
    row.regime_tributario,
    row.vigencia_inicio,
    row.vigencia_fim,
    row.aliquota_iss,
    row.source_label
  ];
}

export function createInternalAdminRouter(opts?: InternalAdminRouterOptions): Router {
  const r = Router();
  r.use(express.json({ limit: "128kb" }));
  const matrixJson = express.json({ limit: "2mb" });
  let repo: PublicTenantAdminRepository | null = opts?.tenantRepo ?? null;
  function getRepo(): PublicTenantAdminRepository {
    if (!repo) {
      repo = new PublicTenantAdminRepository();
    }
    return repo;
  }

  r.get("/health", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const t0 = Date.now();
    try {
      await getRepo().ping();
      const latency_ms = Date.now() - t0;
      logFromRequest(req, {
        level: "info",
        event_code: "ADMIN_HEALTH_OK",
        message: "Health check interno.",
        payload_redacted: { latency_ms }
      });
      res.json({
        status: "ok",
        database: { reachable: true, latency_ms },
        service: "automacao-cobranca-saas-core"
      });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "erro";
      logFromRequest(req, {
        level: "error",
        event_code: "ADMIN_HEALTH_FAIL",
        message,
        payload_redacted: {}
      });
      res.status(503).json({
        status: "degraded",
        database: { reachable: false, message }
      });
    }
  });

  r.get("/tenants", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
    const rows = await getRepo().listTenants(limit);
    logFromRequest(req, {
      level: "info",
      event_code: "ADMIN_LIST_TENANTS",
      message: "Listagem de tenants public.",
      payload_redacted: { count: rows.length }
    });
    res.json({ tenants: rows });
  });

  r.post("/tenants/:tenantId/suspend", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const tenantId = req.params.tenantId;
    if (!UUID_RE.test(tenantId)) {
      res.status(400).json({ error: "invalid_tenant_id" });
      return;
    }
    const reason = String((req.body as { reason?: string })?.reason ?? "").trim() || "suspend_requested";
    const ok = await getRepo().suspendTenant(tenantId, reason);
    if (!ok) {
      res.status(404).json({ error: "tenant_not_found_or_already_suspended" });
      return;
    }
    logFromRequest(req, {
      level: "warn",
      event_code: "ADMIN_TENANT_SUSPENDED",
      message: "Tenant suspenso.",
      tenant_id: tenantId,
      payload_redacted: { reason_length: reason.length }
    });
    res.json({ ok: true, tenant_id: tenantId, status: "suspended" });
  });

  /** Épico E.1 v0: criar `automacao.tenants` (operador Exeq), com RD-01 no strict. */
  r.post("/automacao-tenants", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const body = req.body as {
      slug?: string;
      nome?: string;
      commercial_pilot_assisted?: boolean;
    };
    const slug = String(body?.slug ?? "").trim();
    const nome = String(body?.nome ?? "").trim();
    if (!slug || !nome) {
      res.status(400).json({ error: "invalid_body", message: "slug e nome são obrigatórios." });
      return;
    }
    const commercial = body?.commercial_pilot_assisted === true;
    try {
      const pool = getPool();
      const { id } = await insertAutomacaoTenantPilot(pool, {
        slug,
        nome,
        commercialPilotAssisted: commercial
      });
      logFromRequest(req, {
        level: "info",
        event_code: "ADMIN_AUTOMACAO_TENANT_CREATED",
        message: "Tenant automacao criado via admin interno.",
        payload_redacted: { slug_length: slug.length, commercial_pilot: commercial }
      });
      res.status(201).json({ id, slug, nome, strict_emission_enabled: commercial });
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      if (err.code === "23505") {
        res.status(409).json({ error: "slug_conflict", message: "Slug já existente em automacao.tenants." });
        return;
      }
      if (err.code === "42P01" || err.message?.toLowerCase().includes("automacao")) {
        res.status(503).json({
          error: "schema_incomplete",
          message: "Aplique migrações Wave 1 (012) em automacao.tenants antes de criar tenant."
        });
        return;
      }
      const message = e instanceof Error ? e.message : "erro";
      res.status(500).json({ error: "internal_error", message });
    }
  });

  /** Épico F.2 mínimo: leitura operacional para dashboard futuro. */
  r.get("/metrics", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const mem = process.memoryUsage();
    const t0 = Date.now();
    let db_ok = false;
    let db_latency_ms: number | null = null;
    try {
      await getRepo().ping();
      db_ok = true;
      db_latency_ms = Date.now() - t0;
    } catch {
      db_ok = false;
    }
    res.json({
      service: "automacao-cobranca-saas-core",
      process: {
        uptime_seconds: Math.round(process.uptime()),
        rss_bytes: mem.rss,
        heap_used_bytes: mem.heapUsed
      },
      database: { reachable: db_ok, latency_ms: db_latency_ms }
    });
  });

  /** Épico C.1 mínimo: listagem de linhas de auditoria fiscal (V11A) se a tabela existir. */
  r.get("/fiscal-audit-log", async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const tenantId = String(req.query.tenant_id ?? "").trim() || null;
    const refNf = String(req.query.ref_nf ?? "").trim() || null;
    try {
      const pool = getPool();
      let q =
        "SELECT id, tenant_id, ref_nf, status, motivo_bloqueio, created_at FROM automacao.fiscal_audit_log ";
      const params: unknown[] = [];
      if (tenantId && refNf) {
        q += "WHERE tenant_id = $1 AND ref_nf = $2 ";
        params.push(tenantId, refNf);
      } else if (tenantId) {
        q += "WHERE tenant_id = $1 ";
        params.push(tenantId);
      } else if (refNf) {
        q += "WHERE ref_nf = $1 ";
        params.push(refNf);
      }
      q += `ORDER BY created_at DESC LIMIT $${params.length + 1}`;
      params.push(limit);
      const { rows } = await pool.query(q, params);
      res.json({ entries: rows, limit });
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      if (err.code === "42P01") {
        res.status(503).json({
          error: "fiscal_audit_log_unavailable",
          message: "Tabela automacao.fiscal_audit_log inexistente neste Postgres (aplique migração 006+)."
        });
        return;
      }
      const message = e instanceof Error ? e.message : "erro";
      res.status(500).json({ error: "internal_error", message });
    }
  });

  /** B.2: preview CSV matriz fiscal (sem gravar). */
  r.post("/fiscal-matrix/csv-preview", matrixJson, (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const csv_text = String((req.body as { csv_text?: string })?.csv_text ?? "");
    if (!csv_text.trim()) {
      res.status(400).json({ error: "invalid_body", message: "csv_text é obrigatório." });
      return;
    }
    const parsed = parseFiscalMatrixCsv(csv_text);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, errors: parsed.errors });
      return;
    }
    res.json({
      ok: true,
      row_count: parsed.rows.length,
      rows_sample: parsed.rows.slice(0, 5)
    });
  });

  /** B.2: aplicar CSV (upsert por chave natural). */
  r.post("/fiscal-matrix/csv-apply", matrixJson, async (req, res) => {
    if (!assertPlatformAdmin(req, res)) {
      return;
    }
    const csv_text = String((req.body as { csv_text?: string })?.csv_text ?? "");
    if (!csv_text.trim()) {
      res.status(400).json({ error: "invalid_body", message: "csv_text é obrigatório." });
      return;
    }
    const parsed = parseFiscalMatrixCsv(csv_text);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, errors: parsed.errors });
      return;
    }

    const pool = getPool();
    const client = await pool.connect();
    let affected = 0;
    try {
      await client.query("BEGIN");
      for (const row of parsed.rows) {
        const r2 = await client.query(MATRIX_UPSERT_SQL, matrixRowValues(row));
        affected += r2.rowCount ?? 0;
      }
      await client.query("COMMIT");
      logFromRequest(req, {
        level: "info",
        event_code: "FISCAL_MATRIX_CSV_APPLIED",
        message: "Matriz fiscal: upsert via CSV.",
        payload_redacted: { rows: parsed.rows.length, affected_rows: affected }
      });
      res.json({ ok: true, affected_rows: affected, row_count: parsed.rows.length });
    } catch (e: unknown) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore */
      }
      const err = e as { code?: string; message?: string };
      if (err.code === "42P01") {
        res.status(503).json({
          error: "fiscal_matrix_unavailable",
          message: "Tabela automacao.fiscal_parameter_matrix_row inexistente (aplique migração 013)."
        });
        return;
      }
      logFromRequest(req, {
        level: "error",
        event_code: "FISCAL_MATRIX_CSV_APPLY_ERROR",
        message: err.message ?? "erro",
        payload_redacted: {}
      });
      res.status(500).json({ error: "internal_error", message: err.message ?? "erro" });
    } finally {
      client.release();
    }
  });

  mountRtFiscalDeterministicAdminRoutes(r, assertPlatformAdmin);

  return r;
}
