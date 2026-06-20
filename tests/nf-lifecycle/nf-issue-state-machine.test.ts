import { describe, expect, it } from "vitest";
import { assertNfTransition, assertQueueTransition } from "../../src/modules/nf-lifecycle/application/nf-issue-state-machine";

describe("assertNfTransition", () => {
  it("permite DRAFT -> PENDING_CLIENT_CONFIRMATION", () => {
    expect(() => assertNfTransition("DRAFT", "PENDING_CLIENT_CONFIRMATION")).not.toThrow();
  });
  it("rejeita DRAFT -> ISSUED", () => {
    expect(() => assertNfTransition("DRAFT", "ISSUED")).toThrow();
  });
  it("permite PENDING_FISCAL_REVIEW -> APPROVED_FOR_ISSUE", () => {
    expect(() => assertNfTransition("PENDING_FISCAL_REVIEW", "APPROVED_FOR_ISSUE")).not.toThrow();
  });
});

describe("assertQueueTransition", () => {
  it("permite PENDING -> PROCESSING", () => {
    expect(() => assertQueueTransition("PENDING", "PROCESSING")).not.toThrow();
  });
  it("rejeita PENDING -> DONE", () => {
    expect(() => assertQueueTransition("PENDING", "DONE")).toThrow();
  });
});
