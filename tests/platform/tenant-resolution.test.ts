import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { getTenantRawCandidate } from "../../src/platform/tenancy/tenant-resolution";

function makeReq(headers: Record<string, string | undefined>): Request {
  return {
    header(name: string) {
      const v = headers[name.toLowerCase()];
      return typeof v === "string" ? v : undefined;
    }
  } as Request;
}

describe("getTenantRawCandidate", () => {
  it("prioriza x-tenant-id sobre subdominio", () => {
    const r = makeReq({
      "x-tenant-id": " escritorio-1 ",
      host: "outro.dominio.com"
    });
    expect(getTenantRawCandidate(r)).toBe("escritorio-1");
  });

  it("usa subdominio quando header ausente", () => {
    const r = makeReq({
      host: "demo.app.exeq.io"
    });
    expect(getTenantRawCandidate(r)).toBe("demo");
  });

  it("remove porta do host antes de extrair subdominio (minimo 3 labels)", () => {
    const r = makeReq({
      host: "escritorio.cliente.exeq.app:3333"
    });
    expect(getTenantRawCandidate(r)).toBe("escritorio");
  });

  it("retorna null sem candidato", () => {
    const r = makeReq({ host: "localhost" });
    expect(getTenantRawCandidate(r)).toBeNull();
  });

  it("rejeita tenant muito curto (schema zod)", () => {
    const r = makeReq({ "x-tenant-id": "a" });
    expect(getTenantRawCandidate(r)).toBeNull();
  });
});
