import { describe, expect, it, vi } from "vitest";
import { consoleFiscalLogger, noopFiscalLogger } from "../../src/modules/fiscal-engine/fiscal-logger";

describe("fiscal-logger", () => {
  it("consoleFiscalLogger chama console.warn e console.error", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleFiscalLogger.warn("E1", { a: 1 });
    consoleFiscalLogger.error("E2", { b: 2 });
    expect(warnSpy).toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it("noopFiscalLogger nao lanca", () => {
    expect(() => noopFiscalLogger.warn("x", {})).not.toThrow();
    expect(() => noopFiscalLogger.error("x", {})).not.toThrow();
  });
});
