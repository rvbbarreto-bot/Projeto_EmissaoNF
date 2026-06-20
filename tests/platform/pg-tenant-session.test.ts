import { describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { setTenantSession } from "../../src/platform/persistence/pg-tenant-session";

describe("setTenantSession", () => {
  it("executa set_config com tenant id", async () => {
    const query = vi.fn().mockResolvedValue({});
    const client = { query } as unknown as PoolClient;
    await setTenantSession(client, "00000000-0000-4000-8000-000000000001");
    expect(query).toHaveBeenCalledWith("SELECT set_config('app.tenant_id', $1, true)", [
      "00000000-0000-4000-8000-000000000001"
    ]);
  });
});
