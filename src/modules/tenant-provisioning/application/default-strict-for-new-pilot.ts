/**
 * RD-01: decisão comercial de default para novos pilotos assistidos.
 * O DEFAULT em PostgreSQL permanece false (ver docs/governance/DECISAO_MODO_ESTRITO.md);
 * o provisionamento deve usar esta função ao inserir `automacao.tenants` para pilotos comerciais assistidos.
 */
export type NewAutomacaoTenantStrictContext = {
  /** Piloto comercial assistido (go-live com acompanhamento Exeq / comitê). */
  commercialPilotAssisted: boolean;
};

export function defaultStrictEmissionForNewAutomacaoTenant(ctx: NewAutomacaoTenantStrictContext): boolean {
  return ctx.commercialPilotAssisted === true;
}
