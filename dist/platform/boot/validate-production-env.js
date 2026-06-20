"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertProductionEnvOrThrow = assertProductionEnvOrThrow;
exports.assertFocusGatewayBootConfig = assertFocusGatewayBootConfig;
/**
 * Garante variáveis críticas antes de `listen()` em produção (piloto / go-live).
 */
function assertProductionEnvOrThrow() {
    if (process.env.NODE_ENV !== "production") {
        return;
    }
    const missing = [];
    if (!process.env.JWT_SECRET?.trim()) {
        missing.push("JWT_SECRET");
    }
    if (!process.env.DATABASE_URL?.trim()) {
        missing.push("DATABASE_URL");
    }
    if (!process.env.WEBHOOK_INBOX_SECRET?.trim()) {
        missing.push("WEBHOOK_INBOX_SECRET");
    }
    if (missing.length > 0) {
        throw new Error(`Producao: defina ${missing.join(", ")}`);
    }
}
/**
 * Em produção o modo Focus deve ser explícito (`live` ou `mock`). Fallback silencioso para mock é proibido.
 * Com `live`, URL e token do provedor são obrigatórios no boot.
 */
function assertFocusGatewayBootConfig() {
    if (process.env.NODE_ENV !== "production") {
        return;
    }
    const mode = process.env.FOCUS_GATEWAY_MODE?.trim().toLowerCase() ?? "";
    if (mode !== "live" && mode !== "mock") {
        throw new Error("Producao: defina FOCUS_GATEWAY_MODE como 'live' ou 'mock'. Fallback silencioso para mock e proibido.");
    }
    if (mode === "live") {
        const missing = [];
        if (!process.env.FOCUS_API_BASE_URL?.trim()) {
            missing.push("FOCUS_API_BASE_URL");
        }
        if (!process.env.FOCUS_API_TOKEN?.trim()) {
            missing.push("FOCUS_API_TOKEN");
        }
        if (missing.length > 0) {
            throw new Error(`Producao (Focus live): defina ${missing.join(", ")}`);
        }
    }
}
