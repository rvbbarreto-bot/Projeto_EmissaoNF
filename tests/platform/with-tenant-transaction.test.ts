import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPool } from "../../src/platform/persistence/pool";
import { withTenantTransaction } from "../../src/platform/persistence/with-tenant-transaction";

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: vi.fn()
}));

describe("withTenantTransaction", () => {
  const query = vi.fn();
  const release = vi.fn();

  beforeEach(() => {
    query.mockReset();
    release.mockReset();
    query.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK" || String(sql).includes("set_config")) {
        return {};
      }
      return { rows: [] };
    });
    vi.mocked(getPool).mockReturnValue({
      connect: vi.fn(async () => ({
        query,
        release
      }))
    } as never);
  });

  it("executa BEGIN, set_config, COMMIT e retorna resultado do callback", async () => {
    const out = await withTenantTransaction("00000000-0000-4000-8000-000000000001", async () => "ok");
    expect(out).toBe("ok");
    const calls = query.mock.calls.map((c) => String(c[0]));
    expect(calls.some((c) => c.includes("BEGIN"))).toBe(true);
    expect(calls.some((c) => c.includes("set_config"))).toBe(true);
    expect(calls.some((c) => c.includes("COMMIT"))).toBe(true);
    expect(release).toHaveBeenCalled();
  });

  it("ROLLBACK e release quando callback falha", async () => {
    query.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "ROLLBACK" || String(sql).includes("set_config")) {
        return {};
      }
      if (sql === "COMMIT") {
        throw new Error("should not commit");
      }
      return {};
    });
    await expect(
      withTenantTransaction("00000000-0000-4000-8000-000000000001", async () => {
        throw new Error("use-case");
      })
    ).rejects.toThrow("use-case");
    const calls = query.mock.calls.map((c) => String(c[0]));
    expect(calls.some((c) => c.includes("ROLLBACK"))).toBe(true);
    expect(release).toHaveBeenCalled();
  });
});
