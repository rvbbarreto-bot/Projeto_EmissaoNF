"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RtcDeclarative2026Strategy = void 0;
const zod_1 = require("zod");
const ENGINE_VERSION = "1.0.0";
const ratesSchema = zod_1.z.object({
    cbsRate: zod_1.z.string().regex(/^\d+(\.\d+)?$/),
    ibsRate: zod_1.z.string().regex(/^\d+(\.\d+)?$/)
});
/**
 * Destaque declaratório IBS/CBS para integração com grupo IBSCBS da DPS (conforme NT/leiaute aplicável).
 *
 * REGRAS NORMATIVAS: alíquotas e arredondamento devem ser obtidos de fonte oficial parametrizada
 * (tabela por tenant + vigência). Valores default abaixo são apenas placeholders de desenvolvimento.
 */
class RtcDeclarative2026Strategy {
    id = "rtc_declarativo_2026";
    calculate(input, ratesInjected) {
        const parsed = ratesSchema.safeParse(ratesInjected);
        if (!parsed.success) {
            throw new Error("RTC_RATES_INVALID");
        }
        const rates = parsed.data;
        const base = this.parseDecimal(input.serviceValue);
        const cbs = this.roundMoney(base * Number(rates.cbsRate));
        const ibs = this.roundMoney(base * Number(rates.ibsRate));
        const now = new Date().toISOString();
        return {
            tenantId: input.tenantId,
            engineVersion: ENGINE_VERSION,
            strategyId: this.id,
            inputSnapshot: { ...input },
            computedAtIso: now,
            lines: [
                {
                    code: "CBS_DECL",
                    description: "CBS — destaque declaratório (fase calibragem; não compõe vLiq por regra de negócio a parametrizar).",
                    base: input.serviceValue,
                    rate: rates.cbsRate,
                    amount: this.toDecimalString(cbs),
                    nature: "declarativo"
                },
                {
                    code: "IBS_DECL",
                    description: "IBS — destaque declaratório (fase calibragem).",
                    base: input.serviceValue,
                    rate: rates.ibsRate,
                    amount: this.toDecimalString(ibs),
                    nature: "declarativo"
                }
            ],
            warnings: [
                "Conferir NT 007 / Anexo VI leiaute IBSCBS e regras de arredondamento oficiais antes de produção.",
                "Não somar automaticamente ao total da operação sem validação fiscal."
            ]
        };
    }
    parseDecimal(s) {
        const n = Number(String(s).replace(",", "."));
        if (!Number.isFinite(n) || n < 0) {
            throw new Error("SERVICE_VALUE_INVALID");
        }
        return n;
    }
    /** Arredondamento bancário 2 casas — substituir pela regra da NT quando integrada. */
    roundMoney(n) {
        return Math.round(n * 100) / 100;
    }
    toDecimalString(n) {
        return n.toFixed(2);
    }
}
exports.RtcDeclarative2026Strategy = RtcDeclarative2026Strategy;
