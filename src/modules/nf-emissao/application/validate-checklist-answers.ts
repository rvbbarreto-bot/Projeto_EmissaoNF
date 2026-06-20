import type { ChecklistItem } from "../domain/emission-governance-types";

/**
 * Valida que cada item obrigatório do template possui answers[id].ok === true.
 */
export function validateChecklistAnswers(
  items: ChecklistItem[],
  answers: Record<string, { ok?: boolean; note?: string }>
): { valid: true } | { valid: false; missing_item_ids: string[] } {
  const missing: string[] = [];
  for (const item of items) {
    if (item.required === false) {
      continue;
    }
    const a = answers[item.id];
    if (!a || a.ok !== true) {
      missing.push(item.id);
    }
  }
  if (missing.length > 0) {
    return { valid: false, missing_item_ids: missing };
  }
  return { valid: true };
}
