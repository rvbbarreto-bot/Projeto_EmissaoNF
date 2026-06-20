"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AutomacaoGovernanceRepository = void 0;
const pool_1 = require("../../../platform/persistence/pool");
function mapTenantRow(r) {
    return {
        id: String(r.id),
        strict_emission_enabled: Boolean(r.strict_emission_enabled),
        terms_of_service_version: r.terms_of_service_version != null ? String(r.terms_of_service_version) : null,
        terms_of_service_accepted_at: r.terms_of_service_accepted_at
            ? new Date(String(r.terms_of_service_accepted_at))
            : null,
        fiscal_allow_municipio_tomador_fallback: r.fiscal_allow_municipio_tomador_fallback == null
            ? null
            : Boolean(r.fiscal_allow_municipio_tomador_fallback)
    };
}
class AutomacaoGovernanceRepository {
    pool;
    constructor(pool = (0, pool_1.getPool)()) {
        this.pool = pool;
    }
    async fetchTenantGovernance(automacaoTenantId) {
        const { rows } = await this.pool.query(`SELECT id,
              strict_emission_enabled,
              terms_of_service_version,
              terms_of_service_accepted_at,
              fiscal_allow_municipio_tomador_fallback
         FROM automacao.tenants
        WHERE id = $1
        LIMIT 1`, [automacaoTenantId]);
        if (rows.length === 0) {
            return null;
        }
        return mapTenantRow(rows[0]);
    }
    async fetchLatestChecklistTemplate() {
        const { rows } = await this.pool.query(`SELECT checklist_version, items
         FROM automacao.fiscal_checklist_template
        ORDER BY effective_from DESC, checklist_version DESC
        LIMIT 1`);
        if (rows.length === 0) {
            return null;
        }
        const raw = rows[0];
        const items = Array.isArray(raw.items) ? raw.items : [];
        return { checklist_version: raw.checklist_version, items };
    }
    async fetchChecklistTemplateVersion(version) {
        const { rows } = await this.pool.query(`SELECT checklist_version, items
         FROM automacao.fiscal_checklist_template
        WHERE checklist_version = $1`, [version]);
        if (rows.length === 0) {
            return null;
        }
        const raw = rows[0];
        const items = Array.isArray(raw.items) ? raw.items : [];
        return { checklist_version: raw.checklist_version, items };
    }
    async fetchChecklistCompletion(automacaoTenantId, cnpjEmissor, checklistVersion) {
        const { rows } = await this.pool.query(`SELECT answers
         FROM automacao.tenant_fiscal_checklist_completion
        WHERE automacao_tenant_id = $1
          AND cnpj_emissor = $2
          AND checklist_version = $3`, [automacaoTenantId, cnpjEmissor, checklistVersion]);
        if (rows.length === 0) {
            return null;
        }
        const answers = rows[0].answers;
        return {
            answers: answers && typeof answers === "object" && !Array.isArray(answers)
                ? answers
                : {}
        };
    }
    async upsertChecklistCompletion(client, params) {
        await client.query(`INSERT INTO automacao.tenant_fiscal_checklist_completion
        (automacao_tenant_id, cnpj_emissor, checklist_version, answers, completed_by_label, completed_by_role, signature_note)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
       ON CONFLICT (automacao_tenant_id, cnpj_emissor, checklist_version)
       DO UPDATE SET
         answers = EXCLUDED.answers,
         completed_at = now(),
         completed_by_label = EXCLUDED.completed_by_label,
         completed_by_role = EXCLUDED.completed_by_role,
         signature_note = EXCLUDED.signature_note`, [
            params.automacao_tenant_id,
            params.cnpj_emissor,
            params.checklist_version,
            JSON.stringify(params.answers),
            params.completed_by_label,
            params.completed_by_role,
            params.signature_note
        ]);
    }
    getPool() {
        return this.pool;
    }
}
exports.AutomacaoGovernanceRepository = AutomacaoGovernanceRepository;
