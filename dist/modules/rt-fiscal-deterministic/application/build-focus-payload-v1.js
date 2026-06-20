"use strict";
/**
 * Payload Builder v1 — contrato JSON estável para encaminhar ao Focus / adaptador municipal.
 * Determinístico: sem interpretação fiscal; valores vêm do resolve RT + `valor_servico` informado pelo orquestrador.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FOCUS_BR_NFSE_PAYLOAD_VERSION = void 0;
exports.roundMoney2 = roundMoney2;
exports.buildFocusPayloadBrNfseV1 = buildFocusPayloadBrNfseV1;
exports.FOCUS_BR_NFSE_PAYLOAD_VERSION = "1.0.0";
/** Arredondamento monetário 2 casas (BRL típico em exibição; Focus pode exigir ajuste fino na homologação). */
function roundMoney2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}
function buildFocusPayloadBrNfseV1(input) {
    const base = input.valor_servico;
    const valorIss = roundMoney2(base * input.rt_resolve.aliquota);
    return {
        payload_version: exports.FOCUS_BR_NFSE_PAYLOAD_VERSION,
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
