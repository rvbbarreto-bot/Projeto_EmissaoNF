"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaxEngine = void 0;
const legacy_nfse_national_strategy_1 = require("./strategies/legacy-nfse-national-strategy");
const rtc_declarative_2026_strategy_1 = require("./strategies/rtc-declarative-2026-strategy");
/**
 * Orquestrador: escolhe Strategy sem if/else espalhado no restante do sistema.
 * Configuração sempre vem já escopada ao tenant (nunca global).
 */
class TaxEngine {
    strategies;
    constructor(extra) {
        const base = [
            ["legacy_nfse_nacional", new legacy_nfse_national_strategy_1.LegacyNfseNationalStrategy()],
            ["rtc_declarativo_2026", new rtc_declarative_2026_strategy_1.RtcDeclarative2026Strategy()]
        ];
        const overrides = extra
            ? Object.entries(extra)
            : [];
        this.strategies = new Map([
            ...base,
            ...overrides
        ]);
    }
    calculate(input, config) {
        if (input.tenantId !== config.tenantId) {
            throw new Error("TENANT_MISMATCH");
        }
        const strategy = this.strategies.get(input.mode);
        if (!strategy) {
            throw new Error("STRATEGY_NOT_FOUND");
        }
        if (input.mode === "rtc_declarativo_2026") {
            if (!config.rtcRates) {
                throw new Error("RTC_RATES_REQUIRED");
            }
            return strategy.calculate(input, config.rtcRates);
        }
        return strategy.calculate(input, null);
    }
}
exports.TaxEngine = TaxEngine;
