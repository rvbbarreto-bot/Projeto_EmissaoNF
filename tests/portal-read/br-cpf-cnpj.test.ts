import { describe, expect, it } from "vitest";
import {
  isValidBrTaxIdDigits,
  isValidCnpjDigits,
  isValidCpfDigits
} from "../../src/modules/portal-read/application/br-cpf-cnpj";

describe("isValidCpfDigits", () => {
  it("aceita CPF com DV correto", () => {
    expect(isValidCpfDigits("39053344705")).toBe(true);
    expect(isValidCpfDigits("52998224725")).toBe(true);
  });
  it("rejeita sequencia repetida", () => {
    expect(isValidCpfDigits("11111111111")).toBe(false);
  });
  it("rejeita DV incorreto", () => {
    expect(isValidCpfDigits("12345678901")).toBe(false);
  });
});

describe("isValidCnpjDigits", () => {
  it("aceita CNPJ com DV correto", () => {
    expect(isValidCnpjDigits("11222333000181")).toBe(true);
  });
  it("rejeita DV incorreto", () => {
    expect(isValidCnpjDigits("11222333000180")).toBe(false);
  });
});

describe("isValidBrTaxIdDigits", () => {
  it("delega por tamanho", () => {
    expect(isValidBrTaxIdDigits("39053344705")).toBe(true);
    expect(isValidBrTaxIdDigits("11222333000181")).toBe(true);
  });
});
