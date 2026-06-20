import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";
import type { AutomacaoGovernanceRepository } from "../../src/modules/nf-emissao/infrastructure/automacao-governance-repository";
import type { PublicTenantAdminRepository } from "../../src/modules/platform-admin/infrastructure/public-tenant-admin-repository";

describe("POST /internal/emission-governance/pre-emit-check", () => {
  const prevA = process.env.INTERNAL_AUTOMACAO_KEY;
  const prevF = process.env.FISCAL_INTERNAL_KEY;

  beforeEach(() => {
    process.env.INTERNAL_AUTOMACAO_KEY = "gov-test-key";
  });

  afterEach(() => {
    process.env.INTERNAL_AUTOMACAO_KEY = prevA;
    process.env.FISCAL_INTERNAL_KEY = prevF;
  });

  it("503 sem INTERNAL_AUTOMACAO_KEY nem FISCAL_INTERNAL_KEY", async () => {
    delete process.env.INTERNAL_AUTOMACAO_KEY;
    delete process.env.FISCAL_INTERNAL_KEY;
    const app = createApp();
    const res = await request(app).post("/internal/emission-governance/pre-emit-check").send({});
    expect(res.status).toBe(503);
  });

  it("401 sem x-internal-key", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .send({ automacao_tenant_id: "x", cnpj_emissor: "12345678000199" });
    expect(res.status).toBe(401);
  });

  it("400 corpo incompleto", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", "gov-test-key")
      .send({});
    expect(res.status).toBe(400);
  });

  it("200 pre-emit com repo mock (strict off)", async () => {
    const emissionGovernanceRepo = {
      fetchTenantGovernance: vi.fn(async () => ({
        id: "t1",
        strict_emission_enabled: false,
        terms_of_service_version: null,
        terms_of_service_accepted_at: null,
        fiscal_allow_municipio_tomador_fallback: false
      })),
      fetchLatestChecklistTemplate: vi.fn(),
      fetchChecklistCompletion: vi.fn(),
      fetchChecklistTemplateVersion: vi.fn(),
      getPool: vi.fn(() => ({ query: vi.fn(), connect: vi.fn() })),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", "gov-test-key")
      .set("x-correlation-id", "cid-mock-1")
      .send({ automacao_tenant_id: "t1", cnpj_emissor: "12.345.678/0001-99" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.skipped_reason).toBe("strict_off");
  });

  it("503 pre-emit quando Postgres schema automacao falha (42P01)", async () => {
    const emissionGovernanceRepo = {
      fetchTenantGovernance: vi.fn(async () => {
        const e = new Error("relation missing");
        (e as { code?: string }).code = "42P01";
        throw e;
      }),
      fetchLatestChecklistTemplate: vi.fn(),
      fetchChecklistCompletion: vi.fn(),
      fetchChecklistTemplateVersion: vi.fn(),
      getPool: vi.fn(),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", "gov-test-key")
      .send({ automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" });
    expect(res.status).toBe(503);
    expect(res.body.error).toBe("automacao_unavailable");
  });

  it("500 pre-emit erro genérico", async () => {
    const emissionGovernanceRepo = {
      fetchTenantGovernance: vi.fn(async () => {
        throw new Error("db_outage");
      }),
      fetchLatestChecklistTemplate: vi.fn(),
      fetchChecklistCompletion: vi.fn(),
      fetchChecklistTemplateVersion: vi.fn(),
      getPool: vi.fn(),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", "gov-test-key")
      .send({ automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" });
    expect(res.status).toBe(500);
  });

  it("200 accept-terms com rowCount", async () => {
    const emissionGovernanceRepo = {
      fetchTenantGovernance: vi.fn(),
      fetchLatestChecklistTemplate: vi.fn(),
      fetchChecklistCompletion: vi.fn(),
      fetchChecklistTemplateVersion: vi.fn(),
      getPool: vi.fn(() => ({
        query: vi.fn().mockResolvedValue({ rowCount: 1 }),
        connect: vi.fn()
      })),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/accept-terms")
      .set("x-internal-key", "gov-test-key")
      .send({
        automacao_tenant_id: "t1",
        terms_version: "TOS-1",
        accepted_by_label: "admin@test"
      });
    expect(res.status).toBe(200);
  });

  it("404 accept-terms sem linhas atualizadas", async () => {
    const emissionGovernanceRepo = {
      getPool: vi.fn(() => ({
        query: vi.fn().mockResolvedValue({ rowCount: 0 }),
        connect: vi.fn()
      }))
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/accept-terms")
      .set("x-internal-key", "gov-test-key")
      .send({
        automacao_tenant_id: "missing",
        terms_version: "TOS-1",
        accepted_by_label: "x"
      });
    expect(res.status).toBe(404);
  });

  it("400 accept-terms corpo incompleto", async () => {
    const emissionGovernanceRepo = {
      getPool: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/accept-terms")
      .set("x-internal-key", "gov-test-key")
      .send({ automacao_tenant_id: "t1" });
    expect(res.status).toBe(400);
  });

  it("500 checklist-completion quando aplicação lança", async () => {
    const emissionGovernanceRepo = {
      fetchChecklistTemplateVersion: vi.fn(async () => ({
        checklist_version: "v1",
        items: [{ id: "a", required: true }]
      })),
      getPool: vi.fn(() => ({
        connect: vi.fn(async () => {
          throw new Error("pool_fail");
        })
      })),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/checklist-completion")
      .set("x-internal-key", "gov-test-key")
      .send({
        automacao_tenant_id: "t1",
        cnpj_emissor: "12345678000199",
        checklist_version: "v1",
        completed_by_label: "Contador",
        answers: { a: { ok: true } }
      });
    expect(res.status).toBe(500);
  });

  it("200 pre-emit bloqueado (warn log)", async () => {
    const emissionGovernanceRepo = {
      fetchTenantGovernance: vi.fn(async () => ({
        id: "t1",
        strict_emission_enabled: true,
        terms_of_service_version: "TOS",
        terms_of_service_accepted_at: new Date(),
        fiscal_allow_municipio_tomador_fallback: false
      })),
      fetchLatestChecklistTemplate: vi.fn(async () => ({
        checklist_version: "v1",
        items: [{ id: "a", required: true }]
      })),
      fetchChecklistCompletion: vi.fn(async () => null),
      fetchChecklistTemplateVersion: vi.fn(),
      getPool: vi.fn(),
      upsertChecklistCompletion: vi.fn()
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", "gov-test-key")
      .send({ automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
  });

  it("201 checklist-completion com repo mock", async () => {
    const client = { query: vi.fn().mockResolvedValue({}), release: vi.fn() };
    const emissionGovernanceRepo = {
      fetchChecklistTemplateVersion: vi.fn(async () => ({
        checklist_version: "v1",
        items: [{ id: "a", required: true }]
      })),
      getPool: vi.fn(() => ({
        connect: vi.fn(async () => client)
      })),
      upsertChecklistCompletion: vi.fn(async () => {})
    } as unknown as AutomacaoGovernanceRepository;

    const app = createApp({ emissionGovernanceRepo });
    const res = await request(app)
      .post("/internal/emission-governance/checklist-completion")
      .set("x-internal-key", "gov-test-key")
      .send({
        automacao_tenant_id: "t1",
        cnpj_emissor: "12345678000199",
        checklist_version: "v1",
        completed_by_label: "Contador",
        answers: { a: { ok: true } }
      });
    expect(res.status).toBe(201);
  });
});

describe("GET /internal/admin/health", () => {
  const prev = process.env.PLATFORM_ADMIN_TOKEN;

  beforeEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = "admin-test-token";
  });

  afterEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = prev;
  });

  it("503 sem PLATFORM_ADMIN_TOKEN", async () => {
    delete process.env.PLATFORM_ADMIN_TOKEN;
    const app = createApp();
    const res = await request(app).get("/internal/admin/health");
    expect(res.status).toBe(503);
  });

  it("401 sem token", async () => {
    const app = createApp();
    const res = await request(app).get("/internal/admin/health");
    expect(res.status).toBe(401);
  });

  it("200 health com repo mock", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {}),
      listTenants: vi.fn(async () => []),
      suspendTenant: vi.fn(async () => false)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .get("/internal/admin/health")
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.database.reachable).toBe(true);
  });

  it("200 list tenants", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {}),
      listTenants: vi.fn(async () => [
        {
          id: "00000000-0000-4000-8000-000000000001",
          slug: "demo",
          name: "Demo",
          status: "active",
          created_at: new Date("2020-01-01")
        }
      ]),
      suspendTenant: vi.fn(async () => false)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .get("/internal/admin/tenants")
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.tenants).toHaveLength(1);
  });

  it("400 suspend tenant id inválido", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {}),
      listTenants: vi.fn(async () => []),
      suspendTenant: vi.fn(async () => false)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .post("/internal/admin/tenants/not-a-uuid/suspend")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ reason: "x" });
    expect(res.status).toBe(400);
  });

  it("200 suspend tenant", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {}),
      listTenants: vi.fn(async () => []),
      suspendTenant: vi.fn(async () => true)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .post("/internal/admin/tenants/00000000-0000-4000-8000-000000000001/suspend")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ reason: "piloto encerrado" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("404 suspend tenant não encontrado", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {}),
      listTenants: vi.fn(async () => []),
      suspendTenant: vi.fn(async () => false)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .post("/internal/admin/tenants/00000000-0000-4000-8000-000000000099/suspend")
      .set("x-platform-admin-token", "admin-test-token")
      .send({});
    expect(res.status).toBe(404);
  });

  it("503 health quando ping falha", async () => {
    const publicTenantAdminRepo = {
      ping: vi.fn(async () => {
        throw new Error("db_down");
      }),
      listTenants: vi.fn(async () => []),
      suspendTenant: vi.fn(async () => false)
    } as unknown as PublicTenantAdminRepository;

    const app = createApp({ publicTenantAdminRepo });
    const res = await request(app)
      .get("/internal/admin/health")
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(503);
    expect(res.body.database.reachable).toBe(false);
  });
});
