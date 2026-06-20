"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordChecklistCompletion = recordChecklistCompletion;
const validate_checklist_answers_1 = require("./validate-checklist-answers");
async function recordChecklistCompletion(repo, input) {
    const template = await repo.fetchChecklistTemplateVersion(input.checklist_version);
    if (!template) {
        return { ok: false, error: "template_not_found" };
    }
    const v = (0, validate_checklist_answers_1.validateChecklistAnswers)(template.items, input.answers);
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
    }
    catch (e) {
        await client.query("ROLLBACK");
        throw e;
    }
    finally {
        client.release();
    }
    return { ok: true };
}
