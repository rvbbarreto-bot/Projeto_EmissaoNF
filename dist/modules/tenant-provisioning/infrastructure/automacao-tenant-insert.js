"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.insertAutomacaoTenantPilot = insertAutomacaoTenantPilot;
const default_strict_for_new_pilot_1 = require("../application/default-strict-for-new-pilot");
/**
 * Insere linha em `automacao.tenants` com `strict_emission_enabled` conforme decisão RD-01.
 * Requer coluna `strict_emission_enabled` (migração 012 ou script `scripts/governance-integration-init.sql`).
 */
async function insertAutomacaoTenantPilot(db, params) {
    const strict = (0, default_strict_for_new_pilot_1.defaultStrictEmissionForNewAutomacaoTenant)({
        commercialPilotAssisted: params.commercialPilotAssisted
    });
    const ativo = params.ativo ?? true;
    const result = await db.query(`INSERT INTO automacao.tenants (slug, nome, ativo, strict_emission_enabled)
     VALUES ($1, $2, $3, $4)
     RETURNING id::text AS id`, [params.slug, params.nome, ativo, strict]);
    const id = result.rows[0]?.id;
    if (!id) {
        throw new Error("Falha ao inserir automacao.tenants (sem id).");
    }
    return { id };
}
