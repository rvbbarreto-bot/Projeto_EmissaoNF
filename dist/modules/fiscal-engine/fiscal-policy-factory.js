"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveFiscalEngineMode = resolveFiscalEngineMode;
exports.resolveIntendedModeIgnoringForceFlag = resolveIntendedModeIgnoringForceFlag;
/**
 * Factory: decide qual Strategy (via modo) aplicar com base na competência e no perfil do tenant.
 * Comparação de datas em ISO YYYY-MM-DD é lexicograficamente segura.
 */
function resolveFiscalEngineMode(competenceDate, policy) {
    if (policy.forceLegacyOnly) {
        return "legacy_nfse_nacional";
    }
    const from = policy.rtcDeclarativeEffectiveFrom?.trim();
    if (!from) {
        return "legacy_nfse_nacional";
    }
    if (competenceDate < from) {
        return "legacy_nfse_nacional";
    }
    return "rtc_declarativo_2026";
}
/** Modo que seria usado se não houvesse forceLegacyOnly (útil para logs / auditoria) */
function resolveIntendedModeIgnoringForceFlag(competenceDate, policy) {
    const from = policy.rtcDeclarativeEffectiveFrom?.trim();
    if (!from || competenceDate < from) {
        return "legacy_nfse_nacional";
    }
    return "rtc_declarativo_2026";
}
