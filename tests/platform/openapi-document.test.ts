import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "../../src/platform/http/openapi-document";

describe("buildOpenApiDocument (E.5)", () => {
  it("expõe OpenAPI 3 mínimo com health e openapi", () => {
    const doc = buildOpenApiDocument();
    expect(doc.openapi).toBe("3.0.3");
    const paths = (doc as { paths?: Record<string, unknown> }).paths;
    expect(paths).toHaveProperty("/health");
    expect(paths).toHaveProperty("/v1/openapi.json");
    expect(paths).toHaveProperty("/v1/invoices");
    expect(paths).toHaveProperty("/v1/invoices/{invoiceId}/validate");
    expect(paths).toHaveProperty("/v1/invoices/{invoiceId}/confirm");
    expect(paths).toHaveProperty("/v1/invoices/{invoiceId}/submit-fiscal-review");
    expect(paths).toHaveProperty("/v1/invoices/{invoiceId}/fiscal-approve");
    expect(paths).toHaveProperty("/v1/invoices/{invoiceId}/send");
  });
});
