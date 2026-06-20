import { describe, expect, it } from "vitest";
import { parseFiscalMatrixCsv } from "../../src/modules/fiscal-matrix/application/parse-fiscal-matrix-csv";

const HEADER =
  "matrix_version,ibge_municipio_code,codigo_servico,regime_tributario,vigencia_inicio,vigencia_fim,aliquota_iss,source_label";

const validCsv = `${HEADER}
2026-piloto,3550308,1.01,simples_nacional,2026-01-01,,5.0,test-import
2026-piloto,3550308,1.02,simples_nacional,2026-02-01,2026-12-31,,test-import-2`;

describe("parseFiscalMatrixCsv", () => {
  it("aceita CSV válido com vigencia_fim vazia e com data", () => {
    const r = parseFiscalMatrixCsv(validCsv);
    expect(r.ok).toBe(true);
    if (!r.ok) {
      return;
    }
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]!.vigencia_fim).toBeNull();
    expect(r.rows[0]!.aliquota_iss).toBe("5.0");
    expect(r.rows[1]!.vigencia_fim).toBe("2026-12-31");
    expect(r.rows[1]!.aliquota_iss).toBeNull();
  });

  it("rejeita cabeçalho errado", () => {
    const r = parseFiscalMatrixCsv("wrong,header\na,b");
    expect(r.ok).toBe(false);
    if (r.ok) {
      return;
    }
    expect(r.errors[0]!.line).toBe(1);
  });

  it("rejeita ibge inválido", () => {
    const r = parseFiscalMatrixCsv(
      `${HEADER}\n2026-piloto,12,1.01,simples,2026-01-01,,,src`
    );
    expect(r.ok).toBe(false);
  });

  it("rejeita vigencia_fim antes de inicio", () => {
    const r = parseFiscalMatrixCsv(
      `${HEADER}\n2026-piloto,3550308,1.01,simples,2026-06-01,2026-01-01,,x`
    );
    expect(r.ok).toBe(false);
  });

  it("rejeita mais de 5000 linhas de dados", () => {
    const lines = [HEADER, ...Array.from({ length: 5001 }, () => "x,3550308,1,s,2026-01-01,,,y")];
    const r = parseFiscalMatrixCsv(lines.join("\n"));
    expect(r.ok).toBe(false);
  });
});
