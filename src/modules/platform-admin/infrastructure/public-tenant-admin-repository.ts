import type { Pool } from "pg";
import { getPool } from "../../../platform/persistence/pool";

export type PublicTenantRow = {
  id: string;
  slug: string;
  name: string;
  status: string;
  created_at: Date;
};

export class PublicTenantAdminRepository {
  constructor(private readonly pool: Pool = getPool()) {}

  async listTenants(limit: number): Promise<PublicTenantRow[]> {
    const { rows } = await this.pool.query(
      `SELECT id, slug, name, status, created_at
         FROM tenants
        ORDER BY created_at DESC
        LIMIT $1`,
      [limit]
    );
    return rows as PublicTenantRow[];
  }

  async suspendTenant(tenantId: string, _reason: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      `UPDATE tenants SET status = 'suspended' WHERE id = $1::uuid AND status <> 'suspended'`,
      [tenantId]
    );
    return (rowCount ?? 0) > 0;
  }

  async ping(): Promise<boolean> {
    await this.pool.query("SELECT 1 AS ok");
    return true;
  }
}
