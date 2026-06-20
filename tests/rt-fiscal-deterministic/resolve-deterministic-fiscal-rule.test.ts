import { describe, expect, it } from "vitest";
import {
  resolveDeterministicFiscalRule,
  type MunicipalTaxRuleRow
} from "../../src/modules/rt-fiscal-deterministic/application/resolve-deterministic-fiscal-rule";

const baseRule = (over: Partial<MunicipalTaxRuleRow>): MunicipalTaxRuleRow => ({
  id: "r1",
  catalog_version: "cat-v1",
  municipio_codigo_ibge: "3550308",
  codigo_servico: "01.01",
  regime_aplicavel: "LP",
  data_inicio_vigencia: "2026-01-01",
  data_fim_vigencia: null,
  aliquota_iss: "0.02",
  retencao_padrao: false,
  status: "ATIVO",
  versao: 1,
  ...over
});

describe("resolveDeterministicFiscalRule (RT)", () => {
  const profileApproved = {
    status: "APROVADO" as const,
    catalog_version: "cat-v1",
    regime_tributario: "LP"
  };

  const input = {
    competence_date: "2026-04-15",
    municipio_codigo_ibge: "3550308",
    codigo_servico: "01.01"
  };

  it("bloqueia se perfil não APROVADO", () => {
    const r = resolveDeterministicFiscalRule(
      { ...profileApproved, status: "RASCUNHO" },
      [baseRule({})],
      input
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("FISCAL_PROFILE_NOT_APPROVED");
    }
  });

  it("retorna alíquota e metadados quando há exatamente uma regra", () => {
    const r = resolveDeterministicFiscalRule(profileApproved, [baseRule({ id: "rule-uuid-1", retencao_padrao: true })], input);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.aliquota).toBe(0.02);
      expect(r.retencao).toBe(true);
      expect(r.regra_id).toBe("rule-uuid-1");
      expect(r.regra_versao).toBe(1);
    }
  });

  it("MATRIX_ZERO_MATCHES quando não há regra ATIVA", () => {
    const r = resolveDeterministicFiscalRule(profileApproved, [baseRule({ status: "INATIVO" })], input);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("MATRIX_ZERO_MATCHES");
    }
  });

  it("MATRIX_AMBIGUOUS quando duas linhas cobrem a mesma competência", () => {
    const rules = [
      baseRule({ id: "a", data_inicio_vigencia: "2026-01-01", data_fim_vigencia: "2026-12-31" }),
      baseRule({
        id: "b",
        data_inicio_vigencia: "2026-06-01",
        data_fim_vigencia: null,
        aliquota_iss: "0.03"
      })
    ];
    const r = resolveDeterministicFiscalRule(profileApproved, rules, {
      ...input,
      competence_date: "2026-08-01"
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked_codes).toContain("MATRIX_AMBIGUOUS");
    }
  });

  it("ignora regras de outro catalog_version", () => {
    const r = resolveDeterministicFiscalRule(profileApproved, [baseRule({ catalog_version: "outro" })], input);
    expect(r.ok).toBe(false);
  });

  it("RT_ALIQUOTA_EXCEEDS_CAP quando alíquota acima do teto default (5%)", () => {
    const prev = process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
    try {
      delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
      const r = resolveDeterministicFiscalRule(profileApproved, [baseRule({ aliquota_iss: "0.06" })], input);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.blocked_codes).toContain("RT_ALIQUOTA_EXCEEDS_CAP");
      }
      process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = "0.10";
      const r2 = resolveDeterministicFiscalRule(profileApproved, [baseRule({ aliquota_iss: "0.06" })], input);
      expect(r2.ok).toBe(true);
    } finally {
      if (prev === undefined) {
        delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
      } else {
        process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = prev;
      }
    }
  });
});
