import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { PublicTenantAdminRepository } from "../../src/modules/platform-admin/infrastructure/public-tenant-admin-repository";

const queryMock = vi.fn();

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: () => ({
    query: (text: string, values?: unknown[]) =>
      queryMock(text, values) as Promise<{ rows: unknown[]; rowCount?: number }>,
    connect: vi.fn()
  }),
  closePool: vi.fn()
}));

import { createApp } from "../../src/app";

const TENANT = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const PROFILE_ID = "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22";

const repoOk = {
  ping: vi.fn(async () => {}),
  listTenants: vi.fn(async () => []),
  suspendTenant: vi.fn(async () => false)
} as unknown as PublicTenantAdminRepository;

describe("internal admin — RT fiscal (mig. 014)", () => {
  const prevAdmin = process.env.PLATFORM_ADMIN_TOKEN;

  beforeEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = "admin-test-token";
    queryMock.mockReset();
  });

  afterEach(() => {
    process.env.PLATFORM_ADMIN_TOKEN = prevAdmin;
  });

  it("GET /internal/admin/rt-fiscal/fiscal-profiles 400 sem tenant_id", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .get("/internal/admin/rt-fiscal/fiscal-profiles")
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(400);
  });

  it("GET /internal/admin/rt-fiscal/fiscal-profiles 200", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        {
          id: PROFILE_ID,
          tenant_id: TENANT,
          cnpj: "12345678000199",
          regime_tributario: "SN",
          cnae: null,
          codigo_servico_padrao: "01.01",
          natureza_operacao: null,
          municipio_prestacao_padrao: "3550308",
          catalog_version: "v1",
          status: "RASCUNHO",
          versao: 1,
          aprovado_por: null,
          aprovado_em: null,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z"
        }
      ]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .get(`/internal/admin/rt-fiscal/fiscal-profiles?tenant_id=${TENANT}`)
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.profiles).toHaveLength(1);
  });

  it("POST /internal/admin/rt-fiscal/fiscal-profiles 201", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        {
          id: PROFILE_ID,
          tenant_id: TENANT,
          cnpj: "12345678000199",
          regime_tributario: "SN",
          cnae: null,
          codigo_servico_padrao: "01.01",
          natureza_operacao: null,
          municipio_prestacao_padrao: "3550308",
          catalog_version: "v1",
          status: "RASCUNHO",
          versao: 2,
          aprovado_por: null,
          aprovado_em: null,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z"
        }
      ]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/rt-fiscal/fiscal-profiles")
      .set("x-platform-admin-token", "admin-test-token")
      .send({
        automacao_tenant_id: TENANT,
        cnpj: "12.345.678/0001-99",
        regime_tributario: "SN",
        codigo_servico_padrao: "01.01",
        municipio_prestacao_padrao: "3550308",
        catalog_version: "v1"
      });
    expect(res.status).toBe(201);
    expect(res.body.profile?.versao).toBe(2);
  });

  it("PATCH /internal/admin/rt-fiscal/fiscal-profiles/:id 409 transição inválida", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        {
          id: PROFILE_ID,
          tenant_id: TENANT,
          cnpj: "12345678000199",
          regime_tributario: "SN",
          cnae: null,
          codigo_servico_padrao: "01.01",
          natureza_operacao: null,
          municipio_prestacao_padrao: "3550308",
          catalog_version: "v1",
          status: "APROVADO",
          versao: 1,
          aprovado_por: "contador",
          aprovado_em: "2026-01-01T00:00:00Z",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z"
        }
      ]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .patch(`/internal/admin/rt-fiscal/fiscal-profiles/${PROFILE_ID}`)
      .set("x-platform-admin-token", "admin-test-token")
      .send({
        automacao_tenant_id: TENANT,
        status: "RASCUNHO"
      });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("invalid_status_transition");
  });

  it("POST /internal/admin/rt-fiscal/municipal-rules 400 alíquota > 0.30", async () => {
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .post("/internal/admin/rt-fiscal/municipal-rules")
      .set("x-platform-admin-token", "admin-test-token")
      .send({
        automacao_tenant_id: TENANT,
        municipio_codigo_ibge: "3550308",
        codigo_servico: "01.01",
        regime_aplicavel: "SN",
        data_inicio_vigencia: "2026-01-01",
        aliquota_iss: 0.31
      });
    expect(res.status).toBe(400);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("GET /internal/admin/rt-fiscal/fiscal-events 200", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        {
          id: "e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55",
          tenant_id: TENANT,
          tipo_evento: "RT_RESOLVE_BLOCKED",
          severidade: "MEDIUM",
          descricao: "bloqueio",
          status: "OPEN",
          metadata: {},
          created_at: "2026-01-02T00:00:00Z"
        }
      ]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .get(`/internal/admin/rt-fiscal/fiscal-events?tenant_id=${TENANT}`)
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
  });

  it("PATCH /internal/admin/rt-fiscal/fiscal-events/:id 200 OPEN→ACK", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: "e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55", status: "OPEN" }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55",
            tenant_id: TENANT,
            tipo_evento: "RT_RESOLVE_BLOCKED",
            severidade: "MEDIUM",
            descricao: "bloqueio",
            status: "ACK",
            metadata: {},
            created_at: "2026-01-02T00:00:00Z"
          }
        ]
      });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .patch("/internal/admin/rt-fiscal/fiscal-events/e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ automacao_tenant_id: TENANT, status: "ACK" });
    expect(res.status).toBe(200);
    expect(res.body.event?.status).toBe("ACK");
  });

  it("PATCH /internal/admin/rt-fiscal/fiscal-events/:id 409 transição inválida", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: "e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55", status: "RESOLVED" }] });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .patch("/internal/admin/rt-fiscal/fiscal-events/e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a55")
      .set("x-platform-admin-token", "admin-test-token")
      .send({ automacao_tenant_id: TENANT, status: "ACK" });
    expect(res.status).toBe(409);
  });

  it("GET /internal/admin/rt-fiscal/nf-emission-log 200", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        {
          id: "e1eebc99-9c0b-4ef8-bb6d-6bb9bd380a44",
          tenant_id: TENANT,
          cnpj: "12345678000199",
          municipio_codigo_ibge: "3550308",
          codigo_servico: "01.01",
          aliquota_aplicada: "0.02",
          regra_id: null,
          regra_versao: null,
          fiscal_profile_id: PROFILE_ID,
          status: "SUCESSO",
          mensagem_retorno: "ok",
          correlation_id: "cid-1",
          created_at: "2026-01-02T00:00:00Z"
        }
      ]
    });
    const app = createApp({ publicTenantAdminRepo: repoOk });
    const res = await request(app)
      .get(`/internal/admin/rt-fiscal/nf-emission-log?tenant_id=${TENANT}`)
      .set("x-platform-admin-token", "admin-test-token");
    expect(res.status).toBe(200);
    expect(res.body.entries).toHaveLength(1);
  });
});
