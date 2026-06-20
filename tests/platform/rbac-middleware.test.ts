import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { requireRoles } from "../../src/platform/http/middleware/rbac-middleware";

describe("requireRoles", () => {
  it("401 sem authContext", () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    requireRoles("owner")({} as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("403 quando papel nao permitido", () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = { authContext: { userId: "1", tenantId: "t", roles: ["viewer"] } } as Request;
    requireRoles("owner", "admin")(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("next quando possui um dos papeis", () => {
    const res = { status: vi.fn(), json: vi.fn() };
    const next = vi.fn();
    const req = { authContext: { userId: "1", tenantId: "t", roles: ["viewer", "finance"] } } as Request;
    requireRoles("finance")(req, res as unknown as Response, next as NextFunction);
    expect(next).toHaveBeenCalled();
  });
});
