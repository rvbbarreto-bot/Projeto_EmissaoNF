import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";
import { closePool } from "../../src/platform/persistence/pool";
import { withTenantTransaction } from "../../src/platform/persistence/with-tenant-transaction";

const hasDb = Boolean(process.env.DATABASE_URL?.trim());

function makeInvoiceBody(suffix: string) {
  return {
    company_id: "11111111-1111-4111-8111-111111111111",
    cnpj_emitente: "12345678000195",
    document_type: "NFSE",
    environment: "homologation",
    template_version_id: "22222222-2222-4222-8222-222222222222",
    customer: {
      name: `Cliente ${suffix}`,
      document: "12345678901",
      email: `cliente.${suffix}@email.com`,
      address: {}
    },
    items: [{ description: "Servico teste", quantity: 1, unit_value: 100, service_code: "1401" }],
    additional_info: "teste contrato",
    payload: {
      razao_social_prestador: "Empresa Teste LTDA",
      municipio_prestador_ibge: "3550308",
      municipio_tomador_ibge: "3550308",
      competencia: "2031-02-01",
      natureza_operacao: "servico",
      regime_tributario: "simples"
    }
  };
}

describe.skipIf(!hasDb)("Contrato /v1/invoices", () => {
  const app = createApp();
  let tokenDemo = "";

  beforeAll(async () => {
    process.env.FOCUS_GATEWAY_MODE = "mock";
    const rDemo = await request(app).post("/v1/auth/token/mock").set("x-tenant-id", "demo");
    if (rDemo.status === 200 && rDemo.body?.access_token) {
      tokenDemo = rDemo.body.access_token as string;
    }
  });

  afterAll(async () => {
    await closePool();
  });

  it("create + validate + send no caminho feliz", async (ctx) => {
    if (!tokenDemo) {
      ctx.skip();
    }
    const suffix = String(Date.now());
    const idem = `idem-invoice-${suffix}`;
    const createRes = await request(app)
      .post("/v1/invoices")
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .set("Idempotency-Key", idem)
      .send(makeInvoiceBody(suffix))
      .expect(201);

    const invoiceId = createRes.body.invoice_id as string;
    expect(createRes.body.status).toBe("DRAFT");

    await request(app)
      .post(`/v1/invoices/${invoiceId}/validate`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({})
      .expect(200)
      .expect((r) => {
        expect(r.body.status).toBe("PENDING_CLIENT_CONFIRMATION");
      });

    await request(app)
      .post(`/v1/invoices/${invoiceId}/confirm`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({ confirmation_text: "Confirmo os dados da NF para emissao." })
      .expect(200);

    await request(app)
      .post(`/v1/invoices/${invoiceId}/submit-fiscal-review`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({})
      .expect(200);

    await request(app)
      .post(`/v1/invoices/${invoiceId}/fiscal-approve`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({ comments: "Aprovado em teste automatizado", fiscal_rule_version: 1 })
      .expect(200);

    await request(app)
      .post(`/v1/invoices/${invoiceId}/send`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({})
      .expect(202)
      .expect((r) => {
        expect(["AUTHORIZED", "PROCESSING", "SENT"]).toContain(r.body.status);
        expect(typeof r.body.provider_ref).toBe("string");
        expect(r.body.emission_simulated).toBe(true);
      });
  });

  it("create idempotente retorna mesmo invoice_id no replay", async (ctx) => {
    if (!tokenDemo) {
      ctx.skip();
    }
    const suffix = `${Date.now()}-idem`;
    const idem = `idem-invoice-${suffix}`;
    const body = makeInvoiceBody(suffix);

    const first = await request(app)
      .post("/v1/invoices")
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .set("Idempotency-Key", idem)
      .send(body)
      .expect(201);

    const replay = await request(app)
      .post("/v1/invoices")
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .set("Idempotency-Key", idem)
      .send(body)
      .expect(200);

    expect(replay.body.invoice_id).toBe(first.body.invoice_id);
  });

  it("validate retorna BLOCKED quando payload fica invalido", async (ctx) => {
    if (!tokenDemo) {
      ctx.skip();
    }
    const suffix = `${Date.now()}-blocked`;
    const idem = `idem-invoice-${suffix}`;
    const created = await request(app)
      .post("/v1/invoices")
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .set("Idempotency-Key", idem)
      .send(makeInvoiceBody(suffix))
      .expect(201);

    const invoiceId = created.body.invoice_id as string;
    await withTenantTransaction("00000000-0000-4000-8000-000000000001", async (client) => {
      await client.query(
        `UPDATE automacao.nf_issue
         SET payload = jsonb_set(payload, '{codigo_servico}', '""'::jsonb),
             updated_at = now()
         WHERE id = $1::uuid`,
        [invoiceId]
      );
    });

    const blocked = await request(app)
      .post(`/v1/invoices/${invoiceId}/validate`)
      .set("Authorization", `Bearer ${tokenDemo}`)
      .set("x-tenant-id", "demo")
      .send({})
      .expect(200);

    expect(blocked.body.status).toBe("BLOCKED");
    expect(Array.isArray(blocked.body.errors)).toBe(true);
    expect(blocked.body.errors[0]?.severity).toBe("blocking");
  });
});
