"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveParameterMatrix = resolveParameterMatrix;
function inVigencia(row, competenceDate) {
    if (competenceDate < row.vigencia_inicio) {
        return false;
    }
    if (row.vigencia_fim != null && competenceDate > row.vigencia_fim) {
        return false;
    }
    return true;
}
function matchesKeys(row, c) {
    return (row.matrix_version === c.matrix_version &&
        row.ibge_municipio_code === c.ibge_municipio_code &&
        row.codigo_servico === c.codigo_servico &&
        row.regime_tributario === c.regime_tributario);
}
function resolveParameterMatrix(rows, candidate) {
    const filtered = rows.filter((r) => matchesKeys(r, candidate) && inVigencia(r, candidate.competence_date));
    if (filtered.length === 0) {
        return { outcome: "zero", codes: ["MATRIX_ZERO_MATCHES"] };
    }
    if (filtered.length === 1) {
        return { outcome: "one", codes: [], row: filtered[0] };
    }
    return { outcome: "many", codes: ["MATRIX_AMBIGUOUS"], rows: filtered };
}
