import { withTenantTransaction } from "../../../platform/persistence/with-tenant-transaction";
import {
  listPendingWebhookInbox,
  markWebhookInboxDead,
  markWebhookInboxProcessed
} from "../infrastructure/webhook-inbox-repository";
import { updateChargeCanonicalStatus } from "../../billing-core/infrastructure/charge-repository";
import { parseWebhookChargePayload } from "./parse-webhook-charge-payload";

export type ProcessWebhookInboxResult = {
  scanned: number;
  updated: number;
  dead: number;
  dead_parse: number;
  dead_not_found: number;
  dead_illegal_transition: number;
};

function summarizeIssues(issues: string[]): string {
  const t = issues.join("; ");
  return t.length > 2000 ? `${t.slice(0, 2000)}…` : t;
}

/**
 * Processa fila `webhook_inbox` do tenant (RLS), atualizando `charges` quando o payload segue o contrato documentado.
 */
export async function processPendingWebhooksForTenant(
  tenantUuid: string,
  limit: number
): Promise<ProcessWebhookInboxResult> {
  return withTenantTransaction(tenantUuid, async (client) => {
    const rows = await listPendingWebhookInbox(client, limit);
    let updated = 0;
    let dead = 0;
    let deadParse = 0;
    let deadNotFound = 0;
    let deadIllegal = 0;

    for (const row of rows) {
      const parsed = parseWebhookChargePayload(row.payload);
      if (!parsed.ok) {
        await markWebhookInboxDead(client, row.id, summarizeIssues(parsed.issues));
        dead += 1;
        deadParse += 1;
        continue;
      }

      const outcome = await updateChargeCanonicalStatus(client, {
        canonicalStatus: parsed.value.canonicalStatus,
        reference: parsed.value.reference,
        providerChargeId: parsed.value.providerChargeId
      });

      if (!outcome.ok) {
        if (outcome.reason === "illegal_transition") {
          await markWebhookInboxDead(
            client,
            row.id,
            `ILLEGAL_TRANSITION:${outcome.from ?? "?"}->${outcome.to ?? "?"}`
          );
          deadIllegal += 1;
        } else {
          await markWebhookInboxDead(client, row.id, "NO_MATCHING_CHARGE");
          deadNotFound += 1;
        }
        dead += 1;
        continue;
      }

      await markWebhookInboxProcessed(client, row.id);
      updated += 1;
    }

    return {
      scanned: rows.length,
      updated,
      dead,
      dead_parse: deadParse,
      dead_not_found: deadNotFound,
      dead_illegal_transition: deadIllegal
    };
  });
}
