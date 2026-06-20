"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LegacyNfseNationalStrategy = void 0;
const ENGINE_VERSION = "1.0.0";
/**
 * Representa o modelo atual centrado em ISS/totTrib na DPS nacional.
 * Não calcula IBS/CBS — apenas documenta o que o emissor já envia (Focus/n8n).
 */
class LegacyNfseNationalStrategy {
    id = "legacy_nfse_nacional";
    calculate(input, _ratesInjected) {
        const now = new Date().toISOString();
        return {
            tenantId: input.tenantId,
            engineVersion: ENGINE_VERSION,
            strategyId: this.id,
            inputSnapshot: { ...input },
            computedAtIso: now,
            lines: [
                {
                    code: "ISSQN_MUN",
                    description: "ISSQN conforme tribMun/tribISSQN/tpRetISSQN — apuração municipal (legislação local / MAN futuro).",
                    base: input.serviceValue,
                    rate: null,
                    amount: "0",
                    nature: "apuracao_municipal"
                },
                {
                    code: "TOT_TRIB_LEG",
                    description: "Percentuais aproximados totTrib (fed/est/mun) — informativos legados; não substituem IBS/CBS.",
                    base: input.serviceValue,
                    rate: null,
                    amount: "0",
                    nature: "informativo"
                }
            ],
            warnings: [
                "Modo legado: não gera destaque IBSCBS. Para RTC 2026 use modo rtc_declarativo_2026 + leiaute NT vigente."
            ]
        };
    }
}
exports.LegacyNfseNationalStrategy = LegacyNfseNationalStrategy;
