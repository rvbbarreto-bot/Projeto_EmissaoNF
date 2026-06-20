import { defaultStrictEmissionForNewAutomacaoTenant } from "./default-strict-for-new-pilot";

export type ProvisionMockRequestBody = {
  commercial_pilot_assisted?: boolean;
};

export function resolveCommercialPilotAssisted(body: unknown): boolean {
  if (!body || typeof body !== "object") {
    return false;
  }
  return (body as ProvisionMockRequestBody).commercial_pilot_assisted === true;
}

export function buildProvisionMockPayload(opts: {
  tenantId: string | undefined;
  commercialPilotAssisted: boolean;
}): Record<string, unknown> {
  const now = new Date().toISOString();
  const strictDefault = defaultStrictEmissionForNewAutomacaoTenant({
    commercialPilotAssisted: opts.commercialPilotAssisted
  });
  return {
    message:
      "Provisionamento mock criado. Substituir por use case real + persistencia; strict_emission_enabled_default reflete RD-01.",
    tenant_id: opts.tenantId,
    created_at: now,
    strict_emission_enabled_default: strictDefault,
    resources: {
      plan: "starter",
      limits: {
        monthly_charges: 1000,
        users: 5
      }
    }
  };
}
