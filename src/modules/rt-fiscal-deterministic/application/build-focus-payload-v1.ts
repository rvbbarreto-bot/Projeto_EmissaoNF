/**
 * Payload Builder v1 — contrato JSON estável para encaminhar ao Focus / adaptador municipal.
 * Determinístico: sem interpretação fiscal; valores vêm do resolve RT + `valor_servico` informado pelo orquestrador.
 */

export const FOCUS_BR_NFSE_PAYLOAD_VERSION = "1.0.0";

export type FocusBrNfsePayloadV1 = {
  payload_version: string;
  schema: "exeq.focus_br_nfse.v1";
  automacao_tenant_id: string;
  prestador: { cnpj: string };
  servico: {
    competencia: string;
    municipio_codigo_ibge: string;
    codigo_servico: string;
    valor_servico: number;
  };
  tributos_municipais: {
    iss: {
      aliquota: number;
      retencao_padrao: boolean;
      base_calculo: number;
      valor_iss: number;
    };
  };
  rastreabilidade_rt: {
    regra_id: string;
    regra_versao: number;
    catalog_version: string;
    fiscal_profile_id: string;
  };
};

export type BuildFocusPayloadV1Input = {
  automacao_tenant_id: string;
  cnpj_emitente: string;
  competencia: string;
  municipio_codigo_ibge: string;
  codigo_servico: string;
  valor_servico: number;
  rt_resolve: {
    aliquota: number;
    retencao: boolean;
    regra_id: string;
    regra_versao: number;
    catalog_version: string;
    fiscal_profile_id: string;
  };
};

/** Arredondamento monetário 2 casas (BRL típico em exibição; Focus pode exigir ajuste fino na homologação). */
export function roundMoney2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function buildFocusPayloadBrNfseV1(input: BuildFocusPayloadV1Input): FocusBrNfsePayloadV1 {
  const base = input.valor_servico;
  const valorIss = roundMoney2(base * input.rt_resolve.aliquota);
  return {
    payload_version: FOCUS_BR_NFSE_PAYLOAD_VERSION,
    schema: "exeq.focus_br_nfse.v1",
    automacao_tenant_id: input.automacao_tenant_id,
    prestador: { cnpj: input.cnpj_emitente },
    servico: {
      competencia: input.competencia,
      municipio_codigo_ibge: input.municipio_codigo_ibge,
      codigo_servico: input.codigo_servico,
      valor_servico: roundMoney2(base)
    },
    tributos_municipais: {
      iss: {
        aliquota: input.rt_resolve.aliquota,
        retencao_padrao: input.rt_resolve.retencao,
        base_calculo: roundMoney2(base),
        valor_iss: valorIss
      }
    },
    rastreabilidade_rt: {
      regra_id: input.rt_resolve.regra_id,
      regra_versao: input.rt_resolve.regra_versao,
      catalog_version: input.rt_resolve.catalog_version,
      fiscal_profile_id: input.rt_resolve.fiscal_profile_id
    }
  };
}
