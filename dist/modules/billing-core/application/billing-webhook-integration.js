"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BILLING_WEBHOOK_EVENTS = void 0;
exports.sendBillingWebhookEvent = sendBillingWebhookEvent;
const node_crypto_1 = require("node:crypto");
exports.BILLING_WEBHOOK_EVENTS = {
    chargeCreated: "charge.created",
    chargeStatusChanged: "charge.status_changed"
};
function billingWebhookUrl() {
    const u = process.env.BILLING_WEBHOOK_URL?.trim();
    return u || undefined;
}
function billingWebhookTimeoutMs() {
    const n = Number(process.env.BILLING_WEBHOOK_TIMEOUT_MS);
    if (!Number.isFinite(n) || n < 1000) {
        return 10_000;
    }
    return Math.min(n, 60_000);
}
function signBody(secret, rawBody) {
    const hex = (0, node_crypto_1.createHmac)("sha256", secret).update(rawBody, "utf8").digest("hex");
    return `sha256=${hex}`;
}
/**
 * Envia um evento JSON para o webhook de faturamento configurado em `BILLING_WEBHOOK_URL`.
 * Se a URL não estiver definida, retorna `url_not_configured` (não lança).
 * Assinatura opcional HMAC-SHA256 do corpo em `x-billing-signature` quando `BILLING_WEBHOOK_SECRET` está definido.
 */
async function sendBillingWebhookEvent(event, data, options) {
    const url = billingWebhookUrl();
    if (!url) {
        return { ok: false, reason: "url_not_configured" };
    }
    const envelope = {
        event,
        sent_at: new Date().toISOString(),
        data
    };
    const rawBody = JSON.stringify(envelope);
    const timeoutMs = billingWebhookTimeoutMs();
    const secret = process.env.BILLING_WEBHOOK_SECRET?.trim();
    const headers = {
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
    }
    catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        return { ok: false, reason: "network_error", message };
    }
    finally {
        clearTimeout(timer);
    }
}
