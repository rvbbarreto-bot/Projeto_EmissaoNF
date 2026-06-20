import { createHmac } from "node:crypto";

export type BillingWebhookEnvelope = {
  event: string;
  sent_at: string;
  data: unknown;
};

export type BillingWebhookSendResult =
  | { ok: true; statusCode: number; rawBody: string }
  | { ok: false; reason: "url_not_configured" }
  | { ok: false; reason: "network_error"; message: string }
  | { ok: false; reason: "http_error"; statusCode: number; rawBody: string };

export const BILLING_WEBHOOK_EVENTS = {
  chargeCreated: "charge.created",
  chargeStatusChanged: "charge.status_changed"
} as const;

function billingWebhookUrl(): string | undefined {
  const u = process.env.BILLING_WEBHOOK_URL?.trim();
  return u || undefined;
}

function billingWebhookTimeoutMs(): number {
  const n = Number(process.env.BILLING_WEBHOOK_TIMEOUT_MS);
  if (!Number.isFinite(n) || n < 1000) {
    return 10_000;
  }
  return Math.min(n, 60_000);
}

function signBody(secret: string, rawBody: string): string {
  const hex = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return `sha256=${hex}`;
}

/**
 * Envia um evento JSON para o webhook de faturamento configurado em `BILLING_WEBHOOK_URL`.
 * Se a URL não estiver definida, retorna `url_not_configured` (não lança).
 * Assinatura opcional HMAC-SHA256 do corpo em `x-billing-signature` quando `BILLING_WEBHOOK_SECRET` está definido.
 */
export async function sendBillingWebhookEvent(
  event: string,
  data: unknown,
  options?: { idempotencyKey?: string }
): Promise<BillingWebhookSendResult> {
  const url = billingWebhookUrl();
  if (!url) {
    return { ok: false, reason: "url_not_configured" };
  }

  const envelope: BillingWebhookEnvelope = {
    event,
    sent_at: new Date().toISOString(),
    data
  };
  const rawBody = JSON.stringify(envelope);
  const timeoutMs = billingWebhookTimeoutMs();
  const secret = process.env.BILLING_WEBHOOK_SECRET?.trim();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "automacao-cobranca-saas-core/billing-webhook/1"
  };
  if (options?.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (secret) {
    headers["x-billing-signature"] = signBody(secret, rawBody);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: rawBody,
      signal: controller.signal
    });
    const text = await res.text();
    if (res.ok) {
      return { ok: true, statusCode: res.status, rawBody: text };
    }
    return { ok: false, reason: "http_error", statusCode: res.status, rawBody: text };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, reason: "network_error", message };
  } finally {
    clearTimeout(timer);
  }
}
