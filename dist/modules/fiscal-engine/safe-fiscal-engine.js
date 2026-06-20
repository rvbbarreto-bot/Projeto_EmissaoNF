"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafeFiscalEngine = void 0;
const fiscal_policy_factory_1 = require("./fiscal-policy-factory");
const tax_engine_1 = require("./tax-engine");
const fiscal_logger_1 = require("./fiscal-logger");
/**
 * Orquestração de alto nível: resolve modo (Factory) + executa Strategy com fallback seguro.
 * Não interrompe a operação do cliente: falhas do modo RTC caem para legado com log.
 */
class SafeFiscalEngine {
    engine;
    logger;
    constructor(engine = new tax_engine_1.TaxEngine(), logger = fiscal_logger_1.consoleFiscalLogger) {
        this.engine = engine;
        this.logger = logger;
    }
    /**
     * @param input - sem campo `mode`; o modo é sempre resolvido internamente.
     */
    calculateSafe(input, policy) {
        if (input.tenantId !== policy.tenantId) {
            this.logger.error("FISCAL_TENANT_MISMATCH", {
                inputTenantId: input.tenantId,
                policyTenantId: policy.tenantId
            });
            throw new Error("TENANT_MISMATCH");
        }
        const intendedMode = (0, fiscal_policy_factory_1.resolveIntendedModeIgnoringForceFlag)(input.competenceDate, policy);
        let mode = (0, fiscal_policy_factory_1.resolveFiscalEngineMode)(input.competenceDate, policy);
        if (mode === "rtc_declarativo_2026" && !policy.rtcRates) {
            this.logger.warn("FISCAL_FALLBACK_RTC_RATES_MISSING", {
                tenantId: policy.tenantId,
                competenceDate: input.competenceDate,
                intendedMode
            });
            mode = "legacy_nfse_nacional";
            return this.runLegacy(input, policy, intendedMode, "RTC_RATES_MISSING");
        }
        const fullInput = { ...input, mode };
        const config = {
            tenantId: policy.tenantId,
            defaultMode: mode,
            rtcRates: policy.rtcRates
        };
        if (mode === "legacy_nfse_nacional") {
            const trail = this.engine.calculate(fullInput, config);
            return {
                trail,
                resolvedMode: "legacy_nfse_nacional",
                intendedMode,
                fallbackApplied: policy.forceLegacyOnly && intendedMode === "rtc_declarativo_2026",
                fallbackReason: policy.forceLegacyOnly ? "FORCE_LEGACY_ONLY" : undefined
            };
        }
        try {
            const trail = this.engine.calculate(fullInput, config);
            return {
                trail,
                resolvedMode: "rtc_declarativo_2026",
                intendedMode,
                fallbackApplied: false
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            this.logger.error("FISCAL_RTC_ENGINE_FAILED", {
                tenantId: policy.tenantId,
                competenceDate: input.competenceDate,
                error: message
            });
            return this.runLegacy(input, policy, intendedMode, "RTC_ENGINE_EXCEPTION", message);
        }
    }
    runLegacy(input, policy, intendedMode, reason, errorDetail) {
        const legacyInput = {
            ...input,
            mode: "legacy_nfse_nacional"
        };
        const trail = this.engine.calculate(legacyInput, {
            tenantId: policy.tenantId,
            defaultMode: "legacy_nfse_nacional"
        });
        return {
            trail,
            resolvedMode: "legacy_nfse_nacional",
            intendedMode,
            fallbackApplied: true,
            fallbackReason: reason,
            errorDetail
        };
    }
}
exports.SafeFiscalEngine = SafeFiscalEngine;
