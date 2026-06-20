import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("wave1-rt-focus-chain-gate.js (snippet)", () => {
  it("contém cadeia completa e condição final esperada", () => {
    const p = path.join(__dirname, "..", "..", "workflows", "snippets", "wave1-rt-focus-chain-gate.js");
    const src = readFileSync(p, "utf8");
    expect(src).toContain("/internal/emission-governance/pre-emit-check");
    expect(src).toContain("/internal/rt-fiscal/resolve");
    expect(src).toContain("/internal/rt-fiscal/focus-payload-preview");
    expect(src).toContain("cadeia_ok");
    expect(src).toContain("governance_ok === true && $json.rt_fiscal_ok === true && $json.focus_payload_preview_ok === true");
  });
});
