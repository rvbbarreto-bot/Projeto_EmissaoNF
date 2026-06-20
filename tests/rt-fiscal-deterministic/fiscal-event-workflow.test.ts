import { describe, expect, it } from "vitest";
import {
  canTransitionFiscalEventStatus
} from "../../src/modules/rt-fiscal-deterministic/infrastructure/rt-deterministic-admin-repository";
import { buildNtReadinessV0, NT_READINESS_SCHEMA } from "../../src/modules/rt-fiscal-deterministic/application/nt-readiness-v0";

describe("canTransitionFiscalEventStatus (F4)", () => {
  it("permite OPEN → ACK e ACK → RESOLVED", () => {
    expect(canTransitionFiscalEventStatus("OPEN", "ACK")).toBe(true);
    expect(canTransitionFiscalEventStatus("ACK", "RESOLVED")).toBe(true);
  });
  it("bloqueia RESOLVED → ACK", () => {
    expect(canTransitionFiscalEventStatus("RESOLVED", "ACK")).toBe(false);
  });
  it("idempotente mesmo status", () => {
    expect(canTransitionFiscalEventStatus("OPEN", "OPEN")).toBe(true);
  });
});

describe("buildNtReadinessV0 (F1b)", () => {
  it("expõe schema e lista de lacunas NT", () => {
    const r = buildNtReadinessV0();
    expect(r.schema).toBe(NT_READINESS_SCHEMA);
    expect(r.missing_for_full_nt_compliance.length).toBeGreaterThan(0);
  });
});
