import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("rt-fiscal-resolve-gate.js (snippet)", () => {
  it("contém endpoint resolve e flags esperadas", () => {
    const p = path.join(__dirname, "..", "..", "workflows", "snippets", "rt-fiscal-resolve-gate.js");
    const src = readFileSync(p, "utf8");
    expect(src).toContain("/internal/rt-fiscal/resolve");
    expect(src).toContain("SAAS_CORE_BASE_URL");
    expect(src).toContain("rt_fiscal_ok");
    expect(src).toContain("governance_ok === true && rt_fiscal_ok === true");
  });
});
