import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: vi.fn()
}));

import { getPool } from "../../src/platform/persistence/pool";
import { createApp } from "../../src/app";

const TENANT = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const PROFILE_ID = "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22";
const RULE_ID = "c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33";

function baseBody() {
  return {
    automacao_tenant_id: TENANT,
    cnpj: "12345678000199",
    competencia: "2026-04-01",
    municipio_codigo_ibge: "3550308",
    codigo_servico: "01.01"
  };
}

describe("POST /internal/rt-fiscal/resolve", () => {
  const prevA = process.env.INTERNAL_AUTOMACAO_KEY;
  const prevF = process.env.FISCAL_INTERNAL_KEY;
  const prevDb = process.env.DATABASE_URL;
  const prevEv = process.env.RT_FISCAL_EVENTS_ENABLED;

  beforeEach(() => {
    process.env.INTERNAL_AUTOMACAO_KEY = "rt-test-key";
    process.env.DATABASE_URL = "postgres://dummy:dummy@127.0.0.1:5432/dummy";
    delete process.env.RT_FISCAL_EVENTS_ENABLED;
  });

  afterEach(() => {
    process.env.INTERNAL_AUTOMACAO_KEY = prevA;
    process.env.FISCAL_INTERNAL_KEY = prevF;
    process.env.DATABASE_URL = prevDb;
    if (prevEv === undefined) {
      delete process.env.RT_FISCAL_EVENTS_ENABLED;
    } else {
      process.env.RT_FISCAL_EVENTS_ENABLED = prevEv;
    }
    vi.mocked(getPool).mockReset();
  });

  it("503 sem INTERNAL_AUTOMACAO_KEY nem FISCAL_INTERNAL_KEY", async () => {
    delete process.env.INTERNAL_AUTOMACAO_KEY;
    delete process.env.FISCAL_INTERNAL_KEY;
    const app = createApp();
    const res = await request(app).post("/internal/rt-fiscal/resolve").send(baseBody());
    expect(res.status).toBe(503);
  });

  it("401 sem x-internal-key", async () => {
    const app = createApp();
    const res = await request(app).post("/internal/rt-fiscal/resolve").send(baseBody());
    expect(res.status).toBe(401);
  });

  it("POST /internal/rt-fiscal/focus-payload-preview 200 (builder v1)", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/focus-payload-preview")
      .set("x-internal-key", "rt-test-key")
      .send({
        automacao_tenant_id: TENANT,
        cnpj_emitente: "12345678000199",
        competencia: "2026-04-01",
        municipio_codigo_ibge: "3550308",
        codigo_servico: "01.01",
        valor_servico: 500,
        rt_resolve: {
          ok: true,
          aliquota: 0.02,
          retencao: true,
          regra_id: RULE_ID,
          regra_versao: 1,
          catalog_version: "v1",
          fiscal_profile_id: PROFILE_ID
        }
      });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.focus_payload?.schema).toBe("exeq.focus_br_nfse.v1");
    expect(res.body.focus_payload?.tributos_municipais?.iss?.valor_iss).toBe(10);
    expect(res.body.nt_readiness?.schema).toBe("exeq.nt_readiness.v0");
    expect(Array.isArray(res.body.nt_readiness?.missing_for_full_nt_compliance)).toBe(true);
  });

  it("POST /internal/rt-fiscal/focus-payload-preview 400 validação", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/focus-payload-preview")
      .set("x-internal-key", "rt-test-key")
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.blocked_codes).toContain("RT_VALIDATION_FAILED");
  });

  it("400 corpo incompleto (Fase 2 — RT_VALIDATION_FAILED)", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.blocked_codes).toContain("RT_VALIDATION_FAILED");
    expect(res.body.validation_issues).toBeDefined();
    expect(Array.isArray(res.body.validation_issues)).toBe(true);
  });

  it("400 CNPJ inválido com código RT_INVALID_CNPJ", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send({ ...baseBody(), cnpj: "123" });
    expect(res.status).toBe(400);
    expect(res.body.blocked_codes).toContain("RT_VALIDATION_FAILED");
    expect(res.body.validation_issues.some((i: { code: string }) => i.code === "RT_INVALID_CNPJ")).toBe(true);
  });

  it("503 quando tabelas RT não existem (42P01)", async () => {
    const query = vi.fn().mockRejectedValueOnce(Object.assign(new Error("undefined_table"), { code: "42P01" }));
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send(baseBody());
    expect(res.status).toBe(503);
    expect(res.body.error).toBe("rt_schema_unavailable");
  });

  it("200 bloqueado sem perfil APROVADO + tenta log", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send(baseBody());
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.blocked_codes).toContain("FISCAL_PROFILE_NOT_FOUND");
    expect(query).toHaveBeenCalledTimes(3);
    expect(String(query.mock.calls[1][0])).toContain("INSERT INTO automacao.nf_emission_log");
    expect(String(query.mock.calls[2][0])).toContain("INSERT INTO automacao.fiscal_event");
  });

  it("sem fiscal_event quando RT_FISCAL_EVENTS_ENABLED=off", async () => {
    process.env.RT_FISCAL_EVENTS_ENABLED = "0";
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send(baseBody());
    expect(res.status).toBe(200);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("200 sucesso com perfil + regra + log", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({
        rows: [
          {
            id: PROFILE_ID,
            status: "APROVADO",
            catalog_version: "v1",
            regime_tributario: "SN"
          }
        ]
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: RULE_ID,
            catalog_version: "v1",
            municipio_codigo_ibge: "3550308",
            codigo_servico: "01.01",
            regime_aplicavel: "SN",
            data_inicio_vigencia: "2020-01-01",
            data_fim_vigencia: null,
            aliquota_iss: "0.02",
            retencao_padrao: false,
            status: "ATIVO",
            versao: 1
          }
        ]
      })
      .mockResolvedValueOnce({ rows: [] });
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const app = createApp();
    const res = await request(app)
      .post("/internal/rt-fiscal/resolve")
      .set("x-internal-key", "rt-test-key")
      .send(baseBody());
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.aliquota).toBe(0.02);
    expect(res.body.regra_id).toBe(RULE_ID);
    expect(res.body.fiscal_profile_id).toBe(PROFILE_ID);
    expect(query).toHaveBeenCalledTimes(3);
    expect(String(query.mock.calls[2][0])).toContain("INSERT INTO automacao.nf_emission_log");
  });

  it("200 bloqueado RT_ALIQUOTA_EXCEEDS_CAP quando regra > teto default", async () => {
    const prevCap = process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
    delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
    try {
      const query = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [
            {
              id: "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22",
              status: "APROVADO",
              catalog_version: "v1",
              regime_tributario: "SN"
            }
          ]
        })
        .mockResolvedValueOnce({
          rows: [
            {
              id: "c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33",
              catalog_version: "v1",
              municipio_codigo_ibge: "3550308",
              codigo_servico: "01.01",
              regime_aplicavel: "SN",
              data_inicio_vigencia: "2020-01-01",
              data_fim_vigencia: null,
              aliquota_iss: "0.08",
              retencao_padrao: false,
              status: "ATIVO",
              versao: 1
            }
          ]
        })
        .mockResolvedValueOnce({ rows: [] });
      vi.mocked(getPool).mockReturnValue({ query } as never);
      const app = createApp();
      const res = await request(app)
        .post("/internal/rt-fiscal/resolve")
        .set("x-internal-key", "rt-test-key")
        .send(baseBody());
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(false);
      expect(res.body.blocked_codes).toContain("RT_ALIQUOTA_EXCEEDS_CAP");
      expect(query).toHaveBeenCalledTimes(4);
      expect(String(query.mock.calls[2][0])).toContain("INSERT INTO automacao.nf_emission_log");
      expect(String(query.mock.calls[3][0])).toContain("INSERT INTO automacao.fiscal_event");
    } finally {
      if (prevCap === undefined) {
        delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
      } else {
        process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = prevCap;
      }
    }
  });
});
