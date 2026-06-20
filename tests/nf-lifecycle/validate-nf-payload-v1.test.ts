import { describe, expect, it } from "vitest";
import { validateNfPayloadV1 } from "../../src/modules/nf-lifecycle/application/validate-nf-payload-v1";

const good = {
  cnpj_prestador: "11.222.333/0001-81",
  razao_social_prestador: "X",
  municipio_prestador_ibge: "3550308",
  documento_tomador: "12345678901",
  nome_tomador: "T",
  municipio_tomador_ibge: "3550308",
  descricao_servico: "S",
  codigo_servico: "1.01",
  valor_servico: 10.5,
  competencia: "2026-04-01",
  natureza_operacao: "N",
  regime_tributario: "S",
  email_envio: "a@b.com"
};

describe("validateNfPayloadV1", () => {
  it("aceita payload mínimo válido", () => {
    const r = validateNfPayloadV1(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.payload.cnpj_prestador).toBe("11222333000181");
    }
  });
  it("rejeita valor zero", () => {
    const r = validateNfPayloadV1({ ...good, valor_servico: 0 });
    expect(r.ok).toBe(false);
  });
});
