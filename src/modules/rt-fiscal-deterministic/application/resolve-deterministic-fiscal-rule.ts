import {
  resolveParameterMatrix,
  type FiscalMatrixCandidate,
  type FiscalMatrixRow
} from "../../fiscal-matrix/application/resolve-parameter-matrix";

/** Linha de catálogo municipal (RT §4.2) — espelho lógico da tabela `automacao.municipal_tax_rule`. */
export type MunicipalTaxRuleRow = {
  id: string;
  catalog_version: string;
  municipio_codigo_ibge: string;
  codigo_servico: string;
  regime_aplicavel: string;
  data_inicio_vigencia: string;
  data_fim_vigencia: string | null;
  aliquota_iss: string;
  retencao_padrao: boolean;
  status: "ATIVO" | "INATIVO";
  versao: number;
};

export type FiscalProfileGate = {
  status: "RASCUNHO" | "EM_VALIDACAO" | "APROVADO" | "BLOQUEADO";
  catalog_version: string;
  /** Deve coincidir com `regime_aplicavel` das linhas do catálogo (ex.: SN, LP, LR). */
  regime_tributario: string;
};

export type DeterministicResolveInput = {
  competence_date: string;
  municipio_codigo_ibge: string;
  codigo_servico: string;
};

export type DeterministicResolveOk = {
  ok: true;
  aliquota: number;
  retencao: boolean;
  regra_id: string;
  regra_versao: number;
  catalog_version: string;
};

export type DeterministicResolveErr = {
  ok: false;
  blocked_codes: string[];
  detail: string;
};

/**
 * Teto de alíquota ISS no resolvedor RT (Validator Fase 2 mínima).
 * O BD permite até 30%; aqui o default **5%** alinha ao RT até confirmação contábil ampliada.
 * Override: `RT_FISCAL_MAX_ISS_ALIQUOTA=0.30` (máx. 0.30).
 */
export function getRtFiscalMaxIssAliquotaCap(): number {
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

function ruleToMatrixRow(r: MunicipalTaxRuleRow): FiscalMatrixRow {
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

function findRuleForMatrixRow(active: MunicipalTaxRuleRow[], row: FiscalMatrixRow): MunicipalTaxRuleRow | undefined {
  return active.find(
    (r) =>
      r.catalog_version === row.matrix_version &&
      r.municipio_codigo_ibge === row.ibge_municipio_code &&
      r.codigo_servico === row.codigo_servico &&
      r.regime_aplicavel === row.regime_tributario &&
      r.data_inicio_vigencia === row.vigencia_inicio &&
      (r.data_fim_vigencia ?? null) === (row.vigencia_fim ?? null) &&
      Number(r.aliquota_iss) === Number(row.aliquota_iss ?? "")
  );
}

/**
 * RT — FiscalRuleResolver determinístico: reaproveita `resolveParameterMatrix` (B.3).
 * Persistência fica fora; passar apenas linhas ATIVAS do catálogo já filtradas por tenant.
 */
export function resolveDeterministicFiscalRule(
  profile: FiscalProfileGate,
  rules: MunicipalTaxRuleRow[],
  input: DeterministicResolveInput
): DeterministicResolveOk | DeterministicResolveErr {
  if (profile.status !== "APROVADO") {
    return {
      ok: false,
      blocked_codes: ["FISCAL_PROFILE_NOT_APPROVED"],
      detail: `Perfil fiscal com status "${profile.status}"; emissão exige APROVADO.`
    };
  }

  const active = rules.filter((r) => r.status === "ATIVO" && r.catalog_version === profile.catalog_version);
  const matrixRows = active.map(ruleToMatrixRow);

  const candidate: FiscalMatrixCandidate = {
    matrix_version: profile.catalog_version,
    ibge_municipio_code: input.municipio_codigo_ibge,
    codigo_servico: input.codigo_servico,
    regime_tributario: profile.regime_tributario,
    competence_date: input.competence_date
  };

  const res = resolveParameterMatrix(matrixRows, candidate);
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
