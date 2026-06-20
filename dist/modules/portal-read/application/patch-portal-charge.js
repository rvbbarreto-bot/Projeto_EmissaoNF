"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.patchPortalChargeBodySchema = void 0;
exports.parsePatchPortalChargeBody = parsePatchPortalChargeBody;
exports.patchPortalChargeUseCase = patchPortalChargeUseCase;
const zod_1 = require("zod");
const charge_repository_1 = require("../../billing-core/infrastructure/charge-repository");
exports.patchPortalChargeBodySchema = zod_1.z
    .object({
    amount: zod_1.z.number().positive().optional(),
    due_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    metadata: zod_1.z.record(zod_1.z.unknown()).optional()
})
    .refine((d) => d.amount !== undefined || d.due_date !== undefined || d.metadata !== undefined, {
    message: "Informe ao menos um campo: amount, due_date ou metadata.",
    path: ["body"]
});
function parsePatchPortalChargeBody(raw) {
    const parsed = exports.patchPortalChargeBodySchema.safeParse(raw);
    if (!parsed.success) {
        return { ok: false, issues: parsed.error.issues };
    }
    return { ok: true, value: parsed.data };
}
async function patchPortalChargeUseCase(client, chargeId, raw) {
    const parsed = parsePatchPortalChargeBody(raw);
    if (!parsed.ok) {
        return { ok: false, kind: "validation", issues: parsed.issues };
    }
    const result = await (0, charge_repository_1.patchChargeEditableFields)(client, chargeId, {
        amount: parsed.value.amount,
        dueDate: parsed.value.due_date,
        metadata: parsed.value.metadata
    });
    if (!result.ok) {
        if (result.reason === "not_found") {
            return { ok: false, kind: "not_found" };
        }
        return { ok: false, kind: "not_editable" };
    }
    return { ok: true, charge: result.charge };
}
