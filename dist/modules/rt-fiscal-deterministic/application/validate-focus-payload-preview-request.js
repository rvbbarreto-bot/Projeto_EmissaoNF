"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.focusPayloadPreviewBodySchema = void 0;
exports.safeParseFocusPayloadPreviewBody = safeParseFocusPayloadPreviewBody;
const zod_1 = require("zod");
const validate_rt_resolve_request_1 = require("./validate-rt-resolve-request");
const rtResolveOk = zod_1.z.object({
    ok: zod_1.z.literal(true),
    aliquota: zod_1.z.number().finite().nonnegative(),
    retencao: zod_1.z.boolean(),
    regra_id: zod_1.z.string().uuid(),
    regra_versao: zod_1.z.number().int().nonnegative(),
    catalog_version: zod_1.z.string().min(1).max(64),
    fiscal_profile_id: zod_1.z.string().uuid()
});
exports.focusPayloadPreviewBodySchema = zod_1.z.object({
    automacao_tenant_id: zod_1.z.string().min(1),
    cnpj_emitente: zod_1.z.string().min(1),
    competencia: zod_1.z.string().min(1),
    municipio_codigo_ibge: zod_1.z.string().min(1),
    codigo_servico: zod_1.z.string().min(1).max(64),
    valor_servico: zod_1.z.number().finite().positive().max(1e12),
    rt_resolve: rtResolveOk
});
function isValidCalendarDateYmd(ymd) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
        return false;
    }
    const d = new Date(`${ymd}T12:00:00.000Z`);
    if (Number.isNaN(d.getTime())) {
        return false;
    }
    const [y, m, da] = ymd.split("-").map(Number);
    return d.getUTCFullYear() === y && d.getUTCMonth() + 1 === m && d.getUTCDate() === da;
}
const extendedSchema = exports.focusPayloadPreviewBodySchema.superRefine((val, ctx) => {
    const cnpj = val.cnpj_emitente.replace(/\D/g, "");
    if (cnpj.length !== 14 || !/^[0-9]{14}$/.test(cnpj)) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ["cnpj_emitente"], message: "RT_INVALID_CNPJ" });
    }
    const comp = val.competencia.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(comp)) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ["competencia"], message: "RT_INVALID_COMPETENCIA_FORMAT" });
    }
    else if (!isValidCalendarDateYmd(comp)) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ["competencia"], message: "RT_INVALID_COMPETENCIA_DATE" });
    }
    const ibge = val.municipio_codigo_ibge.trim();
    if (!/^[0-9]{6,7}$/.test(ibge)) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ["municipio_codigo_ibge"], message: "RT_INVALID_IBGE" });
    }
    const tid = val.automacao_tenant_id.trim();
    if (!zod_1.z.string().uuid().safeParse(tid).success) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ["automacao_tenant_id"], message: "RT_INVALID_TENANT_UUID" });
    }
});
function safeParseFocusPayloadPreviewBody(raw) {
    const parsed = extendedSchema.safeParse(raw);
    if (parsed.success) {
        return { ok: true, data: parsed.data };
    }
    return { ok: false, issues: (0, validate_rt_resolve_request_1.rtFiscalValidationIssuesFromZod)(parsed.error.issues) };
}
