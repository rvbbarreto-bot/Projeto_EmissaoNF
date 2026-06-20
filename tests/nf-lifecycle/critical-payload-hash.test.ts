import { describe, expect, it } from "vitest";
import { hashClientConfirmation, hashCriticalPayload } from "../../src/modules/nf-lifecycle/application/critical-payload-hash";
import type { NfPayloadV1 } from "../../src/modules/nf-lifecycle/domain/nf-issue-types";

const base = (): NfPayloadV1 => ({
  cnpj_prestador: "11222333000181",
  razao_social_prestador: "A",
  municipio_prestador_ibge: "3550308",
  documento_tomador: "12345678901",
  nome_tomador: "B",
  municipio_tomador_ibge: "3550308",
  descricao_servico: "S",
  codigo_servico: "1.01",
  valor_servico: 100,
  competencia: "2026-04-01",
  natureza_operacao: "N",
  regime_tributario: "SIMPLES",
  email_envio: "a@b.com"
});

describe("hashCriticalPayload", () => {
  it("muda com valor_servico", () => {
    const a = base();
    const b = { ...a, valor_servico: 200 };
    expect(hashCriticalPayload(a)).not.toBe(hashCriticalPayload(b));
  });
  it("estável para mesmo conteúdo", () => {
    const a = base();
    expect(hashCriticalPayload(a)).toBe(hashCriticalPayload({ ...a }));
  });
});

describe("hashClientConfirmation", () => {
  it("inclui texto de confirmação", () => {
    const p = base();
    const t1 = "Declaro que li.";
    const t2 = "Declaro que li e concordo.";
    expect(hashClientConfirmation(p, t1)).not.toBe(hashClientConfirmation(p, t2));
  });
});
