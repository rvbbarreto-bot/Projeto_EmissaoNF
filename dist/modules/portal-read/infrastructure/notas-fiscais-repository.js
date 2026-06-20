"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listNotasFiscaisResumoByTenant = listNotasFiscaisResumoByTenant;
const pool_1 = require("../../../platform/persistence/pool");
const LIST_SQL = `
  SELECT
    referencia_externa,
    chat_id,
    tipo_documento,
    ambiente,
    data_emissao::text,
    data_competencia::text,
    natureza_operacao,
    cpf_cnpj_tomador,
    nome_tomador,
    descricao_servico,
    valor_servicos::text,
    status_emissao,
    status_focus,
    numero_nfse,
    codigo_verificacao,
    created_at,
    updated_at,
    tenant_id,
    tenant_uuid_text,
    tenant_slug,
    tenant_nome
  FROM portal.vw_notas_fiscais_resumo
  WHERE tenant_id = $1
  ORDER BY created_at DESC NULLS LAST
  LIMIT 500
`;
async function listNotasFiscaisResumoByTenant(tenantId, pool = (0, pool_1.getPool)()) {
    const r = await pool.query(LIST_SQL, [tenantId]);
    return r.rows;
}
