import { describe, expect, it } from "vitest";
import { severityForRtBlockedCodes } from "../../src/modules/rt-fiscal-deterministic/infrastructure/rt-deterministic-repository";

describe("severityForRtBlockedCodes", () => {
  it("HIGH para ambiguidade e teto de alíquota", () => {
    expect(severityForRtBlockedCodes(["MATRIX_AMBIGUOUS"])).toBe("HIGH");
    expect(severityForRtBlockedCodes(["RT_ALIQUOTA_EXCEEDS_CAP"])).toBe("HIGH");
  });
  it("MEDIUM para demais códigos", () => {
    expect(severityForRtBlockedCodes(["MATRIX_ZERO_MATCHES"])).toBe("MEDIUM");
    expect(severityForRtBlockedCodes(["FISCAL_PROFILE_NOT_FOUND"])).toBe("MEDIUM");
  });
});
