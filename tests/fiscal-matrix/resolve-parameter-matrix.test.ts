import { describe, expect, it } from "vitest";
import {
  resolveParameterMatrix,
  type FiscalMatrixCandidate,
  type FiscalMatrixRow
} from "../../src/modules/fiscal-matrix/application/resolve-parameter-matrix";

const baseRow = (over: Partial<FiscalMatrixRow> = {}): FiscalMatrixRow => ({
  matrix_version: "m1",
  ibge_municipio_code: "3550308",
  codigo_servico: "01.01",
  regime_tributario: "simples",
  vigencia_inicio: "2026-01-01",
  vigencia_fim: null,
  aliquota_iss: "0.05",
  source_label: "manual",
  ...over
});

describe("resolveParameterMatrix (B.3)", () => {
  const candidate: FiscalMatrixCandidate = {
    matrix_version: "m1",
    ibge_municipio_code: "3550308",
    codigo_servico: "01.01",
    regime_tributario: "simples",
    competence_date: "2026-06-15"
  };

  it("zero matches", () => {
    const r = resolveParameterMatrix([], candidate);
    expect(r.outcome).toBe("zero");
    expect(r.codes).toEqual(["MATRIX_ZERO_MATCHES"]);
  });

  it("one match", () => {
    const r = resolveParameterMatrix([baseRow()], candidate);
    expect(r.outcome).toBe("one");
    if (r.outcome === "one") {
      expect(r.row.aliquota_iss).toBe("0.05");
    }
  });

  it("many matches (ambiguidade)", () => {
    const rows = [
      baseRow({ aliquota_iss: "0.05" }),
      baseRow({ aliquota_iss: "0.06", vigencia_inicio: "2026-01-01" })
    ];
    const r = resolveParameterMatrix(rows, candidate);
    expect(r.outcome).toBe("many");
    if (r.outcome === "many") {
      expect(r.codes).toEqual(["MATRIX_AMBIGUOUS"]);
      expect(r.rows.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("fora de vigência conta como zero", () => {
    const rows = [baseRow({ vigencia_inicio: "2027-01-01", vigencia_fim: null })];
    const r = resolveParameterMatrix(rows, candidate);
    expect(r.outcome).toBe("zero");
  });

  it("competência após vigencia_fim exclui linha", () => {
    const rows = [baseRow({ vigencia_inicio: "2026-01-01", vigencia_fim: "2026-06-01" })];
    const r = resolveParameterMatrix(rows, { ...candidate, competence_date: "2026-08-01" });
    expect(r.outcome).toBe("zero");
  });
});
