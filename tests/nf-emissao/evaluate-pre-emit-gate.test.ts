import { describe, expect, it } from "vitest";
import {
  evaluatePreEmitGate,
  normalizeCnpjEmissor,
  type PreEmitGateDeps
} from "../../src/modules/nf-emissao/application/evaluate-pre-emit-gate";

const items = [
  { id: "a", required: true },
  { id: "b", required: true }
];

function deps(over: Partial<PreEmitGateDeps> & { strict?: boolean; terms?: boolean; completion?: boolean }): PreEmitGateDeps {
  const tenant = {
    id: "t1",
    strict_emission_enabled: over.strict ?? false,
    terms_of_service_version: over.terms ? "TOS-1" : null,
    terms_of_service_accepted_at: over.terms ? new Date() : null,
    fiscal_allow_municipio_tomador_fallback: false
  };
  return {
    fetchTenant: over.fetchTenant ?? (async () => tenant),
    fetchLatestTemplate:
      over.fetchLatestTemplate ??
      (async () => ({
        checklist_version: "v1",
        items
      })),
    fetchCompletion:
      over.fetchCompletion ??
      (async () =>
        over.completion === false
          ? null
          : { answers: { a: { ok: true }, b: { ok: true } } })
  };
}

describe("normalizeCnpjEmissor", () => {
  it("normaliza CNPJ 14 dígitos", () => {
    expect(normalizeCnpjEmissor("12.345.678/0001-99")).toEqual({ ok: true, value: "12345678000199" });
  });

  it("normaliza CPF 11 dígitos", () => {
    expect(normalizeCnpjEmissor("123.456.789-09")).toEqual({ ok: true, value: "12345678909" });
  });

  it("rejeita tamanho inválido", () => {
    const r = normalizeCnpjEmissor("123");
    expect(r.ok).toBe(false);
  });
});

describe("evaluatePreEmitGate", () => {
  it("INVALID_CNPJ quando dígitos insuficientes", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "99" },
      deps({ strict: true })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("INVALID_CNPJ");
    }
  });

  it("TENANT_NOT_FOUND", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "missing", cnpj_emissor: "12345678000199" },
      deps({ fetchTenant: async () => null })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("TENANT_NOT_FOUND");
    }
  });

  it("strict off libera sem checklist", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({ strict: false })
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.skipped_reason).toBe("strict_off");
    }
  });

  it("strict on bloqueia sem completion", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({ strict: true, completion: false })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("CHECKLIST_INCOMPLETE");
    }
  });

  it("strict on bloqueia sem termos", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({
        strict: true,
        terms: false,
        fetchCompletion: async () => ({ answers: { a: { ok: true }, b: { ok: true } } })
      })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("TERMS_NOT_ACCEPTED");
    }
  });

  it("strict on libera com completion + termos", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({ strict: true, terms: true })
    );
    expect(r.ok).toBe(true);
  });

  it("strict on bloqueia template vazio", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({
        strict: true,
        fetchLatestTemplate: async () => ({ checklist_version: "v0", items: [] })
      })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("CHECKLIST_INCOMPLETE");
    }
  });

  it("strict on bloqueia template null", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({ strict: true, fetchLatestTemplate: async () => null })
    );
    expect(r.ok).toBe(false);
  });

  it("strict on bloqueia respostas incompletas", async () => {
    const r = await evaluatePreEmitGate(
      { automacao_tenant_id: "t1", cnpj_emissor: "12345678000199" },
      deps({
        strict: true,
        terms: true,
        fetchCompletion: async () => ({ answers: { a: { ok: true }, c: { ok: false } } })
      })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("CHECKLIST_ANSWERS_INVALID");
    }
  });
});
