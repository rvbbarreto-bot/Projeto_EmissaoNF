import type { Pool } from "pg";
import { getPool } from "../persistence/pool";

export type ResolvedAutomacaoTenant = {
  id: string;
  slug: string;
  ativo: boolean;
};

/**
 * Resolve identificador do escritório no schema `automacao` (id em texto ou slug).
 * Usado pelo portal e rotas que não passam pelo catálogo `public.tenants`.
 */
export async function resolveAutomacaoTenantId(raw: string): Promise<string | null> {
  const tenant = await resolveAutomacaoTenant(raw);
  if (!tenant || tenant.ativo === false) {
    return null;
  }
  return tenant.id;
}

export async function resolveAutomacaoTenant(raw: string): Promise<ResolvedAutomacaoTenant | null> {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256) {
    return null;
  }

  let pool: Pool;
  try {
    pool = getPool();
  } catch {
    return null;
  }

  const r = await pool.query<{ id: string; slug: string; ativo: boolean }>(
    `SELECT id::text AS id, slug, ativo
     FROM automacao.tenants
     WHERE id::text = $1
        OR lower(trim(slug)) = lower(trim($1))
     LIMIT 1`,
    [trimmed]
  );
  return r.rows[0] ?? null;
}
