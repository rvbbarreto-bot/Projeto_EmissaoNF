"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRtFiscalMaxIssAliquotaCap = getRtFiscalMaxIssAliquotaCap;
exports.resolveDeterministicFiscalRule = resolveDeterministicFiscalRule;
const resolve_parameter_matrix_1 = require("../../fiscal-matrix/application/resolve-parameter-matrix");
/**
 * Teto de alíquota ISS no resolvedor RT (Validator Fase 2 mínima).
 * O BD permite até 30%; aqui o default **5%** alinha ao RT até confirmação contábil ampliada.
 * Override: `RT_FISCAL_MAX_ISS_ALIQUOTA=0.30` (máx. 0.30).
 */
function getRtFiscalMaxIssAliquotaCap() {
    const raw = typeof process !== "undefined" ? process.env.RT_FISCAL_MAX_ISS_ALIQUOTA?.trim() : "";
    if (!raw) {
        return 0.05;
    }
    const n = Number(raw.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) {
        return 0.05;
    }
    return Math.min(n, 0.3);
}
function ruleToMatrixRow(r) {
    return {
        matrix_version: r.catalog_version,
        ibge_municipio_code: r.municipio_codigo_ibge,
        codigo_servico: r.codigo_servico,
        regime_tributario: r.regime_aplicavel,
        vigencia_inicio: r.data_inicio_vigencia,
        vigencia_fim: r.data_fim_vigencia,
        aliquota_iss: r.aliquota_iss,
        source_label: r.id
    };
}
function findRuleForMatrixRow(active, row) {
    return active.find((r) => r.catalog_version === row.matrix_version &&
        r.municipio_codigo_ibge === row.ibge_municipio_code &&
        r.codigo_servico === row.codigo_servico &&
        r.regime_aplicavel === row.regime_tributario &&
        r.data_inicio_vigencia === row.vigencia_inicio &&
        (r.data_fim_vigencia ?? null) === (row.vigencia_fim ?? null) &&
        Number(r.aliquota_iss) === Number(row.aliquota_iss ?? ""));
}
/**
 * RT — FiscalRuleResolver determinístico: reaproveita `resolveParameterMatrix` (B.3).
 * Persistência fica fora; passar apenas linhas ATIVAS do catálogo já filtradas por tenant.
 */
function resolveDeterministicFiscalRule(profile, rules, input) {
    if (profile.status !== "APROVADO") {
        return {
            ok: false,
            blocked_codes: ["FISCAL_PROFILE_NOT_APPROVED"],
            detail: `Perfil fiscal com status "${profile.status}"; emissão exige APROVADO.`
        };
    }
    const active = rules.filter((r) => r.status === "ATIVO" && r.catalog_version === profile.catalog_version);
    const matrixRows = active.map(ruleToMatrixRow);
    const candidate = {
        matrix_version: profile.catalog_version,
        ibge_municipio_code: input.municipio_codigo_ibge,
        codigo_servico: input.codigo_servico,
        regime_tributario: profile.regime_tributario,
        competence_date: input.competence_date
    };
    const res = (0, resolve_parameter_matrix_1.resolveParameterMatrix)(matrixRows, candidate);
    if (res.outcome === "zero") {
        return {
            ok: false,
            blocked_codes: [...res.codes],
            detail: "Nenhuma regra municipal ATIVA para a chave, vigência e regime."
        };
    }
    if (res.outcome === "many") {
        return {
            ok: false,
            blocked_codes: [...res.codes],
            detail: "Múltiplas regras ativas para a mesma chave e vigência; corrigir catálogo."
        };
    }
    const rule = findRuleForMatrixRow(active, res.row);
    if (!rule) {
        return {
            ok: false,
            blocked_codes: ["RULE_ROW_MISMATCH"],
            detail: "Resolver retornou linha sem correspondência no catálogo (erro interno)."
        };
    }
    const al = Number(res.row.aliquota_iss);
    if (!Number.isFinite(al)) {
        return {
            ok: false,
            blocked_codes: ["INVALID_ALIQUOTA"],
            detail: "Alíquota ISS inválida na regra selecionada."
        };
    }
    const cap = getRtFiscalMaxIssAliquotaCap();
    if (al > cap + 1e-12) {
        return {
            ok: false,
            blocked_codes: ["RT_ALIQUOTA_EXCEEDS_CAP"],
            detail: `Alíquota ${al} acima do teto configurado (${cap}). Ajuste a regra municipal ou RT_FISCAL_MAX_ISS_ALIQUOTA.`
        };
    }
    return {
        ok: true,
        aliquota: al,
        retencao: rule.retencao_padrao,
        regra_id: rule.id,
        regra_versao: rule.versao,
        catalog_version: profile.catalog_version
    };
}
