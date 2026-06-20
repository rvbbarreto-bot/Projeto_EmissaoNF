import type { FiscalMatrixRow } from "./resolve-parameter-matrix";

const MAX_DATA_ROWS = 5000;

const HEADER =
  "matrix_version,ibge_municipio_code,codigo_servico,regime_tributario,vigencia_inicio,vigencia_fim,aliquota_iss,source_label";

export type ParseFiscalMatrixCsvError = { line: number; message: string };

export type ParseFiscalMatrixCsvResult =
  | { ok: true; rows: FiscalMatrixRow[] }
  | { ok: false; errors: ParseFiscalMatrixCsvError[] };

function normalizeHeaderLine(line: string): string {
  return line
    .trim()
    .replace(/^\ufeff/, "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .join(",");
}

function splitCsvLine(line: string): string[] {
  return line.split(",").map((c) => c.trim());
}

function isIsoDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function parseDataLine(line: string): { ok: true; row: FiscalMatrixRow } | { ok: false; message: string } {
  const parts = splitCsvLine(line);
  if (parts.length !== 8) {
    return { ok: false, message: `Esperadas 8 colunas, obtidas ${parts.length}.` };
  }
  const [matrix_version, ibge_municipio_code, codigo_servico, regime_tributario, vigencia_inicio, vigencia_fimRaw, aliquotaRaw, source_label] = parts;
  if (!matrix_version) {
    return { ok: false, message: "matrix_version vazio." };
  }
  if (!/^\d{6,7}$/.test(ibge_municipio_code)) {
    return { ok: false, message: "ibge_municipio_code deve ter 6 ou 7 dígitos." };
  }
  if (!codigo_servico) {
    return { ok: false, message: "codigo_servico vazio." };
  }
  if (!regime_tributario) {
    return { ok: false, message: "regime_tributario vazio." };
  }
  if (!isIsoDate(vigencia_inicio)) {
    return { ok: false, message: "vigencia_inicio inválida (use YYYY-MM-DD)." };
  }
  const vigencia_fimTrim = vigencia_fimRaw.trim();
  const vigencia_fim = vigencia_fimTrim === "" ? null : vigencia_fimTrim;
  if (vigencia_fim !== null && !isIsoDate(vigencia_fim)) {
    return { ok: false, message: "vigencia_fim inválida (vazia ou YYYY-MM-DD)." };
  }
  if (vigencia_fim !== null && vigencia_fim < vigencia_inicio) {
    return { ok: false, message: "vigencia_fim não pode ser anterior a vigencia_inicio." };
  }
  let aliquota_iss: string | null = null;
  const alTrim = aliquotaRaw.trim();
  if (alTrim !== "") {
    if (!/^\d+(\.\d+)?$/.test(alTrim)) {
      return { ok: false, message: "aliquota_iss inválida (use número com ponto decimal)." };
    }
    aliquota_iss = alTrim;
  }
  if (!source_label) {
    return { ok: false, message: "source_label vazio." };
  }

  return {
    ok: true,
    row: {
      matrix_version,
      ibge_municipio_code,
      codigo_servico,
      regime_tributario,
      vigencia_inicio,
      vigencia_fim,
      aliquota_iss,
      source_label
    }
  };
}

/** Parseia CSV com cabeçalho fixo (B.2). Linhas vazias são ignoradas. */
export function parseFiscalMatrixCsv(csvText: string): ParseFiscalMatrixCsvResult {
  const errors: ParseFiscalMatrixCsvError[] = [];
  const rawLines = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines = rawLines.map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { ok: false, errors: [{ line: 1, message: "CSV vazio." }] };
  }

  const headerNorm = normalizeHeaderLine(lines[0]!);
  const expectedNorm = HEADER.split(",").join(",");
  if (headerNorm !== expectedNorm) {
    return {
      ok: false,
      errors: [
        {
          line: 1,
          message: `Cabeçalho inválido. Esperado exatamente: ${HEADER}`
        }
      ]
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_DATA_ROWS) {
    return {
      ok: false,
      errors: [{ line: 2, message: `Máximo de ${MAX_DATA_ROWS} linhas de dados excedido.` }]
    };
  }

  const rows: FiscalMatrixRow[] = [];
  let lineNo = 2;
  for (const line of dataLines) {
    const parsed = parseDataLine(line);
    if (!parsed.ok) {
      errors.push({ line: lineNo, message: parsed.message });
    } else {
      rows.push(parsed.row);
    }
    lineNo += 1;
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, rows };
}
