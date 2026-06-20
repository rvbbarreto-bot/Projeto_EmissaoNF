import { z } from "zod";
import type { PoolClient } from "pg";
import { insertCharge } from "../infrastructure/charge-repository";
import type { Charge } from "../domain/charge";

export const createChargeBodySchema = z.object({
  reference: z.string().min(1).max(128),
  idempotency_key: z.string().min(8).max(128),
  amount: z.number().positive(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string().max(64).optional(),
  provider_charge_id: z.string().max(128).optional(),
  metadata: z.record(z.unknown()).optional()
});

export type CreateChargeInput = z.infer<typeof createChargeBodySchema>;

export async function createChargeUseCase(
  client: PoolClient,
  raw: unknown
): Promise<{ charge: Charge; inserted: boolean }> {
  const parsed = createChargeBodySchema.safeParse(raw);
  if (!parsed.success) {
    const err = new Error("VALIDATION_ERROR");
    (err as Error & { issues: z.ZodIssue[] }).issues = parsed.error.issues;
    throw err;
  }
  return insertCharge(client, {
    reference: parsed.data.reference,
    idempotencyKey: parsed.data.idempotency_key,
    amount: parsed.data.amount,
    dueDate: parsed.data.due_date,
    provider: parsed.data.provider,
    providerChargeId: parsed.data.provider_charge_id,
    metadata: parsed.data.metadata
  });
}
