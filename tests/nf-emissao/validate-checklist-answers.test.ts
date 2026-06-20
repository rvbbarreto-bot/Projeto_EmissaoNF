import { describe, expect, it } from "vitest";
import { validateChecklistAnswers } from "../../src/modules/nf-emissao/application/validate-checklist-answers";

describe("validateChecklistAnswers", () => {
  const items = [
    { id: "a", required: true },
    { id: "b", required: false },
    { id: "c", required: true }
  ];

  it("aceita quando obrigatórios ok true", () => {
    const r = validateChecklistAnswers(items, { a: { ok: true }, c: { ok: true } });
    expect(r.valid).toBe(true);
  });

  it("rejeita quando falta item obrigatório", () => {
    const r = validateChecklistAnswers(items, { a: { ok: true } });
    expect(r.valid).toBe(false);
    if (!r.valid) {
      expect(r.missing_item_ids).toContain("c");
    }
  });

  it("rejeita ok !== true", () => {
    const r = validateChecklistAnswers(items, { a: { ok: true }, c: { ok: false } });
    expect(r.valid).toBe(false);
  });

  it("ignora required false mesmo sem resposta", () => {
    const r = validateChecklistAnswers(items, { a: { ok: true }, c: { ok: true } });
    expect(r.valid).toBe(true);
  });

  it("required undefined trata como obrigatório (default exige ok)", () => {
    const loose = [{ id: "x" }];
    const r = validateChecklistAnswers(loose, {});
    expect(r.valid).toBe(false);
  });
});
