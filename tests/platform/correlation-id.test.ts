import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { correlationIdMiddleware } from "../../src/platform/http/middleware/correlation-id";

describe("correlationIdMiddleware", () => {
  it("usa x-correlation-id do cliente quando presente", () => {
    const req = { header: (n: string) => (n === "x-correlation-id" ? "  abc-123  " : undefined) } as Request;
    const setHeader = vi.fn();
    const next = vi.fn();
    correlationIdMiddleware(req, { setHeader } as unknown as Response, next as NextFunction);
    expect(req.correlationId).toBe("abc-123");
    expect(setHeader).toHaveBeenCalledWith("x-correlation-id", "abc-123");
    expect(next).toHaveBeenCalled();
  });

  it("gera UUID quando header ausente", () => {
    const req = { header: () => undefined } as Request;
    const setHeader = vi.fn();
    const next = vi.fn();
    correlationIdMiddleware(req, { setHeader } as unknown as Response, next as NextFunction);
    expect(req.correlationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(next).toHaveBeenCalled();
  });
});
