"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveCommercialPilotAssisted = resolveCommercialPilotAssisted;
exports.buildProvisionMockPayload = buildProvisionMockPayload;
const default_strict_for_new_pilot_1 = require("./default-strict-for-new-pilot");
function resolveCommercialPilotAssisted(body) {
    if (!body || typeof body !== "object") {
        return false;
    }
    return body.commercial_pilot_assisted === true;
}
function buildProvisionMockPayload(opts) {
    const now = new Date().toISOString();
    const strictDefault = (0, default_strict_for_new_pilot_1.defaultStrictEmissionForNewAutomacaoTenant)({
        commercialPilotAssisted: opts.commercialPilotAssisted
    });
    return {
        message: "Provisionamento mock criado. Substituir por use case real + persistencia; strict_emission_enabled_default reflete RD-01.",
        tenant_id: opts.tenantId,
        created_at: now,
        strict_emission_enabled_default: strictDefault,
        resources: {
            plan: "starter",
            limits: {
                monthly_charges: 1000,
                users: 5
            }
        }
    };
}
