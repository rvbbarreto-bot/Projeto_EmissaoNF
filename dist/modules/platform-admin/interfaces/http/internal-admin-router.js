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
exports.createInternalAdminRouter = createInternalAdminRouter;
const express_1 = __importStar(require("express"));
const structured_log_1 = require("../../../../platform/logging/structured-log");
const pool_1 = require("../../../../platform/persistence/pool");
const parse_fiscal_matrix_csv_1 = require("../../../fiscal-matrix/application/parse-fiscal-matrix-csv");
const automacao_tenant_insert_1 = require("../../../tenant-provisioning/infrastructure/automacao-tenant-insert");
const public_tenant_admin_repository_1 = require("../../infrastructure/public-tenant-admin-repository");
const rt_fiscal_admin_routes_1 = require("../../../rt-fiscal-deterministic/interfaces/http/rt-fiscal-admin-routes");
function assertPlatformAdmin(req, res) {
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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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
function matrixRowValues(row) {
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
function createInternalAdminRouter(opts) {
    const r = (0, express_1.Router)();
    r.use(express_1.default.json({ limit: "128kb" }));
    const matrixJson = express_1.default.json({ limit: "2mb" });
    let repo = opts?.tenantRepo ?? null;
    function getRepo() {
        if (!repo) {
            repo = new public_tenant_admin_repository_1.PublicTenantAdminRepository();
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
            (0, structured_log_1.logFromRequest)(req, {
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
        }
        catch (e) {
            const message = e instanceof Error ? e.message : "erro";
            (0, structured_log_1.logFromRequest)(req, {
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
        (0, structured_log_1.logFromRequest)(req, {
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
        const reason = String(req.body?.reason ?? "").trim() || "suspend_requested";
        const ok = await getRepo().suspendTenant(tenantId, reason);
        if (!ok) {
            res.status(404).json({ error: "tenant_not_found_or_already_suspended" });
            return;
        }
        (0, structured_log_1.logFromRequest)(req, {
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
        const body = req.body;
        const slug = String(body?.slug ?? "").trim();
        const nome = String(body?.nome ?? "").trim();
        if (!slug || !nome) {
            res.status(400).json({ error: "invalid_body", message: "slug e nome são obrigatórios." });
            return;
        }
        const commercial = body?.commercial_pilot_assisted === true;
        try {
            const pool = (0, pool_1.getPool)();
            const { id } = await (0, automacao_tenant_insert_1.insertAutomacaoTenantPilot)(pool, {
                slug,
                nome,
                commercialPilotAssisted: commercial
            });
            (0, structured_log_1.logFromRequest)(req, {
                level: "info",
                event_code: "ADMIN_AUTOMACAO_TENANT_CREATED",
                message: "Tenant automacao criado via admin interno.",
                payload_redacted: { slug_length: slug.length, commercial_pilot: commercial }
            });
            res.status(201).json({ id, slug, nome, strict_emission_enabled: commercial });
        }
        catch (e) {
            const err = e;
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
        let db_latency_ms = null;
        try {
            await getRepo().ping();
            db_ok = true;
            db_latency_ms = Date.now() - t0;
        }
        catch {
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
            const pool = (0, pool_1.getPool)();
            let q = "SELECT id, tenant_id, ref_nf, status, motivo_bloqueio, created_at FROM automacao.fiscal_audit_log ";
            const params = [];
            if (tenantId && refNf) {
                q += "WHERE tenant_id = $1 AND ref_nf = $2 ";
                params.push(tenantId, refNf);
            }
            else if (tenantId) {
                q += "WHERE tenant_id = $1 ";
                params.push(tenantId);
            }
            else if (refNf) {
                q += "WHERE ref_nf = $1 ";
                params.push(refNf);
            }
            q += `ORDER BY created_at DESC LIMIT $${params.length + 1}`;
            params.push(limit);
            const { rows } = await pool.query(q, params);
            res.json({ entries: rows, limit });
        }
        catch (e) {
            const err = e;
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
        const csv_text = String(req.body?.csv_text ?? "");
        if (!csv_text.trim()) {
            res.status(400).json({ error: "invalid_body", message: "csv_text é obrigatório." });
            return;
        }
        const parsed = (0, parse_fiscal_matrix_csv_1.parseFiscalMatrixCsv)(csv_text);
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
        const csv_text = String(req.body?.csv_text ?? "");
        if (!csv_text.trim()) {
            res.status(400).json({ error: "invalid_body", message: "csv_text é obrigatório." });
            return;
        }
        const parsed = (0, parse_fiscal_matrix_csv_1.parseFiscalMatrixCsv)(csv_text);
        if (!parsed.ok) {
            res.status(400).json({ ok: false, errors: parsed.errors });
            return;
        }
        const pool = (0, pool_1.getPool)();
        const client = await pool.connect();
        let affected = 0;
        try {
            await client.query("BEGIN");
            for (const row of parsed.rows) {
                const r2 = await client.query(MATRIX_UPSERT_SQL, matrixRowValues(row));
                affected += r2.rowCount ?? 0;
            }
            await client.query("COMMIT");
            (0, structured_log_1.logFromRequest)(req, {
                level: "info",
                event_code: "FISCAL_MATRIX_CSV_APPLIED",
                message: "Matriz fiscal: upsert via CSV.",
                payload_redacted: { rows: parsed.rows.length, affected_rows: affected }
            });
            res.json({ ok: true, affected_rows: affected, row_count: parsed.rows.length });
        }
        catch (e) {
            try {
                await client.query("ROLLBACK");
            }
            catch {
                /* ignore */
            }
            const err = e;
            if (err.code === "42P01") {
                res.status(503).json({
                    error: "fiscal_matrix_unavailable",
                    message: "Tabela automacao.fiscal_parameter_matrix_row inexistente (aplique migração 013)."
                });
                return;
            }
            (0, structured_log_1.logFromRequest)(req, {
                level: "error",
                event_code: "FISCAL_MATRIX_CSV_APPLY_ERROR",
                message: err.message ?? "erro",
                payload_redacted: {}
            });
            res.status(500).json({ error: "internal_error", message: err.message ?? "erro" });
        }
        finally {
            client.release();
        }
    });
    (0, rt_fiscal_admin_routes_1.mountRtFiscalDeterministicAdminRoutes)(r, assertPlatformAdmin);
    return r;
}
