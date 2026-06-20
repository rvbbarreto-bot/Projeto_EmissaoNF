import { z } from "zod";
import type { TenantId } from "./types";

/**
 * Política fiscal persistida por tenant (cadastro mestre).
 * Isolamento: cada registro é escopado a um único tenantId.
 */
export const tenantFiscalPolicySchema = z.object({
  tenantId: z.string().min(1),
  /** Rollback imediato: força legado para todos os perfis de competência */
  forceLegacyOnly: z.boolean().default(false),
  /**
   * Data inicial (competência) em que o tenant passa a usar o motor RTC declarativo.
   * Competências estritamente anteriores permanecem legado.
   * Formato YYYY-MM-DD.
   */
  rtcDeclarativeEffectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rtcRates: z
    .object({
      cbsRate: z.string(),
      ibsRate: z.string()
    })
    .optional()
});

export type TenantFiscalPolicy = z.infer<typeof tenantFiscalPolicySchema>;

export function parseTenantFiscalPolicy(raw: unknown): TenantFiscalPolicy {
  return tenantFiscalPolicySchema.parse(raw);
}
