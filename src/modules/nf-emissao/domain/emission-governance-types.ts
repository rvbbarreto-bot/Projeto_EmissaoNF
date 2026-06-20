export type ChecklistItem = {
  id: string;
  label_pt?: string;
  required?: boolean;
};

export type AutomacaoTenantGovernanceRow = {
  id: string;
  strict_emission_enabled: boolean;
  terms_of_service_version: string | null;
  terms_of_service_accepted_at: Date | null;
  fiscal_allow_municipio_tomador_fallback: boolean | null;
};

export type ChecklistTemplateRow = {
  checklist_version: string;
  items: ChecklistItem[];
};

export type ChecklistCompletionRow = {
  answers: Record<string, { ok?: boolean; note?: string }>;
};

export type PreEmitGateInput = {
  automacao_tenant_id: string;
  cnpj_emissor: string;
};

export type PreEmitBlockedCode =
  | "INVALID_CNPJ"
  | "TENANT_NOT_FOUND"
  | "CHECKLIST_INCOMPLETE"
  | "CHECKLIST_ANSWERS_INVALID"
  | "TERMS_NOT_ACCEPTED";

export type PreEmitGateResult =
  | {
      ok: true;
      strict: boolean;
      skipped_reason?: "strict_off";
      checklist_version?: string;
      fiscal_allow_municipio_tomador_fallback: boolean | null;
    }
  | {
      ok: false;
      strict: boolean;
      blocked_codes: PreEmitBlockedCode[];
      detail?: string;
      checklist_version?: string;
    };
