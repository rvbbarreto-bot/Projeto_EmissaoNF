/**
 * F1b — lacunas declaradas em relação a um leiaute NT / Focus “completo”.
 * Lista estática: homologação Focus deve confirmar o que ainda falta no `focus_payload` v1.
 */

export const NT_READINESS_SCHEMA = "exeq.nt_readiness.v0" as const;

/** Identificadores estáveis para triagem (não são códigos de bloqueio HTTP). */
export const NT_MISSING_FOR_FULL_COMPLIANCE_V0: readonly string[] = [
  "ibs_cbs_valores_ou_declaracao_nt",
  "classificacao_tributaria_nt_completa",
  "tomador_identificacao_focus_completa",
  "discriminacao_servicos_leiaute_focus_municipio",
  "regimes_especiais_credito_presumido_nt"
] as const;

export type NtReadinessV0 = {
  schema: typeof NT_READINESS_SCHEMA;
  missing_for_full_nt_compliance: readonly string[];
  note: string;
};

export function buildNtReadinessV0(): NtReadinessV0 {
  return {
    schema: NT_READINESS_SCHEMA,
    missing_for_full_nt_compliance: [...NT_MISSING_FOR_FULL_COMPLIANCE_V0],
    note:
      "F1b: conferir com homologação Focus / parecer fiscal quais itens o município exige além do payload v1. Não substitui validação do provedor."
  };
}
