import { z } from "zod";
import type { NfPayloadV1 } from "../domain/nf-issue-types";

const str = (label: string) => z.string().trim().min(1, `${label} obrigatório`);

const ibge = z
  .string()
  .trim()
  .transform((s) => s.replace(/\D/g, ""))
  .refine((s) => s.length >= 6 && s.length <= 7, "Código IBGE 6-7 dígitos");

const payloadSchema = z.object({
  cnpj_prestador: z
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
  valor_servico: z
    .number()
    .positive("valor_servico deve ser > 0")
    .finite(),
  competencia: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/u, "competencia YYYY-MM-DD"),
  natureza_operacao: str("Natureza da operação"),
  regime_tributario: str("Regime tributário"),
  email_envio: z.string().trim().email("E-mail de envio inválido")
});

export type StructuralValidation = { ok: true; payload: NfPayloadV1 } | { ok: false; errors: { code: string; message: string }[] };

export function validateNfPayloadV1(raw: unknown): StructuralValidation {
  const r = payloadSchema.safeParse(raw);
  if (r.success) {
    return { ok: true, payload: r.data as NfPayloadV1 };
  }
  return {
    ok: false,
    errors: r.error.issues.map((e) => ({
      code: e.code,
      message: e.message
    }))
  };
}
