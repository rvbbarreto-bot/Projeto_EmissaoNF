import type { AutomacaoGovernanceRepository } from "../infrastructure/automacao-governance-repository";
import { validateChecklistAnswers } from "./validate-checklist-answers";

/** Porta mínima para testes (mock) sem instanciar o repositório real. */
export type ChecklistCompletionRepositoryPort = Pick<
  AutomacaoGovernanceRepository,
  "fetchChecklistTemplateVersion" | "getPool" | "upsertChecklistCompletion"
>;

export type RecordChecklistCompletionInput = {
  automacao_tenant_id: string;
  cnpj_emissor: string;
  checklist_version: string;
  answers: Record<string, { ok?: boolean; note?: string }>;
  completed_by_label: string;
  completed_by_role: string | null;
  signature_note: string | null;
};

export type RecordChecklistCompletionResult =
  | { ok: true }
  | { ok: false; error: "template_not_found" | "answers_invalid"; missing_item_ids?: string[] };

export async function recordChecklistCompletion(
  repo: ChecklistCompletionRepositoryPort,
  input: RecordChecklistCompletionInput
): Promise<RecordChecklistCompletionResult> {
  const template = await repo.fetchChecklistTemplateVersion(input.checklist_version);
  if (!template) {
    return { ok: false, error: "template_not_found" };
  }
  const v = validateChecklistAnswers(template.items, input.answers);
  if (!v.valid) {
    return { ok: false, error: "answers_invalid", missing_item_ids: v.missing_item_ids };
  }

  const digits = input.cnpj_emissor.replace(/\D/g, "");
  if (digits.length !== 11 && digits.length !== 14) {
    return { ok: false, error: "answers_invalid", missing_item_ids: ["cnpj_emissor_invalido"] };
  }

  const client = await repo.getPool().connect();
  try {
    await client.query("BEGIN");
    await repo.upsertChecklistCompletion(client, {
      automacao_tenant_id: input.automacao_tenant_id,
      cnpj_emissor: digits,
      checklist_version: input.checklist_version,
      answers: input.answers,
      completed_by_label: input.completed_by_label,
      completed_by_role: input.completed_by_role,
      signature_note: input.signature_note
    });
    await client.query("COMMIT");
  } catch (e: unknown) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }

  return { ok: true };
}
