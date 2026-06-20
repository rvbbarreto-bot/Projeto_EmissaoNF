import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { portalAutomacaoTenantMiddleware } from "../../src/platform/http/middleware/portal-automacao-tenant-middleware";
import * as resolveAuto from "../../src/platform/tenancy/resolve-automacao-tenant-id";

describe("portalAutomacaoTenantMiddleware", () => {
  it("400 sem x-tenant-id", async () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = { header: () => undefined } as unknown as Request;
    await portalAutomacaoTenantMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("400 quando header muito longo", async () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const long = "x".repeat(257);
    const req = { header: () => long } as unknown as Request;
    await portalAutomacaoTenantMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("404 tenant desconhecido", async () => {
    vi.spyOn(resolveAuto, "resolveAutomacaoTenant").mockResolvedValue(null);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = { header: () => "loja" } as unknown as Request;
    await portalAutomacaoTenantMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(404);
    vi.restoreAllMocks();
  });

  it("define contexto e next para slug", async () => {
    vi.spyOn(resolveAuto, "resolveAutomacaoTenant").mockResolvedValue({
      id: "tid-uuid-11111111-1111-4111-8111-111111111111",
      slug: "minha-loja",
      ativo: true
    });
    const req = { header: () => "minha-loja" } as unknown as Request;
    const next = vi.fn();
    await portalAutomacaoTenantMiddleware(req, {} as Response, next as NextFunction);
    expect(req.tenantContext?.tenantId).toContain("11111111");
    expect(req.tenantContext?.tenantSlug).toBe("minha-loja");
    expect(next).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("UUID no header: tenantSlug indefinido", async () => {
    const uuid = "22222222-2222-4222-8222-222222222222";
    vi.spyOn(resolveAuto, "resolveAutomacaoTenant").mockResolvedValue({
      id: uuid,
      slug: "slug-uuid",
      ativo: true
    });
    const req = { header: () => uuid } as unknown as Request;
    const next = vi.fn();
    await portalAutomacaoTenantMiddleware(req, {} as Response, next as NextFunction);
    expect(req.tenantContext?.tenantSlug).toBeUndefined();
    vi.restoreAllMocks();
  });

  it("propaga erro", async () => {
    vi.spyOn(resolveAuto, "resolveAutomacaoTenant").mockRejectedValue(new Error("db"));
    const next = vi.fn();
    const req = { header: () => "loja" } as unknown as Request;
    await portalAutomacaoTenantMiddleware(req, {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    vi.restoreAllMocks();
  });

  it("403 quando tenant automacao inativo", async () => {
    vi.spyOn(resolveAuto, "resolveAutomacaoTenant").mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      slug: "empresa-bloqueada",
      ativo: false
    });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = { header: () => "empresa-bloqueada" } as unknown as Request;
    await portalAutomacaoTenantMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
