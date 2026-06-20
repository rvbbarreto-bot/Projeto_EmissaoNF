import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { tenantResolutionMiddleware } from "../../src/platform/http/middleware/tenant-resolution-middleware";
import * as resolveMod from "../../src/platform/tenancy/resolve-tenant-uuid";
import * as tenantRes from "../../src/platform/tenancy/tenant-resolution";

describe("tenantResolutionMiddleware", () => {
  it("400 quando nao ha candidato de tenant", async () => {
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue(null);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    await tenantResolutionMiddleware({} as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("404 quando tenant desconhecido", async () => {
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue("ghost");
    vi.spyOn(resolveMod, "resolveTenantPublicRecord").mockResolvedValue(null);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    await tenantResolutionMiddleware({} as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("define tenantContext e chama next", async () => {
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue("demo-slug");
    vi.spyOn(resolveMod, "resolveTenantPublicRecord").mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000099",
      slug: "demo-slug",
      status: "active"
    });
    const req = {} as Request;
    const next = vi.fn();
    await tenantResolutionMiddleware(req, {} as Response, next as NextFunction);
    expect(req.tenantContext?.tenantId).toBe("00000000-0000-4000-8000-000000000099");
    expect(req.tenantContext?.tenantSlug).toBe("demo-slug");
    expect(req.tenantContext?.tenantStatus).toBe("active");
    expect(next).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("UUID no header nao popula tenantSlug", async () => {
    const uuid = "00000000-0000-4000-8000-000000000001";
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue(uuid);
    vi.spyOn(resolveMod, "resolveTenantPublicRecord").mockResolvedValue({
      id: uuid,
      slug: "demo",
      status: "active"
    });
    const req = {} as Request;
    const next = vi.fn();
    await tenantResolutionMiddleware(req, {} as Response, next as NextFunction);
    expect(req.tenantContext?.tenantSlug).toBeUndefined();
    vi.restoreAllMocks();
  });

  it("propaga erro via next", async () => {
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue("x");
    vi.spyOn(resolveMod, "resolveTenantPublicRecord").mockRejectedValue(new Error("db"));
    const next = vi.fn();
    await tenantResolutionMiddleware({} as Request, {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    vi.restoreAllMocks();
  });

  it("403 quando tenant nao esta ativo", async () => {
    vi.spyOn(tenantRes, "getTenantRawCandidate").mockReturnValue("demo");
    vi.spyOn(resolveMod, "resolveTenantPublicRecord").mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      slug: "demo",
      status: "suspended"
    });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    await tenantResolutionMiddleware({} as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
