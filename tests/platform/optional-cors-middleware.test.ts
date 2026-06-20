import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request } from "express";
import { optionalPortalCorsMiddleware } from "../../src/platform/http/middleware/optional-cors-middleware";

describe("optionalPortalCorsMiddleware", () => {
  it("ignora paths fora de /v1/portal", () => {
    const next = vi.fn() as unknown as NextFunction;
    const req = { path: "/v1/billing", method: "GET" } as Request;
    optionalPortalCorsMiddleware(req, {} as Response, next);
    expect(next).toHaveBeenCalled();
  });

  it("OPTIONS em /v1/portal responde 204", () => {
    const req = { path: "/v1/portal/auth/me", method: "OPTIONS", header: () => undefined } as unknown as Request;
    let status = 0;
    const res = {
      setHeader: () => {},
      sendStatus: (c: number) => {
        status = c;
      }
    } as unknown as Response;
    const next = vi.fn();
    optionalPortalCorsMiddleware(req, res, next as NextFunction);
    expect(status).toBe(204);
    expect(next).not.toHaveBeenCalled();
  });

  it("declara PATCH nos metodos permitidos quando CORS ativo", () => {
    const prev = process.env.CORS_ORIGIN;
    process.env.CORS_ORIGIN = "*";
    try {
      const captured: string[] = [];
      const req = {
        path: "/v1/portal/x",
        method: "GET",
        header: () => "https://app.example"
      } as unknown as Request;
      const res = {
        setHeader(name: string, value: string) {
          captured.push(`${name}:${value}`);
        }
      } as unknown as Response;
      optionalPortalCorsMiddleware(req, res, vi.fn() as NextFunction);
      const methods = captured.find((c) => c.startsWith("Access-Control-Allow-Methods:"));
      expect(methods).toContain("PATCH");
    } finally {
      if (prev === undefined) {
        delete process.env.CORS_ORIGIN;
      } else {
        process.env.CORS_ORIGIN = prev;
      }
    }
  });
});
