"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateChecklistAnswers = validateChecklistAnswers;
/**
 * Valida que cada item obrigatório do template possui answers[id].ok === true.
 */
function validateChecklistAnswers(items, answers) {
    const missing = [];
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
