import { afterEach, describe, expect, it } from "vitest";
import { canTransitionFiscalProfileStatus } from "../../src/modules/rt-fiscal-deterministic/infrastructure/rt-deterministic-admin-repository";
import { getRtFiscalMaxIssAliquotaCap } from "../../src/modules/rt-fiscal-deterministic/application/resolve-deterministic-fiscal-rule";

describe("canTransitionFiscalProfileStatus", () => {
  it("permite RASCUNHO → APROVADO e APROVADO → BLOQUEADO", () => {
    expect(canTransitionFiscalProfileStatus("RASCUNHO", "APROVADO")).toBe(true);
    expect(canTransitionFiscalProfileStatus("APROVADO", "BLOQUEADO")).toBe(true);
  });
  it("bloqueia APROVADO → RASCUNHO", () => {
    expect(canTransitionFiscalProfileStatus("APROVADO", "RASCUNHO")).toBe(false);
  });
  it("idempotente mesmo status", () => {
    expect(canTransitionFiscalProfileStatus("APROVADO", "APROVADO")).toBe(true);
  });
});

describe("getRtFiscalMaxIssAliquotaCap", () => {
  const prev = process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;

  afterEach(() => {
    if (prev === undefined) {
      delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
    } else {
      process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = prev;
    }
  });

  it("default 0.05", () => {
    delete process.env.RT_FISCAL_MAX_ISS_ALIQUOTA;
    expect(getRtFiscalMaxIssAliquotaCap()).toBe(0.05);
  });

  it("respeita env até 0.30", () => {
    process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = "0.12";
    expect(getRtFiscalMaxIssAliquotaCap()).toBe(0.12);
    process.env.RT_FISCAL_MAX_ISS_ALIQUOTA = "0.99";
    expect(getRtFiscalMaxIssAliquotaCap()).toBe(0.3);
  });
});
