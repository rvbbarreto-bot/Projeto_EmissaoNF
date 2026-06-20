import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import pg from "pg";
import { createApp } from "../src/app";
import { closePool } from "../src/platform/persistence/pool";
import type { ChecklistItem } from "../src/modules/nf-emissao/domain/emission-governance-types";

const hasDb = Boolean(process.env.DATABASE_URL?.trim());

/**
 * Exige Postgres com migração 012 (strict + template + completion).
 * Sem coluna `strict_emission_enabled`, todos os casos fazem skip (CI sem automacao migrado).
 */
describe.skipIf(!hasDb)("Integração Wave1 — governança de emissão (Postgres)", () => {
  const internalKey =
    process.env.INTERNAL_AUTOMACAO_KEY?.trim() ||
    process.env.FISCAL_INTERNAL_KEY?.trim() ||
    "vitest-wave1-governance-integration-key";

  const app = createApp();
  const slug = `vitest-wave1-${Date.now()}`;
  const cnpj = "11222333000181";

  let schemaReady = false;
  let tenantId = "";
  let checklistVersion = "";

  beforeAll(async () => {
    process.env.INTERNAL_AUTOMACAO_KEY = internalKey;
    process.env.FISCAL_INTERNAL_KEY = internalKey;

    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const col = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'automacao'
              AND table_name = 'tenants'
              AND column_name = 'strict_emission_enabled'
         ) AS exists`
      );
      if (!col.rows[0]?.exists) {
        return;
      }

      const tpl = await client.query<{ checklist_version: string }>(
        `SELECT checklist_version
           FROM automacao.fiscal_checklist_template
          ORDER BY effective_from DESC, checklist_version DESC
          LIMIT 1`
      );
      checklistVersion = tpl.rows[0]?.checklist_version ?? "";
      if (!checklistVersion) {
        return;
      }

      const ins = await client.query<{ id: string }>(
        `INSERT INTO automacao.tenants (slug, nome, ativo, strict_emission_enabled)
         VALUES ($1, $2, true, false)
         RETURNING id::text AS id`,
        [slug, "Vitest Wave1 governance (apagar)"]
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
          `DELETE FROM automacao.tenant_fiscal_checklist_completion WHERE automacao_tenant_id = $1`,
          [tenantId]
        );
        await client.query(`DELETE FROM automacao.tenants WHERE id = $1`, [tenantId]);
      } finally {
        await client.end();
      }
    }
    await closePool();
  });

  it("pre-emit com strict off libera com skipped_reason", async (ctx) => {
    if (!schemaReady) {
      ctx.skip();
    }
    const res = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", internalKey)
      .send({ automacao_tenant_id: tenantId, cnpj_emissor: cnpj });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.skipped_reason).toBe("strict_off");
  });

  it("pre-emit com strict on bloqueia até checklist e termos", async (ctx) => {
    if (!schemaReady) {
      ctx.skip();
    }
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(`UPDATE automacao.tenants SET strict_emission_enabled = true WHERE id = $1`, [tenantId]);
    } finally {
      await client.end();
    }

    const blocked = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", internalKey)
      .send({ automacao_tenant_id: tenantId, cnpj_emissor: cnpj });
    expect(blocked.status).toBe(200);
    expect(blocked.body.ok).toBe(false);
    expect(blocked.body.blocked_codes).toContain("CHECKLIST_INCOMPLETE");

    const itemsRes = await new pg.Client({ connectionString: process.env.DATABASE_URL });
    await itemsRes.connect();
    let answers: Record<string, { ok: boolean }> = {};
    try {
      const { rows } = await itemsRes.query<{ items: unknown }>(
        `SELECT items FROM automacao.fiscal_checklist_template WHERE checklist_version = $1`,
        [checklistVersion]
      );
      const raw = rows[0]?.items;
      const items = (Array.isArray(raw) ? raw : []) as ChecklistItem[];
      for (const it of items) {
        if (it.id && it.required !== false) {
          answers[it.id] = { ok: true };
        }
      }
    } finally {
      await itemsRes.end();
    }

    const checklistPost = await request(app)
      .post("/internal/emission-governance/checklist-completion")
      .set("x-internal-key", internalKey)
      .send({
        automacao_tenant_id: tenantId,
        cnpj_emissor: cnpj,
        checklist_version: checklistVersion,
        completed_by_label: "vitest-integration",
        answers
      });
    expect(checklistPost.status).toBe(201);

    const stillTerms = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", internalKey)
      .send({ automacao_tenant_id: tenantId, cnpj_emissor: cnpj });
    expect(stillTerms.status).toBe(200);
    expect(stillTerms.body.ok).toBe(false);
    expect(stillTerms.body.blocked_codes).toContain("TERMS_NOT_ACCEPTED");

    const terms = await request(app)
      .post("/internal/emission-governance/accept-terms")
      .set("x-internal-key", internalKey)
      .send({
        automacao_tenant_id: tenantId,
        terms_version: "TOS-VITEST-INTEGRATION",
        accepted_by_label: "vitest-integration"
      });
    expect(terms.status).toBe(200);

    const ok = await request(app)
      .post("/internal/emission-governance/pre-emit-check")
      .set("x-internal-key", internalKey)
      .send({ automacao_tenant_id: tenantId, cnpj_emissor: cnpj });
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);
    expect(ok.body.strict).toBe(true);
  });
});
