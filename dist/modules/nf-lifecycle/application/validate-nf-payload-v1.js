"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateNfPayloadV1 = validateNfPayloadV1;
const zod_1 = require("zod");
const str = (label) => zod_1.z.string().trim().min(1, `${label} obrigatório`);
const ibge = zod_1.z
    .string()
    .trim()
    .transform((s) => s.replace(/\D/g, ""))
    .refine((s) => s.length >= 6 && s.length <= 7, "Código IBGE 6-7 dígitos");
const payloadSchema = zod_1.z.object({
    cnpj_prestador: zod_1.z
        .string()
        .trim()
        .transform((s) => s.replace(/\D/g, ""))
        .refine((s) => s.length === 14, "CNPJ do prestador inválido"),
    razao_social_prestador: str("Razão social do prestador"),
    municipio_prestador_ibge: ibge,
    documento_tomador: str("CPF/CNPJ tomador"),
    nome_tomador: str("Nome tomador"),
    municipio_tomador_ibge: ibge,
    descricao_servico: str("Descrição do serviço"),
    codigo_servico: str("Código de serviço"),
    valor_servico: zod_1.z
        .number()
        .positive("valor_servico deve ser > 0")
        .finite(),
    competencia: zod_1.z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/u, "competencia YYYY-MM-DD"),
    natureza_operacao: str("Natureza da operação"),
    regime_tributario: str("Regime tributário"),
    email_envio: zod_1.z.string().trim().email("E-mail de envio inválido")
});
function validateNfPayloadV1(raw) {
    const r = payloadSchema.safeParse(raw);
    if (r.success) {
        return { ok: true, payload: r.data };
    }
    return {
        ok: false,
        errors: r.error.issues.map((e) => ({
            code: e.code,
            message: e.message
        }))
    };
}
