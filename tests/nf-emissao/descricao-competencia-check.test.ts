import { describe, expect, it } from "vitest";
import {
  analyzeDescricaoVsCompetencia,
  checkDescricaoCompetencia,
  normalizeDescricaoCompetenciaPolicy,
  parseCompetenceMonthYear
} from "../../src/modules/nf-emissao/descricao-competencia-check";

describe("parseCompetenceMonthYear", () => {
  it("parseia DD/MM/AAAA", () => {
    expect(parseCompetenceMonthYear("24/04/2026")).toEqual({ month: 4, year: 2026 });
  });
  it("parseia ISO", () => {
    expect(parseCompetenceMonthYear("2026-04-24")).toEqual({ month: 4, year: 2026 });
  });
  it("retorna null para vazio ou inválido", () => {
    expect(parseCompetenceMonthYear("")).toBeNull();
    expect(parseCompetenceMonthYear("xx")).toBeNull();
  });
});

describe("analyzeDescricaoVsCompetencia", () => {
  it("detecta em março vs competência abril", () => {
    const r = analyzeDescricaoVsCompetencia(
      "Nota referente a serviços prestados em março de 2026",
      "24/04/2026"
    );
    expect(r.conflict).toBe(true);
    expect(r.reasons.length).toBeGreaterThan(0);
  });

  it("detecta março/2026 vs competência abril/2026", () => {
    const r = analyzeDescricaoVsCompetencia("Serviços em março/2026 conforme contrato", "24/04/2026");
    expect(r.conflict).toBe(true);
  });

  it("não conflita quando mês alinhado (em abril)", () => {
    const r = analyzeDescricaoVsCompetencia("Serviços prestados em abril de 2026", "24/04/2026");
    expect(r.conflict).toBe(false);
  });

  it("não conflita quando não há período explícito", () => {
    const r = analyzeDescricaoVsCompetencia("Suporte técnico em informática conforme OS 123", "24/04/2026");
    expect(r.conflict).toBe(false);
  });

  it("não exige match em 'Rua Março' sem padrão 'em …'", () => {
    const r = analyzeDescricaoVsCompetencia("Entrega na Rua Março, 100", "24/04/2026");
    expect(r.conflict).toBe(false);
  });
});

describe("checkDescricaoCompetencia (policy)", () => {
  it("off ignora tudo", () => {
    const r = checkDescricaoCompetencia("em março de 2026", "24/04/2026", "off");
    expect(r.ok).toBe(true);
    expect(r.conflict).toBe(false);
  });

  it("warn: conflito mas ok true", () => {
    const r = checkDescricaoCompetencia("em março de 2026", "24/04/2026", "warn");
    expect(r.ok).toBe(true);
    expect(r.conflict).toBe(true);
    expect(r.reasons.length).toBeGreaterThan(0);
  });

  it("block: conflito e ok false", () => {
    const r = checkDescricaoCompetencia("em março de 2026", "24/04/2026", "block");
    expect(r.ok).toBe(false);
    expect(r.conflict).toBe(true);
  });
});

describe("normalizeDescricaoCompetenciaPolicy", () => {
  it("normaliza valores válidos", () => {
    expect(normalizeDescricaoCompetenciaPolicy("WARN")).toBe("warn");
    expect(normalizeDescricaoCompetenciaPolicy("BLOCK")).toBe("block");
  });
  it("default off para lixo", () => {
    expect(normalizeDescricaoCompetenciaPolicy("xyz")).toBe("off");
  });
});
