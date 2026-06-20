"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPortalChargeUseCase = createPortalChargeUseCase;
const zod_1 = require("zod");
const create_charge_1 = require("../../billing-core/application/create-charge");
const charge_repository_1 = require("../../billing-core/infrastructure/charge-repository");
const portalChargeCreateSchema = create_charge_1.createChargeBodySchema.extend({
    portal_cliente_id: zod_1.z.string().uuid().optional()
});
async function createPortalChargeUseCase(client, automacaoTenantId, raw) {
    const parsed = portalChargeCreateSchema.safeParse(raw);
    if (!parsed.success) {
        const err = new Error("VALIDATION_ERROR");
        err.issues = parsed.error.issues;
        throw err;
    }
    const data = parsed.data;
    if (data.portal_cliente_id) {
        const chk = await client.query(`SELECT 1 FROM portal.cliente WHERE id = $1::uuid AND tenant_id = $2 LIMIT 1`, [data.portal_cliente_id, automacaoTenantId]);
        if (chk.rowCount === 0) {
            throw new Error("PORTAL_CLIENTE_NOT_FOUND");
        }
    }
    const metadata = { ...(data.metadata ?? {}) };
    if (data.portal_cliente_id) {
        metadata.portal_cliente_id = data.portal_cliente_id;
    }
    return (0, charge_repository_1.insertCharge)(client, {
        reference: data.reference,
        idempotencyKey: data.idempotency_key,
        amount: data.amount,
        dueDate: data.due_date,
        provider: data.provider,
        providerChargeId: data.provider_charge_id,
        metadata
    });
}
