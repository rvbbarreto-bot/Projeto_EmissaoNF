import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { structuredLog, logFromRequest } from "../../src/platform/logging/structured-log";
import type { Request } from "express";

describe("structuredLog", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it("info usa console.log e inclui correlation_id", () => {
    structuredLog({
      level: "info",
      event_code: "TEST",
      message: "m",
      correlation_id: "cid-1",
      tenant_id: "t1"
    });
    expect(logSpy).toHaveBeenCalledOnce();
    const line = JSON.parse(String(logSpy.mock.calls[0][0]));
    expect(line.level).toBe("info");
    expect(line.event_code).toBe("TEST");
    expect(line.correlation_id).toBe("cid-1");
    expect(line.tenant_id).toBe("t1");
    expect(line.ts).toMatch(/^\d{4}-/);
  });

  it("warn usa console.warn", () => {
    structuredLog({ level: "warn", event_code: "W", message: "w" });
    expect(warnSpy).toHaveBeenCalledOnce();
  });

  it("error usa console.error", () => {
    structuredLog({ level: "error", event_code: "E", message: "e" });
    expect(errSpy).toHaveBeenCalledOnce();
  });

  it("debug usa console.log", () => {
    structuredLog({ level: "debug", event_code: "D", message: "d" });
    expect(logSpy).toHaveBeenCalledOnce();
  });

  it("logFromRequest injeta correlationId do req", () => {
    logFromRequest({ correlationId: "from-req" } as Request, {
      level: "info",
      event_code: "R",
      message: "r"
    });
    const line = JSON.parse(String(logSpy.mock.calls[0][0]));
    expect(line.correlation_id).toBe("from-req");
  });
});
