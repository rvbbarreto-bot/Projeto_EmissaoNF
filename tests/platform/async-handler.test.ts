import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { asyncHandler } from "../../src/platform/http/async-handler";

describe("asyncHandler", () => {
  it("chama next com erro quando handler rejeita", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("boom"));
    const wrapped = asyncHandler(fn);
    const next = vi.fn();
    await new Promise<void>((resolve) => {
      wrapped({} as Request, {} as Response, ((err: unknown) => {
        next(err);
        resolve();
      }) as NextFunction);
    });
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  it("nao chama next com erro quando handler resolve", async () => {
    const fn = vi.fn().mockImplementation(async () => undefined);
    const wrapped = asyncHandler(fn);
    const next = vi.fn();
    wrapped({} as Request, {} as Response, next as NextFunction);
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(fn).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
