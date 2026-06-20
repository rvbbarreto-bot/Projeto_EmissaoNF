import type { Pool, QueryResult } from "pg";
import { defaultStrictEmissionForNewAutomacaoTenant } from "../application/default-strict-for-new-pilot";

export type InsertAutomacaoTenantPilotParams = {
  slug: string;
  nome: string;
  ativo?: boolean;
  commercialPilotAssisted: boolean;
};

type Queryable = Pick<Pool, "query">;

/**
 * Insere linha em `automacao.tenants` com `strict_emission_enabled` conforme decisão RD-01.
 * Requer coluna `strict_emission_enabled` (migração 012 ou script `scripts/governance-integration-init.sql`).
 */
export async function insertAutomacaoTenantPilot(
  db: Queryable,
  params: InsertAutomacaoTenantPilotParams
): Promise<{ id: string }> {
  const strict = defaultStrictEmissionForNewAutomacaoTenant({
    commercialPilotAssisted: params.commercialPilotAssisted
  });
  const ativo = params.ativo ?? true;
  const result: QueryResult<{ id: string }> = await db.query(
    `INSERT INTO automacao.tenants (slug, nome, ativo, strict_emission_enabled)
     VALUES ($1, $2, $3, $4)
     RETURNING id::text AS id`,
    [params.slug, params.nome, ativo, strict]
  );
  const id = result.rows[0]?.id;
  if (!id) {
    throw new Error("Falha ao inserir automacao.tenants (sem id).");
  }
  return { id };
}
