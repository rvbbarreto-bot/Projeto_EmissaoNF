import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";
import type { PublicTenantAdminRepository } from "../../src/modules/platform-admin/infrastructure/public-tenant-admin-repository";

const queryMock = vi.fn();

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: () => ({
    query: (text: string, values?: unknown[]) => queryMock(text, values) as Promise<{ rows: unknown[] }>,
    connect: async () => ({
      query: (text: string, values?: unknown[]) =>
        queryMock(text, values) as Promise<{ rowCount?: number; rows: unknown[] }>,
      release: vi.fn()
    })
  }),
  closePool: vi.fn()
}));

describe("internal admin — extensões planilha (E.1 C.1)", () => {
  const prevAdmin = process.env.PLATFORM_ADMIN_TOKEN;

  beforeEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = "admin-test-token";
    queryMock.mockReset();
  });

  afterEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = prevAdmin;
  });

  const repoOk = {
    ping: vi.fn(async () => {}),
    listTenants: vi.fn(async () => []),
    suspendTenant: vi.fn(async () => false)
  } as unknown as PublicTenantAdminRepository;

  it("GET /internal/admin/metrics 200 (F.2)", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app).get("/internal/admin/metrics").set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.process.uptime_seconds).toBeGreaterThanOrEqual(0);
    expect(res.body.database.reachable).toBe(true);
  });

  it("POST /internal/admin/automacao-tenants 201", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: "automacao-uuid-1" }] });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/automacao-tenants")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ slug: "esc-piloto-x", nome: "Escritorio X", commercial_pilot_assisted: true });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe("automacao-uuid-1");
    expect(res.body.strict_emission_enabled).toBe(true);
  });

  it("POST /internal/admin/automacao-tenants 400 sem slug", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/automacao-tenants")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ nome: "X" });
    expect(res.status).toBe(400);
  });

  it("POST /internal/admin/automacao-tenants 409 slug duplicado", async () => {
    queryMock.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: "23505" }));
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/automacao-tenants")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ slug: "dup", nome: "A" });
    expect(res.status).toBe(409);
  });

  it("GET /internal/admin/fiscal-audit-log 200", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [{ id: "1", tenant_id: "t", ref_nf: "ref-a", status: "ok", motivo_bloqueio: null, created_at: new Date() }]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .get("/internal/admin/fiscal-audit-log?limit=10")
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.entries).toHaveLength(1);
  });

  it("GET /internal/admin/fiscal-audit-log 503 sem tabela", async () => {
    queryMock.mockRejectedValueOnce(Object.assign(new Error("no relation"), { code: "42P01" }));
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app).get("/internal/admin/fiscal-audit-log").set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(503);
  });

  const matrixHeader =
    "matrix_version,ibge_municipio_code,codigo_servico,regime_tributario,vigencia_inicio,vigencia_fim,aliquota_iss,source_label";
  const matrixCsvOk = `${matrixHeader}\n2026-t,3550308,9.99,simples,2026-01-01,,2.5,unit-test`;

  it("POST /internal/admin/fiscal-matrix/csv-preview 200 (B.2)", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/fiscal-matrix/csv-preview")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ csv_text: matrixCsvOk });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.row_count).toBe(1);
  });

  it("POST /internal/admin/fiscal-matrix/csv-preview 400 corpo vazio", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/fiscal-matrix/csv-preview")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ csv_text: "  " });
    expect(res.status).toBe(400);
  });

  it("POST /internal/admin/fiscal-matrix/csv-apply 200 (B.2)", async () => {
    queryMock.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT") {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("fiscal_parameter_matrix_row")) {
        return { rowCount: 1, rows: [] };
      }
      return { rowCount: 0, rows: [] };
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/fiscal-matrix/csv-apply")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ csv_text: matrixCsvOk });
    expect(res.status).toBe(200);
    expect(res.body.affected_rows).toBe(1);
    expect(queryMock.mock.calls[0]![0]).toBe("BEGIN");
    expect(queryMock.mock.calls.some(([s]) => s === "COMMIT")).toBe(true);
  });

  it("POST /internal/admin/fiscal-matrix/csv-apply 503 sem tabela (B.2)", async () => {
    queryMock.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN") {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("fiscal_parameter_matrix_row")) {
        throw Object.assign(new Error("no relation"), { code: "42P01" });
      }
      return { rowCount: 0, rows: [] };
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/fiscal-matrix/csv-apply")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ csv_text: matrixCsvOk });
    expect(res.status).toBe(503);
    expect(queryMock.mock.calls.some(([s]) => s === "ROLLBACK")).toBe(true);
  });
});
