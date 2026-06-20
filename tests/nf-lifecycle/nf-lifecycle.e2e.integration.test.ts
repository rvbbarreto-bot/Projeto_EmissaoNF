import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import pg from "pg";
import { createApp } from "../../src/app";
import { closePool } from "../../src/platform/persistence/pool";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const hasDb = Boolean(process.env.DATABASE_URL?.trim());

/**
 * E2E com Postgres: aplica `015_nf_lifecycle_issue_queue_audit.sql` se a tabela ainda não existir;
 * exige `INTERNAL_AUTOMACAO_KEY` e banco acessível.
 */
describe.skipIf(!hasDb)("E2E — NF lifecycle (Postgres)", () => {
  const internalKey = process.env.INTERNAL_AUTOMACAO_KEY?.trim() || "vitest-nf-lifecycle-e2e-key";
  const app = createApp();
  const slug = `vitest-nf-lc-${Date.now()}`;
  const cnpj = "11222333000181";
  const idem = `e2e-${Date.now()}`;

  const payload = {
    cnpj_prestador: cnpj,
    razao_social_prestador: "Contribuinte E2E",
    municipio_prestador_ibge: "3550308",
    documento_tomador: "12345678901",
    nome_tomador: "Tomador E2E",
    municipio_tomador_ibge: "3550308",
    descricao_servico: "Serviço de teste",
    codigo_servico: "1.01",
    valor_servico: 150.5,
    competencia: "2026-04-01",
    natureza_operacao: "Tributação fora do município",
    regime_tributario: "SIMPLES",
    email_envio: "teste@exemplo.com"
  };

  let schemaReady = false;
  let tenantId = "";
  let issueId = "";

  beforeAll(async () => {
    process.env.INTERNAL_AUTOMACAO_KEY = internalKey;
    process.env.FISCAL_INTERNAL_KEY = internalKey;

    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const t = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM information_schema.tables
           WHERE table_schema = 'automacao' AND table_name = 'nf_issue'
        ) AS exists`
      );
      if (!t.rows[0]?.exists) {
        const sql = readFileSync(
          join(__dirname, "../../db/migrations/015_nf_lifecycle_issue_queue_audit.sql"),
          "utf8"
        );
        await client.query(sql);
      }

      const ins = await client.query<{ id: string }>(
        `INSERT INTO automacao.tenants (slug, nome, ativo, strict_emission_enabled)
         VALUES ($1, $2, true, false) RETURNING id::text AS id`,
        [slug, "Vitest NF lifecycle (apagar)"]
      );
      tenantId = ins.rows[0]?.id ?? "";
      if (!tenantId) {
        return;
      }
      schemaReady = true;
    } finally {
      await client.end();
    }
  });

  afterAll(async () => {
    if (schemaReady && tenantId) {
      const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
      await client.connect();
      try {
        await client.query(
          `DELETE FROM automacao.nf_lifecycle_audit WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_provider_response WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_payload_snapshot WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_issue_queue WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_fiscal_approval WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_client_confirmation WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(
          `DELETE FROM automacao.nf_issue WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
        await client.query(`DELETE FROM automacao.tenants WHERE id = $1::uuid`, [tenantId]);
      } finally {
        await client.end();
      }
    }
    await closePool();
  });

  it("pipeline completo: rascunho -> confirmação -> fiscal -> fila -> emissão mock", async (ctx) => {
    if (!schemaReady) {
      ctx.skip();
    }
    const c1 = await request(app)
      .post("/internal/nf-lifecycle/issues")
      .set("x-internal-key", internalKey)
      .send({
        tenant_id: tenantId,
        cnpj_emitente: cnpj,
        idempotency_key: idem,
        payload
      });
    expect(c1.status).toBe(201);
    issueId = c1.body.issue.id;
    expect(c1.body.issue.status).toBe("DRAFT");

    const r0 = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/request-client-confirmation`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId });
    expect(r0.status).toBe(200);
    expect(r0.body.issue.status).toBe("PENDING_CLIENT_CONFIRMATION");

    const conf = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/client-confirm`)
      .set("x-internal-key", internalKey)
      .set("X-Forwarded-For", "203.0.113.1")
      .set("User-Agent", "vitest")
      .send({
        tenant_id: tenantId,
        user_id: "user-e2e",
        confirmation_text: "Declaro que revisei os dados e autorizo a emissão."
      });
    expect(conf.status).toBe(200);
    expect(conf.body.issue.status).toBe("CLIENT_CONFIRMED");

    const sf = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/submit-fiscal-review`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId });
    expect(sf.status).toBe(200);
    expect(sf.body.issue.status).toBe("PENDING_FISCAL_REVIEW");

    const fa = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/fiscal-approve`)
      .set("x-internal-key", internalKey)
      .send({
        tenant_id: tenantId,
        approved_by: "contador-senior-e2e",
        comments: "OK",
        fiscal_rule_version: 1
      });
    expect(fa.status).toBe(200);
    expect(fa.body.issue.status).toBe("APPROVED_FOR_ISSUE");

    const en = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/enqueue`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId });
    expect(en.status).toBe(200);
    expect(en.body.issue.status).toBe("QUEUED_FOR_ISSUE");

    const en2 = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/enqueue`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId });
    expect(en2.status).toBe(200);
    expect(en2.body.issue.status).toBe("QUEUED_FOR_ISSUE");

    const pr = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/process-mock-success`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId, provider: "E2E_MOCK" });
    expect(pr.status).toBe(200);
    expect(pr.body.issue.status).toBe("ISSUED");

    const pr2 = await request(app)
      .post(`/internal/nf-lifecycle/issues/${issueId}/process-mock-success`)
      .set("x-internal-key", internalKey)
      .send({ tenant_id: tenantId, provider: "E2E_MOCK" });
    expect(pr2.status).toBe(200);
    expect(pr2.body.issue.status).toBe("ISSUED");

    const g = await request(app)
      .get(`/internal/nf-lifecycle/issues/${issueId}`)
      .set("x-internal-key", internalKey)
      .query({ tenant_id: tenantId });
    expect(g.status).toBe(200);
    expect(g.body.issue.status).toBe("ISSUED");

    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const c = await client.query(
        `SELECT count(*)::int AS n FROM automacao.nf_client_confirmation WHERE nf_issue_id = $1::uuid AND tenant_id = $2::uuid`,
        [issueId, tenantId]
      );
      expect(c.rows[0]?.n).toBe(1);
      const f = await client.query(
        `SELECT count(*)::int AS n FROM automacao.nf_fiscal_approval WHERE nf_issue_id = $1::uuid`,
        [issueId]
      );
      expect(f.rows[0]?.n).toBe(1);
      const q = await client.query(
        `SELECT status FROM automacao.nf_issue_queue WHERE nf_issue_id = $1::uuid AND tenant_id = $2::uuid LIMIT 1`,
        [issueId, tenantId]
      );
      expect(q.rows[0]?.status).toBe("DONE");
      const s = await client.query(
        `SELECT count(*)::int AS n FROM automacao.nf_payload_snapshot WHERE nf_issue_id = $1::uuid`,
        [issueId]
      );
      expect(s.rows[0]?.n).toBe(1);
      const p = await client.query(
        `SELECT count(*)::int AS n FROM automacao.nf_provider_response WHERE nf_issue_id = $1::uuid`,
        [issueId]
      );
      expect(p.rows[0]?.n).toBe(1);
    } finally {
      await client.end();
    }
  });
});
