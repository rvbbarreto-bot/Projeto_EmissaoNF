import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("wave1-governance-gate.js (snippet)", () => {
  it("contém endpoints e campos esperados", () => {
    const p = path.join(
      __dirname,
      "..",
      "..",
      "workflows",
      "snippets",
      "wave1-governance-gate.js"
    );
    const src = readFileSync(p, "utf8");
    expect(src).toContain("/internal/emission-governance/pre-emit-check");
    expect(src).toContain("SAAS_CORE_BASE_URL");
    expect(src).toContain("INTERNAL_AUTOMACAO_KEY");
    expect(src).toContain("governance_ok");
    expect(src).toContain("strictBlock");
    expect(src).toContain("governance_ok === true");
  });
});
