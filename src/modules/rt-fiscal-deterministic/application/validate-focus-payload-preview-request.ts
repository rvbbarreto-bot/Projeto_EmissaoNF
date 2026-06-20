import { z } from "zod";
import { rtFiscalValidationIssuesFromZod, type RtFiscalValidationIssue } from "./validate-rt-resolve-request";

const rtResolveOk = z.object({
  ok: z.literal(true),
  aliquota: z.number().finite().nonnegative(),
  retencao: z.boolean(),
  regra_id: z.string().uuid(),
  regra_versao: z.number().int().nonnegative(),
  catalog_version: z.string().min(1).max(64),
  fiscal_profile_id: z.string().uuid()
});

export const focusPayloadPreviewBodySchema = z.object({
  automacao_tenant_id: z.string().min(1),
  cnpj_emitente: z.string().min(1),
  competencia: z.string().min(1),
  municipio_codigo_ibge: z.string().min(1),
  codigo_servico: z.string().min(1).max(64),
  valor_servico: z.number().finite().positive().max(1e12),
  rt_resolve: rtResolveOk
});

export type FocusPayloadPreviewBody = z.infer<typeof focusPayloadPreviewBodySchema>;

function isValidCalendarDateYmd(ymd: string): boolean {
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

const extendedSchema = focusPayloadPreviewBodySchema.superRefine((val, ctx) => {
  const cnpj = val.cnpj_emitente.replace(/\D/g, "");
  if (cnpj.length !== 14 || !/^[0-9]{14}$/.test(cnpj)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cnpj_emitente"], message: "RT_INVALID_CNPJ" });
  }
  const comp = val.competencia.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(comp)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["competencia"], message: "RT_INVALID_COMPETENCIA_FORMAT" });
  } else if (!isValidCalendarDateYmd(comp)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["competencia"], message: "RT_INVALID_COMPETENCIA_DATE" });
  }
  const ibge = val.municipio_codigo_ibge.trim();
  if (!/^[0-9]{6,7}$/.test(ibge)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["municipio_codigo_ibge"], message: "RT_INVALID_IBGE" });
  }
  const tid = val.automacao_tenant_id.trim();
  if (!z.string().uuid().safeParse(tid).success) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["automacao_tenant_id"], message: "RT_INVALID_TENANT_UUID" });
  }
});

export function safeParseFocusPayloadPreviewBody(
  raw: unknown
): { ok: true; data: FocusPayloadPreviewBody } | { ok: false; issues: RtFiscalValidationIssue[] } {
  const parsed = extendedSchema.safeParse(raw);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  return { ok: false, issues: rtFiscalValidationIssuesFromZod(parsed.error.issues) };
}
