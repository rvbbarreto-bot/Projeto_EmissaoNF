import { createHash } from "crypto";
import type { NfPayloadV1 } from "../domain/nf-issue-types";

const CRITICAL_KEYS: (keyof NfPayloadV1)[] = [
  "cnpj_prestador",
  "documento_tomador",
  "descricao_servico",
  "codigo_servico",
  "municipio_prestador_ibge",
  "municipio_tomador_ibge",
  "valor_servico",
  "competencia",
  "natureza_operacao",
  "regime_tributario",
  "nome_tomador",
  "email_envio"
];

export function extractCriticalFields(payload: NfPayloadV1): Record<string, string | number> {
  const o: Record<string, string | number> = {};
  for (const k of CRITICAL_KEYS) {
    o[k] = payload[k] as string | number;
  }
  return o;
}

/** Hash estável (campos fiscais críticos) para comparar com confirmação e invalidar após troca. */
export function hashCriticalPayload(payload: NfPayloadV1): string {
  const critical = extractCriticalFields(payload);
  const stable = JSON.stringify(
    Object.keys(critical)
      .sort()
      .reduce<Record<string, string | number>>((acc, k) => {
        acc[k] = critical[k as keyof typeof critical]!;
        return acc;
      }, {})
  );
  return createHash("sha256").update(stable, "utf8").digest("hex");
}

export function hashClientConfirmation(
  payloadSnapshot: NfPayloadV1,
  confirmationText: string
): string {
  const a = hashCriticalPayload(payloadSnapshot);
  return createHash("sha256").update(`${a}|${confirmationText}`, "utf8").digest("hex");
}
