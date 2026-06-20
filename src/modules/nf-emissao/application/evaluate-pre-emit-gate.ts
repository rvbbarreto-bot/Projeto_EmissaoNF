import type {
  PreEmitGateInput,
  PreEmitGateResult,
  AutomacaoTenantGovernanceRow,
  ChecklistTemplateRow,
  ChecklistCompletionRow
} from "../domain/emission-governance-types";
import { validateChecklistAnswers } from "./validate-checklist-answers";

export type PreEmitGateDeps = {
  fetchTenant: (id: string) => Promise<AutomacaoTenantGovernanceRow | null>;
  fetchLatestTemplate: () => Promise<ChecklistTemplateRow | null>;
  fetchCompletion: (tenantId: string, cnpj: string, version: string) => Promise<ChecklistCompletionRow | null>;
};

export function normalizeCnpjEmissor(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 14) {
    return { ok: true, value: digits };
  }
  if (digits.length === 11) {
    return { ok: true, value: digits };
  }
  return { ok: false, error: "cnpj_emissor deve ter 11 (CPF) ou 14 (CNPJ) dígitos numéricos." };
}

export async function evaluatePreEmitGate(input: PreEmitGateInput, deps: PreEmitGateDeps): Promise<PreEmitGateResult> {
  const cnpj = normalizeCnpjEmissor(input.cnpj_emissor);
  if (!cnpj.ok) {
    return {
      ok: false,
      strict: false,
      blocked_codes: ["INVALID_CNPJ"],
      detail: cnpj.error
    };
  }

  const tenant = await deps.fetchTenant(input.automacao_tenant_id);
  if (!tenant) {
    return {
      ok: false,
      strict: false,
      blocked_codes: ["TENANT_NOT_FOUND"],
      detail: "Tenant automacao não encontrado."
    };
  }

  if (!tenant.strict_emission_enabled) {
    return {
      ok: true,
      strict: false,
      skipped_reason: "strict_off",
      fiscal_allow_municipio_tomador_fallback: tenant.fiscal_allow_municipio_tomador_fallback
    };
  }

  const template = await deps.fetchLatestTemplate();
  if (!template || template.items.length === 0) {
    return {
      ok: false,
      strict: true,
      blocked_codes: ["CHECKLIST_INCOMPLETE"],
      detail: "Nenhum template de checklist publicado no banco.",
      checklist_version: template?.checklist_version
    };
  }

  const completion = await deps.fetchCompletion(input.automacao_tenant_id, cnpj.value, template.checklist_version);
  if (!completion) {
    return {
      ok: false,
      strict: true,
      blocked_codes: ["CHECKLIST_INCOMPLETE"],
      detail: `Checklist não concluído para versão ${template.checklist_version}.`,
      checklist_version: template.checklist_version
    };
  }

  const v = validateChecklistAnswers(template.items, completion.answers);
  if (!v.valid) {
    return {
      ok: false,
      strict: true,
      blocked_codes: ["CHECKLIST_ANSWERS_INVALID"],
      detail: `Itens obrigatórios pendentes: ${v.missing_item_ids.join(", ")}.`,
      checklist_version: template.checklist_version
    };
  }

  if (!tenant.terms_of_service_accepted_at || !tenant.terms_of_service_version?.trim()) {
    return {
      ok: false,
      strict: true,
      blocked_codes: ["TERMS_NOT_ACCEPTED"],
      detail: "Aceite de termos (versão + data) obrigatório em modo estrito.",
      checklist_version: template.checklist_version
    };
  }

  return {
    ok: true,
    strict: true,
    checklist_version: template.checklist_version,
    fiscal_allow_municipio_tomador_fallback: tenant.fiscal_allow_municipio_tomador_fallback
  };
}
