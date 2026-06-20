"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createChargeBodySchema = void 0;
exports.createChargeUseCase = createChargeUseCase;
const zod_1 = require("zod");
const charge_repository_1 = require("../infrastructure/charge-repository");
exports.createChargeBodySchema = zod_1.z.object({
    reference: zod_1.z.string().min(1).max(128),
    idempotency_key: zod_1.z.string().min(8).max(128),
    amount: zod_1.z.number().positive(),
    due_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    provider: zod_1.z.string().max(64).optional(),
    provider_charge_id: zod_1.z.string().max(128).optional(),
    metadata: zod_1.z.record(zod_1.z.unknown()).optional()
});
async function createChargeUseCase(client, raw) {
    const parsed = exports.createChargeBodySchema.safeParse(raw);
    if (!parsed.success) {
        const err = new Error("VALIDATION_ERROR");
        err.issues = parsed.error.issues;
        throw err;
    }
    return (0, charge_repository_1.insertCharge)(client, {
        reference: parsed.data.reference,
        idempotencyKey: parsed.data.idempotency_key,
        amount: parsed.data.amount,
        dueDate: parsed.data.due_date,
        provider: parsed.data.provider,
        providerChargeId: parsed.data.provider_charge_id,
        metadata: parsed.data.metadata
    });
}
