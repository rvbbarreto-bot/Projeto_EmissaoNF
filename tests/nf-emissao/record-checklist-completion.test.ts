import { describe, expect, it, vi } from "vitest";
import { recordChecklistCompletion } from "../../src/modules/nf-emissao/application/record-checklist-completion";
import type { ChecklistCompletionRepositoryPort } from "../../src/modules/nf-emissao/application/record-checklist-completion";
function makeRepo(over: Partial<ChecklistCompletionRepositoryPort>): ChecklistCompletionRepositoryPort {
  const client = {
    query: vi.fn().mockResolvedValue({}),
    release: vi.fn()
  };
  const pool = {
    connect: vi.fn(async () => client),
    query: vi.fn()
  };
  const base: ChecklistCompletionRepositoryPort = {
    fetchChecklistTemplateVersion: vi.fn(async () => ({
      checklist_version: "v1",
      items: [{ id: "a", required: true }]
    })),
    getPool: () => pool as never,
    upsertChecklistCompletion: vi.fn(async () => {})
  };
  return { ...base, ...over };
}

describe("recordChecklistCompletion", () => {
  it("template_not_found", async () => {
    const repo = makeRepo({
      fetchChecklistTemplateVersion: vi.fn(async () => null)
    });
    const r = await recordChecklistCompletion(repo, {
      automacao_tenant_id: "t1",
      cnpj_emissor: "12345678000199",
      checklist_version: "v9",
      answers: { a: { ok: true } },
      completed_by_label: "x",
      completed_by_role: null,
      signature_note: null
    });
    expect(r).toEqual({ ok: false, error: "template_not_found" });
  });

  it("answers_invalid", async () => {
    const repo = makeRepo({});
    const r = await recordChecklistCompletion(repo, {
      automacao_tenant_id: "t1",
      cnpj_emissor: "12345678000199",
      checklist_version: "v1",
      answers: { a: { ok: false } },
      completed_by_label: "x",
      completed_by_role: null,
      signature_note: null
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe("answers_invalid");
      expect(r.missing_item_ids).toContain("a");
    }
  });

  it("cnpj inválido", async () => {
    const repo = makeRepo({});
    const r = await recordChecklistCompletion(repo, {
      automacao_tenant_id: "t1",
      cnpj_emissor: "123",
      checklist_version: "v1",
      answers: { a: { ok: true } },
      completed_by_label: "x",
      completed_by_role: null,
      signature_note: null
    });
    expect(r.ok).toBe(false);
  });

  it("sucesso com transação commit", async () => {
    const client = {
      query: vi.fn().mockResolvedValue({}),
      release: vi.fn()
    };
    const pool = { connect: vi.fn(async () => client) };
    const repo = makeRepo({ getPool: () => pool as never });
    const r = await recordChecklistCompletion(repo, {
      automacao_tenant_id: "t1",
      cnpj_emissor: "12345678000199",
      checklist_version: "v1",
      answers: { a: { ok: true } },
      completed_by_label: "Contador",
      completed_by_role: "contador",
      signature_note: "ok"
    });
    expect(r).toEqual({ ok: true });
    expect(pool.connect).toHaveBeenCalled();
    expect(repo.upsertChecklistCompletion).toHaveBeenCalled();
    expect(client.query).toHaveBeenCalledWith("BEGIN");
    expect(client.query).toHaveBeenCalledWith("COMMIT");
  });

  it("rollback em erro na upsert", async () => {
    const client = {
      query: vi.fn().mockResolvedValue({}),
      release: vi.fn()
    };
    const pool = { connect: vi.fn(async () => client) };
    const repo = makeRepo({
      getPool: () => pool as never,
      upsertChecklistCompletion: vi.fn(async () => {
        throw new Error("db_fail");
      })
    });
    await expect(
      recordChecklistCompletion(repo, {
        automacao_tenant_id: "t1",
        cnpj_emissor: "12345678000199",
        checklist_version: "v1",
        answers: { a: { ok: true } },
        completed_by_label: "Contador",
        completed_by_role: null,
        signature_note: null
      })
    ).rejects.toThrow("db_fail");
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });
});
