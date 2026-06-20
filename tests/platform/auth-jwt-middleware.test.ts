import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { authJwtMiddleware } from "../../src/platform/http/middleware/auth-jwt-middleware";
import * as jwt from "../../src/modules/identity-access/application/jwt-service";

describe("authJwtMiddleware", () => {
  it("401 sem Bearer", () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    authJwtMiddleware({ header: () => undefined } as Request, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("400 quando tenantContext ausente", () => {
    vi.spyOn(jwt, "verifyAccessToken").mockReturnValue({
      sub: "u",
      tid: "t",
      roles: ["owner"]
    });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = { header: () => "Bearer tok", tenantContext: undefined } as unknown as Request;
    authJwtMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(400);
    vi.restoreAllMocks();
  });

  it("403 quando tid do token difere do tenant da requisicao", () => {
    vi.spyOn(jwt, "verifyAccessToken").mockReturnValue({
      sub: "u",
      tid: "tenant-a",
      roles: ["owner"]
    });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = {
      header: () => "Bearer tok",
      tenantContext: { tenantId: "tenant-b" }
    } as unknown as Request;
    authJwtMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(403);
    vi.restoreAllMocks();
  });

  it("preenche authContext e next quando ok", () => {
    vi.spyOn(jwt, "verifyAccessToken").mockReturnValue({
      sub: "user-99",
      tid: "tenant-z",
      roles: ["finance"]
    });
    const res = { status: vi.fn(), json: vi.fn() };
    const next = vi.fn();
    const req = {
      header: () => "Bearer good",
      tenantContext: { tenantId: "tenant-z" }
    } as unknown as Request;
    authJwtMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(req.authContext).toEqual({
      userId: "user-99",
      tenantId: "tenant-z",
      roles: ["finance"]
    });
    expect(next).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("401 quando verify lanca", () => {
    vi.spyOn(jwt, "verifyAccessToken").mockImplementation(() => {
      throw new Error("expired");
    });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    const req = {
      header: () => "Bearer bad",
      tenantContext: { tenantId: "tenant-z" }
    } as unknown as Request;
    authJwtMiddleware(req, res as unknown as Response, next as NextFunction);
    expect(res.status).toHaveBeenCalledWith(401);
    vi.restoreAllMocks();
  });
});
