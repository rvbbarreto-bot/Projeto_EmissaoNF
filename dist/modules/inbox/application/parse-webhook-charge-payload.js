"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseWebhookChargePayload = parseWebhookChargePayload;
const zod_1 = require("zod");
const canonicalStatusSchema = zod_1.z.enum([
    "rascunho",
    "emitida",
    "enviada",
    "pendente_pagamento",
    "paga",
    "vencida",
    "cancelada",
    "erro_emissao"
]);
const chargeInstructionSchema = zod_1.z
    .object({
    canonical_status: canonicalStatusSchema,
    reference: zod_1.z.string().min(1).max(256).optional(),
    provider_charge_id: zod_1.z.string().min(1).max(256).optional()
})
    .refine((v) => Boolean(v.reference?.trim()) || Boolean(v.provider_charge_id?.trim()), {
    message: "Informe reference ou provider_charge_id.",
    path: ["reference"]
});
function unwrapPayload(payload) {
    if (!payload || typeof payload !== "object") {
        return payload;
    }
    const p = payload;
    if (p.charge && typeof p.charge === "object") {
        return p.charge;
    }
    if (p.data && typeof p.data === "object") {
        return p.data;
    }
    if (p.payload && typeof p.payload === "object") {
        return p.payload;
    }
    return p;
}
function parseWebhookChargePayload(payload) {
    const candidate = unwrapPayload(payload);
    const parsed = chargeInstructionSchema.safeParse(candidate);
    if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
        return { ok: false, issues };
    }
    const d = parsed.data;
    return {
        ok: true,
        value: {
            canonicalStatus: d.canonical_status,
            reference: d.reference?.trim(),
            providerChargeId: d.provider_charge_id?.trim()
        }
    };
}
