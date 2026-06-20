import type { Pool, PoolClient } from "pg";
import { getPool } from "../../../platform/persistence/pool";
import type {
  AutomacaoTenantGovernanceRow,
  ChecklistCompletionRow,
  ChecklistItem,
  ChecklistTemplateRow
} from "../domain/emission-governance-types";

function mapTenantRow(r: Record<string, unknown>): AutomacaoTenantGovernanceRow {
  return {
    id: String(r.id),
    strict_emission_enabled: Boolean(r.strict_emission_enabled),
    terms_of_service_version: r.terms_of_service_version != null ? String(r.terms_of_service_version) : null,
    terms_of_service_accepted_at: r.terms_of_service_accepted_at
      ? new Date(String(r.terms_of_service_accepted_at))
      : null,
    fiscal_allow_municipio_tomador_fallback:
      r.fiscal_allow_municipio_tomador_fallback == null
        ? null
        : Boolean(r.fiscal_allow_municipio_tomador_fallback)
  };
}

export class AutomacaoGovernanceRepository {
  constructor(private readonly pool: Pool = getPool()) {}

  async fetchTenantGovernance(automacaoTenantId: string): Promise<AutomacaoTenantGovernanceRow | null> {
    const { rows } = await this.pool.query(
      `SELECT id,
              strict_emission_enabled,
              terms_of_service_version,
              terms_of_service_accepted_at,
              fiscal_allow_municipio_tomador_fallback
         FROM automacao.tenants
        WHERE id = $1
        LIMIT 1`,
      [automacaoTenantId]
    );
    if (rows.length === 0) {
      return null;
    }
    return mapTenantRow(rows[0] as Record<string, unknown>);
  }

  async fetchLatestChecklistTemplate(): Promise<ChecklistTemplateRow | null> {
    const { rows } = await this.pool.query(
      `SELECT checklist_version, items
         FROM automacao.fiscal_checklist_template
        ORDER BY effective_from DESC, checklist_version DESC
        LIMIT 1`
    );
    if (rows.length === 0) {
      return null;
    }
    const raw = rows[0] as { checklist_version: string; items: unknown };
    const items = Array.isArray(raw.items) ? (raw.items as ChecklistItem[]) : [];
    return { checklist_version: raw.checklist_version, items };
  }

  async fetchChecklistTemplateVersion(version: string): Promise<ChecklistTemplateRow | null> {
    const { rows } = await this.pool.query(
      `SELECT checklist_version, items
         FROM automacao.fiscal_checklist_template
        WHERE checklist_version = $1`,
      [version]
    );
    if (rows.length === 0) {
      return null;
    }
    const raw = rows[0] as { checklist_version: string; items: unknown };
    const items = Array.isArray(raw.items) ? (raw.items as ChecklistItem[]) : [];
    return { checklist_version: raw.checklist_version, items };
  }

  async fetchChecklistCompletion(
    automacaoTenantId: string,
    cnpjEmissor: string,
    checklistVersion: string
  ): Promise<ChecklistCompletionRow | null> {
    const { rows } = await this.pool.query(
      `SELECT answers
         FROM automacao.tenant_fiscal_checklist_completion
        WHERE automacao_tenant_id = $1
          AND cnpj_emissor = $2
          AND checklist_version = $3`,
      [automacaoTenantId, cnpjEmissor, checklistVersion]
    );
    if (rows.length === 0) {
      return null;
    }
    const answers = (rows[0] as { answers: unknown }).answers;
    return {
      answers:
        answers && typeof answers === "object" && !Array.isArray(answers)
          ? (answers as Record<string, { ok?: boolean; note?: string }>)
          : {}
    };
  }

  async upsertChecklistCompletion(
    client: PoolClient,
    params: {
      automacao_tenant_id: string;
      cnpj_emissor: string;
      checklist_version: string;
      answers: Record<string, { ok?: boolean; note?: string }>;
      completed_by_label: string;
      completed_by_role: string | null;
      signature_note: string | null;
    }
  ): Promise<void> {
    await client.query(
      `INSERT INTO automacao.tenant_fiscal_checklist_completion
        (automacao_tenant_id, cnpj_emissor, checklist_version, answers, completed_by_label, completed_by_role, signature_note)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
       ON CONFLICT (automacao_tenant_id, cnpj_emissor, checklist_version)
       DO UPDATE SET
         answers = EXCLUDED.answers,
         completed_at = now(),
         completed_by_label = EXCLUDED.completed_by_label,
         completed_by_role = EXCLUDED.completed_by_role,
         signature_note = EXCLUDED.signature_note`,
      [
        params.automacao_tenant_id,
        params.cnpj_emissor,
        params.checklist_version,
        JSON.stringify(params.answers),
        params.completed_by_label,
        params.completed_by_role,
        params.signature_note
      ]
    );
  }

  getPool(): Pool {
    return this.pool;
  }
}
