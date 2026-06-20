import { describe, expect, it } from "vitest";
import {
  buildFocusPayloadBrNfseV1,
  roundMoney2,
  FOCUS_BR_NFSE_PAYLOAD_VERSION
} from "../../src/modules/rt-fiscal-deterministic/application/build-focus-payload-v1";

const TENANT = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const PROFILE = "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22";
const RULE = "c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33";

describe("buildFocusPayloadBrNfseV1", () => {
  it("monta payload versionado e calcula ISS (2 decimais)", () => {
    const p = buildFocusPayloadBrNfseV1({
      automacao_tenant_id: TENANT,
      cnpj_emitente: "12345678000199",
      competencia: "2026-04-01",
      municipio_codigo_ibge: "3550308",
      codigo_servico: "01.01",
      valor_servico: 1000,
      rt_resolve: {
        aliquota: 0.02,
        retencao: false,
        regra_id: RULE,
        regra_versao: 1,
        catalog_version: "v1",
        fiscal_profile_id: PROFILE
      }
    });
    expect(p.payload_version).toBe(FOCUS_BR_NFSE_PAYLOAD_VERSION);
    expect(p.schema).toBe("exeq.focus_br_nfse.v1");
    expect(p.tributos_municipais.iss.valor_iss).toBe(20);
    expect(p.tributos_municipais.iss.base_calculo).toBe(1000);
    expect(p.rastreabilidade_rt.regra_id).toBe(RULE);
  });
});

describe("roundMoney2", () => {
  it("arredonda para 2 casas", () => {
    expect(roundMoney2(10.015)).toBe(10.02);
    expect(roundMoney2(10.01)).toBe(10.01);
  });
});
