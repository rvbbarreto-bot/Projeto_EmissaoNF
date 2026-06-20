/**
 * Verificação rápida do gate C1-01 (staging / local com API a correr).
 *
 * Variáveis:
 * - SAAS_CORE_BASE_URL ou PRE_EMIT_BASE_URL — URL base da API (sem barra final)
 * - INTERNAL_AUTOMACAO_KEY ou FISCAL_INTERNAL_KEY
 * - VERIFY_AUTOMACAO_TENANT_ID — id em automacao.tenants
 * - VERIFY_CNPJ_EMissor (opcional, default exemplo 14 dígitos)
 *
 * Uso: npm run verify:pre-emit
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";

async function main(): Promise<void> {
  const rawBase =
    process.env.SAAS_CORE_BASE_URL?.trim() ||
    process.env.PRE_EMIT_BASE_URL?.trim() ||
    "http://127.0.0.1:3333";
  const base = rawBase.replace(/\/$/, "");
  const key =
    process.env.INTERNAL_AUTOMACAO_KEY?.trim() || process.env.FISCAL_INTERNAL_KEY?.trim() || "";
  const tenantId = process.env.VERIFY_AUTOMACAO_TENANT_ID?.trim() || "";
  const cnpj = process.env.VERIFY_CNPJ_EMissor?.trim() || "11222333000181";

  if (!key) {
    console.error("Defina INTERNAL_AUTOMACAO_KEY ou FISCAL_INTERNAL_KEY.");
    process.exit(1);
  }
  if (!tenantId) {
    console.error("Defina VERIFY_AUTOMACAO_TENANT_ID (uuid/texto de automacao.tenants).");
    process.exit(1);
  }

  const url = `${base}/internal/emission-governance/pre-emit-check`;
  const correlationId = randomUUID();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-internal-key": key,
      "x-correlation-id": correlationId
    },
    body: JSON.stringify({
      automacao_tenant_id: tenantId,
      cnpj_emissor: cnpj
    })
  });

  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    body = text;
  }

  console.log(JSON.stringify({ status: res.status, correlation_id: correlationId, body }, null, 2));

  if (!res.ok) {
    console.error("Falha HTTP — ajuste URL, chave ou disponibilidade da API.");
    process.exit(1);
  }

  const parsed = body as { ok?: boolean };
  if (parsed.ok !== true) {
    console.error("Resposta sem ok:true — gate bloqueado ou payload inválido (ver body).");
    process.exit(1);
  }

  console.log("OK — verify-pre-emit: HTTP 200 e ok:true (use como evidência C1-01).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
