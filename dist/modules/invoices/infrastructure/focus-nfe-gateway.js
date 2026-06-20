"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockFocusGateway = exports.FocusNfeGateway = void 0;
exports.isMockFocusGateway = isMockFocusGateway;
exports.resolveFiscalProviderGateway = resolveFiscalProviderGateway;
const crypto_1 = require("crypto");
function withTimeout(ms) {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), ms).unref?.();
    return ctrl.signal;
}
class FocusNfeGateway {
    apiBaseUrl;
    token;
    timeoutMs;
    constructor(apiBaseUrl, token, timeoutMs = 10000) {
        this.apiBaseUrl = apiBaseUrl;
        this.token = token;
        this.timeoutMs = timeoutMs;
    }
    async issueInvoice(input) {
        const ref = input.ref || (0, crypto_1.randomUUID)();
        const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse?ref=${encodeURIComponent(ref)}`;
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                authorization: `Bearer ${this.token}`,
                "x-environment": input.environment
            },
            body: JSON.stringify(input.payload ?? {}),
            signal: withTimeout(this.timeoutMs)
        });
        const body = await response.json().catch(() => ({}));
        return {
            providerRef: ref,
            statusCode: response.status,
            responseBody: body
        };
    }
    async getInvoiceStatus(providerRef) {
        const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}`;
        const response = await fetch(url, {
            headers: { authorization: `Bearer ${this.token}` },
            signal: withTimeout(this.timeoutMs)
        });
        return response.json().catch(() => ({}));
    }
    async cancelInvoice(providerRef) {
        const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/cancel`;
        const response = await fetch(url, {
            method: "POST",
            headers: { authorization: `Bearer ${this.token}` },
            signal: withTimeout(this.timeoutMs)
        });
        return response.json().catch(() => ({}));
    }
    async downloadXml(providerRef) {
        const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/xml`;
        const response = await fetch(url, {
            headers: { authorization: `Bearer ${this.token}` },
            signal: withTimeout(this.timeoutMs)
        });
        return response.text();
    }
    async downloadPdf(providerRef) {
        const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/pdf`;
        const response = await fetch(url, {
            headers: { authorization: `Bearer ${this.token}` },
            signal: withTimeout(this.timeoutMs)
        });
        return response.text();
    }
}
exports.FocusNfeGateway = FocusNfeGateway;
class MockFocusGateway {
    async issueInvoice(input) {
        return {
            providerRef: input.ref || (0, crypto_1.randomUUID)(),
            statusCode: 202,
            responseBody: { ok: true, mode: "mock_focus", accepted: true }
        };
    }
    async getInvoiceStatus() {
        return { status: "processing" };
    }
    async cancelInvoice() {
        return { ok: true };
    }
    async downloadXml() {
        return "<xml></xml>";
    }
    async downloadPdf() {
        return "mock-pdf";
    }
}
exports.MockFocusGateway = MockFocusGateway;
function isMockFocusGateway(g) {
    return g instanceof MockFocusGateway;
}
function resolveMode() {
    return (process.env.FOCUS_GATEWAY_MODE ?? "").trim().toLowerCase();
}
/**
 * Resolve o gateway Focus. Em `NODE_ENV=production` não há fallback silencioso para mock:
 * exige `FOCUS_GATEWAY_MODE` explícito (`live` ou `mock`) e credenciais completas em modo live.
 */
function resolveFiscalProviderGateway() {
    const isProd = process.env.NODE_ENV === "production";
    const mode = resolveMode();
    if (isProd) {
        if (mode !== "live" && mode !== "mock") {
            throw new Error("focus_gateway_mode_required_production");
        }
        if (mode === "mock") {
            return new MockFocusGateway();
        }
        const apiBaseUrl = process.env.FOCUS_API_BASE_URL?.trim();
        const token = process.env.FOCUS_API_TOKEN?.trim();
        if (!apiBaseUrl || !token) {
            throw new Error("focus_live_credentials_missing_production");
        }
        return new FocusNfeGateway(apiBaseUrl, token, Number(process.env.FOCUS_TIMEOUT_MS ?? 10000));
    }
    const live = mode === "live";
    if (!live) {
        return new MockFocusGateway();
    }
    const apiBaseUrl = process.env.FOCUS_API_BASE_URL?.trim();
    const token = process.env.FOCUS_API_TOKEN?.trim();
    if (!apiBaseUrl || !token) {
        return new MockFocusGateway();
    }
    return new FocusNfeGateway(apiBaseUrl, token, Number(process.env.FOCUS_TIMEOUT_MS ?? 10000));
}
