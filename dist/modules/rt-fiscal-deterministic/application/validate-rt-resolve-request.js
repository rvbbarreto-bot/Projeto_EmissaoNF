"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rtFiscalResolveBodySchema = void 0;
exports.rtFiscalValidationIssuesFromZod = rtFiscalValidationIssuesFromZod;
exports.safeParseRtFiscalResolveBody = safeParseRtFiscalResolveBody;
const zod_1 = require("zod");
/** UUID v4 (aceita qualquer variante RFC — Postgres aceita). */
const TENANT_UUID = zod_1.z.string().trim().pipe(zod_1.z.string().uuid());
const objectShape = {
    automacao_tenant_id: zod_1.z.string().min(1),
    cnpj: zod_1.z.string().min(1),
    competencia: zod_1.z.string().min(1),
    municipio_codigo_ibge: zod_1.z.string().min(1),
    codigo_servico: zod_1.z.string().min(1).max(64)
};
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
/**
 * Corpo de `POST /internal/rt-fiscal/resolve` — Fase 2 (Validator estrutural).
 * Códigos em `message` das issues são estáveis para n8n (`RT_*`).
 */
exports.rtFiscalResolveBodySchema = zod_1.z
    .object(objectShape)
    .superRefine((val, ctx) => {
    const tenantParsed = TENANT_UUID.safeParse(val.automacao_tenant_id);
    if (!tenantParsed.success) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["automacao_tenant_id"],
            message: "RT_INVALID_TENANT_UUID"
        });
    }
    const cnpjDigits = val.cnpj.replace(/\D/g, "");
    if (cnpjDigits.length !== 14 || !/^[0-9]{14}$/.test(cnpjDigits)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["cnpj"],
            message: "RT_INVALID_CNPJ"
        });
    }
    const comp = val.competencia.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(comp)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["competencia"],
            message: "RT_INVALID_COMPETENCIA_FORMAT"
        });
    }
    else if (!isValidCalendarDateYmd(comp)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["competencia"],
            message: "RT_INVALID_COMPETENCIA_DATE"
        });
    }
    const ibge = val.municipio_codigo_ibge.trim();
    if (!/^[0-9]{6,7}$/.test(ibge)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["municipio_codigo_ibge"],
            message: "RT_INVALID_IBGE"
        });
    }
    const svc = val.codigo_servico.trim();
    if (svc.length === 0) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["codigo_servico"],
            message: "RT_INVALID_CODIGO_SERVICO"
        });
    }
})
    .transform((val) => ({
    automacao_tenant_id: val.automacao_tenant_id.trim(),
    cnpj: val.cnpj.replace(/\D/g, ""),
    competencia: val.competencia.trim(),
    municipio_codigo_ibge: val.municipio_codigo_ibge.trim(),
    codigo_servico: val.codigo_servico.trim()
}));
/** Converte issues Zod em lista estável para API (sem expor stack interna). */
function rtFiscalValidationIssuesFromZod(issues) {
    return issues.map((i) => {
        const pathStr = i.path.length ? i.path.map(String).join(".") : "(root)";
        if (typeof i.message === "string" && i.message.startsWith("RT_")) {
            return { path: pathStr, code: i.message };
        }
        if (i.code === "invalid_type" && i.received === "undefined") {
            return { path: pathStr, code: "RT_REQUIRED_FIELD" };
        }
        if (i.code === "too_small") {
            return { path: pathStr, code: "RT_REQUIRED_FIELD" };
        }
        if (i.code === "too_big" && pathStr === "codigo_servico") {
            return { path: pathStr, code: "RT_CODIGO_SERVICO_TOO_LONG" };
        }
        return { path: pathStr, code: "RT_SCHEMA_VIOLATION" };
    });
}
function safeParseRtFiscalResolveBody(raw) {
    const parsed = exports.rtFiscalResolveBodySchema.safeParse(raw);
    if (parsed.success) {
        return { ok: true, data: parsed.data };
    }
    return {
        ok: false,
        issues: rtFiscalValidationIssuesFromZod(parsed.error.issues)
    };
}
