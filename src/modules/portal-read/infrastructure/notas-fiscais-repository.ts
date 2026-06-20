import type { Pool } from "pg";
import { getPool } from "../../../platform/persistence/pool";

export type NotaFiscalResumoRow = {
  referencia_externa: string | null;
  chat_id: string | null;
  tipo_documento: string | null;
  ambiente: string | null;
  data_emissao: string | null;
  data_competencia: string | null;
  natureza_operacao: string | null;
  cpf_cnpj_tomador: string | null;
  nome_tomador: string | null;
  descricao_servico: string | null;
  valor_servicos: string | null;
  status_emissao: string | null;
  status_focus: string | null;
  numero_nfse: string | null;
  codigo_verificacao: string | null;
  created_at: Date | null;
  updated_at: Date | null;
  tenant_id: string | null;
  tenant_uuid_text: string | null;
  tenant_slug: string | null;
  tenant_nome: string | null;
};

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

export async function listNotasFiscaisResumoByTenant(
  tenantId: string,
  pool: Pool = getPool()
): Promise<NotaFiscalResumoRow[]> {
  const r = await pool.query<NotaFiscalResumoRow>(LIST_SQL, [tenantId]);
  return r.rows;
}
