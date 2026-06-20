import { describe, expect, it } from "vitest";
import { hashPortalPassword, verifyPortalPassword } from "../../src/modules/portal-read/application/portal-password";

describe("portal-password", () => {
  it("hash e verify aceitam senha correta", async () => {
    const h = await hashPortalPassword("Segura123!");
    expect(await verifyPortalPassword("Segura123!", h)).toBe(true);
    expect(await verifyPortalPassword("outra", h)).toBe(false);
  });

  it("verify retorna false sem hash ou senha vazia", async () => {
    expect(await verifyPortalPassword("x", null)).toBe(false);
    expect(await verifyPortalPassword("", "somehash")).toBe(false);
  });
});
