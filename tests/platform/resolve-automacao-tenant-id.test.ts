import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPool } from "../../src/platform/persistence/pool";
import { resolveAutomacaoTenantId } from "../../src/platform/tenancy/resolve-automacao-tenant-id";

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: vi.fn()
}));

describe("resolveAutomacaoTenantId", () => {
  const mockQuery = vi.fn();

  beforeEach(() => {
    vi.mocked(getPool).mockReturnValue({ query: mockQuery } as never);
    mockQuery.mockReset();
  });

  it("retorna id quando encontrado por uuid texto", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    mockQuery.mockResolvedValueOnce({ rows: [{ id }] });
    await expect(resolveAutomacaoTenantId(id)).resolves.toBe(id);
  });

  it("retorna null quando vazio apos trim", async () => {
    await expect(resolveAutomacaoTenantId("   ")).resolves.toBeNull();
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("retorna null quando nenhuma linha", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    await expect(resolveAutomacaoTenantId("loja-x")).resolves.toBeNull();
  });
});
