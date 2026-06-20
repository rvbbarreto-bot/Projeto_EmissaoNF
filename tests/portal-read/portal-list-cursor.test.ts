import { describe, expect, it } from "vitest";
import {
  chargeCursorFromCharge,
  clienteCursorFromRow,
  decodePortalCursor,
  encodePortalCursor,
  parseChargeListCursor,
  parseClienteListCursor,
  parsePortalListLimit
} from "../../src/modules/portal-read/application/portal-list-cursor";

const sampleUuid = "33333333-3333-4333-8333-333333333333";

describe("portal-list-cursor", () => {
  it("parsePortalListLimit — default, clamp max, invalid", () => {
    expect(parsePortalListLimit(undefined, 50)).toBe(50);
    expect(parsePortalListLimit("10", 50)).toBe(10);
    expect(parsePortalListLimit("9999", 50)).toBe(200);
    expect(parsePortalListLimit("nope", 50)).toBe(50);
  });

  it("encode/decode cursor roundtrip", () => {
    const payload = { k: "chg", v: 1, ca: "2026-01-01T00:00:00.000Z", id: sampleUuid };
    const enc = encodePortalCursor(payload);
    expect(decodePortalCursor(enc)).toEqual(payload);
  });

  it("decodePortalCursor retorna null para vazio ou invalido", () => {
    expect(decodePortalCursor(undefined)).toBeNull();
    expect(decodePortalCursor("!!!")).toBeNull();
  });

  it("parseChargeListCursor — null, valid, invalid", () => {
    expect(parseChargeListCursor(undefined)).toBeNull();
    const cur = encodePortalCursor({ k: "chg", v: 1, ca: "2026-04-01T00:00:00.000Z", id: sampleUuid });
    expect(parseChargeListCursor(cur)).toMatchObject({ k: "chg", id: sampleUuid });
    expect(parseChargeListCursor("e30")).toBe("invalid");
  });

  it("parseClienteListCursor — valid e invalid", () => {
    const cur = encodePortalCursor({ k: "cli", v: 1, nome: "Acme", id: sampleUuid });
    expect(parseClienteListCursor(cur)).toMatchObject({ nome: "Acme", id: sampleUuid });
    expect(parseClienteListCursor(encodePortalCursor({ k: "chg", v: 1, ca: "x", id: sampleUuid }))).toBe(
      "invalid"
    );
  });

  it("chargeCursorFromCharge e clienteCursorFromRow", () => {
    const c = chargeCursorFromCharge({ createdAt: "2026-02-02T00:00:00.000Z", id: sampleUuid });
    expect(parseChargeListCursor(c)).toMatchObject({ id: sampleUuid });
    const cl = clienteCursorFromRow({ nome: "Beta", id: sampleUuid });
    expect(parseClienteListCursor(cl)).toMatchObject({ nome: "Beta" });
  });
});
