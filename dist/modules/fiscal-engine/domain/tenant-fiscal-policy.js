"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tenantFiscalPolicySchema = void 0;
exports.parseTenantFiscalPolicy = parseTenantFiscalPolicy;
const zod_1 = require("zod");
/**
 * Política fiscal persistida por tenant (cadastro mestre).
 * Isolamento: cada registro é escopado a um único tenantId.
 */
exports.tenantFiscalPolicySchema = zod_1.z.object({
    tenantId: zod_1.z.string().min(1),
    /** Rollback imediato: força legado para todos os perfis de competência */
    forceLegacyOnly: zod_1.z.boolean().default(false),
    /**
     * Data inicial (competência) em que o tenant passa a usar o motor RTC declarativo.
     * Competências estritamente anteriores permanecem legado.
     * Formato YYYY-MM-DD.
     */
    rtcDeclarativeEffectiveFrom: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    rtcRates: zod_1.z
        .object({
        cbsRate: zod_1.z.string(),
        ibsRate: zod_1.z.string()
    })
        .optional()
});
function parseTenantFiscalPolicy(raw) {
    return exports.tenantFiscalPolicySchema.parse(raw);
}
