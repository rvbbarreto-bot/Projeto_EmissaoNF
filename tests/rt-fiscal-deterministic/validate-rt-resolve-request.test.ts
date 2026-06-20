import { describe, expect, it } from "vitest";
import {
  rtFiscalResolveBodySchema,
  safeParseRtFiscalResolveBody
} from "../../src/modules/rt-fiscal-deterministic/application/validate-rt-resolve-request";

const TENANT = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

const valid = {
  automacao_tenant_id: TENANT,
  cnpj: "12.345.678/0001-99",
  competencia: "2026-04-15",
  municipio_codigo_ibge: "3550308",
  codigo_servico: "01.01"
};

describe("safeParseRtFiscalResolveBody (Fase 2)", () => {
  it("aceita payload válido e normaliza CNPJ", () => {
    const r = safeParseRtFiscalResolveBody(valid);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.cnpj).toBe("12345678000199");
      expect(r.data.competencia).toBe("2026-04-15");
      expect(r.data.municipio_codigo_ibge).toBe("3550308");
    }
  });

  it("IBGE 7 dígitos", () => {
    const r = safeParseRtFiscalResolveBody({
      ...valid,
      municipio_codigo_ibge: "1234567"
    });
    expect(r.ok).toBe(true);
  });

  it("RT_INVALID_TENANT_UUID", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, automacao_tenant_id: "não-uuid" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_INVALID_TENANT_UUID")).toBe(true);
    }
  });

  it("RT_INVALID_CNPJ", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, cnpj: "123" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_INVALID_CNPJ")).toBe(true);
    }
  });

  it("RT_INVALID_COMPETENCIA_FORMAT", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, competencia: "15-04-2026" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_INVALID_COMPETENCIA_FORMAT")).toBe(true);
    }
  });

  it("RT_INVALID_COMPETENCIA_DATE (data inexistente)", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, competencia: "2026-02-30" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_INVALID_COMPETENCIA_DATE")).toBe(true);
    }
  });

  it("RT_INVALID_IBGE", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, municipio_codigo_ibge: "12345" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_INVALID_IBGE")).toBe(true);
    }
  });

  it("RT_CODIGO_SERVICO_TOO_LONG", () => {
    const r = safeParseRtFiscalResolveBody({ ...valid, codigo_servico: "x".repeat(65) });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.code === "RT_CODIGO_SERVICO_TOO_LONG")).toBe(true);
    }
  });

  it("schema infer — competência bissexta válida", () => {
    const r = rtFiscalResolveBodySchema.safeParse({ ...valid, competencia: "2024-02-29" });
    expect(r.success).toBe(true);
  });
});
