import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPool } from "../../src/platform/persistence/pool";
import { resolveTenantUuid } from "../../src/platform/tenancy/resolve-tenant-uuid";

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: vi.fn()
}));

describe("resolveTenantUuid", () => {
  const demoId = "00000000-0000-4000-8000-000000000001";
  const mockQuery = vi.fn();

  beforeEach(() => {
    delete process.env.SKIP_DB;
    vi.mocked(getPool).mockReturnValue({ query: mockQuery } as never);
    mockQuery.mockReset();
  });

  afterEach(() => {
    delete process.env.SKIP_DB;
  });

  it("SKIP_DB: slug demo resolve para UUID fixo", async () => {
    process.env.SKIP_DB = "true";
    await expect(resolveTenantUuid("demo")).resolves.toBe(demoId);
    await expect(resolveTenantUuid("DEMO")).resolves.toBe(demoId);
    expect(getPool).not.toHaveBeenCalled();
  });

  it("SKIP_DB: UUID demo canonico", async () => {
    process.env.SKIP_DB = "true";
    await expect(resolveTenantUuid(demoId)).resolves.toBe(demoId);
  });

  it("SKIP_DB: slug desconhecido retorna null", async () => {
    process.env.SKIP_DB = "true";
    await expect(resolveTenantUuid("unknown-slug")).resolves.toBeNull();
  });

  it("com pool: UUID existente retorna id texto", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: demoId }] });
    await expect(resolveTenantUuid(demoId)).resolves.toBe(demoId);
    expect(mockQuery).toHaveBeenCalled();
  });

  it("com pool: slug resolve via lower(slug)", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: demoId }] });
    await expect(resolveTenantUuid("AcMe")).resolves.toBe(demoId);
  });

  it("com pool: sem linha retorna null", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    await expect(resolveTenantUuid("ghost")).resolves.toBeNull();
  });

  it("getPool que lanca retorna null", async () => {
    delete process.env.SKIP_DB;
    vi.mocked(getPool).mockImplementation(() => {
      throw new Error("pool down");
    });
    await expect(resolveTenantUuid("demo")).resolves.toBeNull();
    vi.mocked(getPool).mockReturnValue({ query: mockQuery } as never);
  });
});
