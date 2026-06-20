/**
 * Wave 2 B.3 (núcleo): classificar 0 / 1 / >1 linhas da matriz para um candidato.
 * Persistência e queries SQL ficam fora deste módulo (testável em puro).
 */
export type FiscalMatrixRow = {
  matrix_version: string;
  ibge_municipio_code: string;
  codigo_servico: string;
  regime_tributario: string;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  aliquota_iss: string | null;
  source_label: string;
};

export type FiscalMatrixCandidate = {
  matrix_version: string;
  ibge_municipio_code: string;
  codigo_servico: string;
  regime_tributario: string;
  /** ISO date YYYY-MM-DD — comparação lexical com vigência. */
  competence_date: string;
};

export type MatrixResolution =
  | { outcome: "zero"; codes: ["MATRIX_ZERO_MATCHES"] }
  | { outcome: "one"; codes: []; row: FiscalMatrixRow }
  | { outcome: "many"; codes: ["MATRIX_AMBIGUOUS"]; rows: FiscalMatrixRow[] };

function inVigencia(row: FiscalMatrixRow, competenceDate: string): boolean {
  if (competenceDate < row.vigencia_inicio) {
    return false;
  }
  if (row.vigencia_fim != null && competenceDate > row.vigencia_fim) {
    return false;
  }
  return true;
}

function matchesKeys(row: FiscalMatrixRow, c: FiscalMatrixCandidate): boolean {
  return (
    row.matrix_version === c.matrix_version &&
    row.ibge_municipio_code === c.ibge_municipio_code &&
    row.codigo_servico === c.codigo_servico &&
    row.regime_tributario === c.regime_tributario
  );
}

export function resolveParameterMatrix(rows: FiscalMatrixRow[], candidate: FiscalMatrixCandidate): MatrixResolution {
  const filtered = rows.filter((r) => matchesKeys(r, candidate) && inVigencia(r, candidate.competence_date));
  if (filtered.length === 0) {
    return { outcome: "zero", codes: ["MATRIX_ZERO_MATCHES"] };
  }
  if (filtered.length === 1) {
    return { outcome: "one", codes: [], row: filtered[0]! };
  }
  return { outcome: "many", codes: ["MATRIX_AMBIGUOUS"], rows: filtered };
}
