"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processPendingWebhooksForTenant = processPendingWebhooksForTenant;
const with_tenant_transaction_1 = require("../../../platform/persistence/with-tenant-transaction");
const webhook_inbox_repository_1 = require("../infrastructure/webhook-inbox-repository");
const charge_repository_1 = require("../../billing-core/infrastructure/charge-repository");
const parse_webhook_charge_payload_1 = require("./parse-webhook-charge-payload");
function summarizeIssues(issues) {
    const t = issues.join("; ");
    return t.length > 2000 ? `${t.slice(0, 2000)}…` : t;
}
/**
 * Processa fila `webhook_inbox` do tenant (RLS), atualizando `charges` quando o payload segue o contrato documentado.
 */
async function processPendingWebhooksForTenant(tenantUuid, limit) {
    return (0, with_tenant_transaction_1.withTenantTransaction)(tenantUuid, async (client) => {
        const rows = await (0, webhook_inbox_repository_1.listPendingWebhookInbox)(client, limit);
        let updated = 0;
        let dead = 0;
        let deadParse = 0;
        let deadNotFound = 0;
        let deadIllegal = 0;
        for (const row of rows) {
            const parsed = (0, parse_webhook_charge_payload_1.parseWebhookChargePayload)(row.payload);
            if (!parsed.ok) {
                await (0, webhook_inbox_repository_1.markWebhookInboxDead)(client, row.id, summarizeIssues(parsed.issues));
                dead += 1;
                deadParse += 1;
                continue;
            }
            const outcome = await (0, charge_repository_1.updateChargeCanonicalStatus)(client, {
                canonicalStatus: parsed.value.canonicalStatus,
                reference: parsed.value.reference,
                providerChargeId: parsed.value.providerChargeId
            });
            if (!outcome.ok) {
                if (outcome.reason === "illegal_transition") {
                    await (0, webhook_inbox_repository_1.markWebhookInboxDead)(client, row.id, `ILLEGAL_TRANSITION:${outcome.from ?? "?"}->${outcome.to ?? "?"}`);
                    deadIllegal += 1;
                }
                else {
                    await (0, webhook_inbox_repository_1.markWebhookInboxDead)(client, row.id, "NO_MATCHING_CHARGE");
                    deadNotFound += 1;
                }
                dead += 1;
                continue;
            }
            await (0, webhook_inbox_repository_1.markWebhookInboxProcessed)(client, row.id);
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
