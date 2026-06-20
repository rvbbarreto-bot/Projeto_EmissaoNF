import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { portalMembershipMiddleware } from "../../src/platform/http/middleware/portal-membership-middleware";
import { getPool } from "../../src/platform/persistence/pool";

vi.mock("../../src/platform/persistence/pool", () => ({
  getPool: vi.fn()
}));

describe("portalMembershipMiddleware", () => {
  const mockQuery = vi.fn();

  beforeEach(() => {
    vi.mocked(getPool).mockReturnValue({ query: mockQuery } as never);
    mockQuery.mockReset();
  });

  it("500 sem auth ou tenant", async () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    await portalMembershipMiddleware({ authContext: undefined } as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("403 sem membership", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = {
      authContext: { userId: "00000000-0000-4000-8000-0000000000aa", tenantId: "t1", roles: ["owner"] },
      tenantContext: { tenantId: "t1" }
    } as unknown as Request;
    await portalMembershipMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("500 papel desconhecido no banco", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ role: "hacker", cpf_cnpj_cliente: null }] });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = {
      authContext: { userId: "00000000-0000-4000-8000-0000000000aa", tenantId: "t1", roles: ["owner"] },
      tenantContext: { tenantId: "t1" }
    } as unknown as Request;
    await portalMembershipMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("next e anexa portalMembership para operador", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ role: "operador", cpf_cnpj_cliente: null }] });
    const next = vi.fn();
    const req = {
      authContext: { userId: "00000000-0000-4000-8000-0000000000aa", tenantId: "t1", roles: ["owner"] },
      tenantContext: { tenantId: "t1" }
    } as unknown as Request;
    await portalMembershipMiddleware(req, {} as Response, next as NextFunction);
    expect(req.portalMembership?.role).toBe("operador");
    expect(req.portalMembership?.cpfCnpjCliente).toBeNull();
    expect(next).toHaveBeenCalled();
  });
});
