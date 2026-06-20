import type { PoolClient } from "pg";
import { z } from "zod";
import { createChargeBodySchema } from "../../billing-core/application/create-charge";
import type { Charge } from "../../billing-core/domain/charge";
import { insertCharge } from "../../billing-core/infrastructure/charge-repository";

const portalChargeCreateSchema = createChargeBodySchema.extend({
  portal_cliente_id: z.string().uuid().optional()
});

export async function createPortalChargeUseCase(
  client: PoolClient,
  automacaoTenantId: string,
  raw: unknown
): Promise<{ charge: Charge; inserted: boolean }> {
  const parsed = portalChargeCreateSchema.safeParse(raw);
  if (!parsed.success) {
    const err = new Error("VALIDATION_ERROR");
    (err as Error & { issues: unknown }).issues = parsed.error.issues;
    throw err;
  }

  const data = parsed.data;

  if (data.portal_cliente_id) {
    const chk = await client.query(
      `SELECT 1 FROM portal.cliente WHERE id = $1::uuid AND tenant_id = $2 LIMIT 1`,
      [data.portal_cliente_id, automacaoTenantId]
    );
    if (chk.rowCount === 0) {
      throw new Error("PORTAL_CLIENTE_NOT_FOUND");
    }
  }

  const metadata: Record<string, unknown> = { ...(data.metadata ?? {}) };
  if (data.portal_cliente_id) {
    metadata.portal_cliente_id = data.portal_cliente_id;
  }

  return insertCharge(client, {
    reference: data.reference,
    idempotencyKey: data.idempotency_key,
    amount: data.amount,
    dueDate: data.due_date,
    provider: data.provider,
    providerChargeId: data.provider_charge_id,
    metadata
  });
}
