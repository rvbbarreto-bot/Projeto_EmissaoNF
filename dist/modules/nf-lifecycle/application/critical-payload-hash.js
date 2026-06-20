"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractCriticalFields = extractCriticalFields;
exports.hashCriticalPayload = hashCriticalPayload;
exports.hashClientConfirmation = hashClientConfirmation;
const crypto_1 = require("crypto");
const CRITICAL_KEYS = [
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
function extractCriticalFields(payload) {
    const o = {};
    for (const k of CRITICAL_KEYS) {
        o[k] = payload[k];
    }
    return o;
}
/** Hash estável (campos fiscais críticos) para comparar com confirmação e invalidar após troca. */
function hashCriticalPayload(payload) {
    const critical = extractCriticalFields(payload);
    const stable = JSON.stringify(Object.keys(critical)
        .sort()
        .reduce((acc, k) => {
        acc[k] = critical[k];
        return acc;
    }, {}));
    return (0, crypto_1.createHash)("sha256").update(stable, "utf8").digest("hex");
}
function hashClientConfirmation(payloadSnapshot, confirmationText) {
    const a = hashCriticalPayload(payloadSnapshot);
    return (0, crypto_1.createHash)("sha256").update(`${a}|${confirmationText}`, "utf8").digest("hex");
}
