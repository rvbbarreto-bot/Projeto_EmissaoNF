import type { Request, Response, Router } from "express";
import { asyncHandler } from "../../../../platform/http/async-handler";
import { logFromRequest } from "../../../../platform/logging/structured-log";
import { getPool } from "../../../../platform/persistence/pool";
import {
  applyFiscalProfileStatusUpdate,
  assertValidIbge,
  canTransitionFiscalProfileStatus,
  fetchFiscalProfileById,
  insertFiscalProfileDraft,
  listFiscalProfiles,
  listFiscalEvents,
  listMunicipalTaxRules,
  listNfEmissionLog,
  upsertMunicipalTaxRule,
  updateFiscalEventStatus,
  type FiscalEventWorkflowStatus,
  type FiscalProfileStatus
} from "../../infrastructure/rt-deterministic-admin-repository";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AssertPlatformAdmin = (req: Request, res: Response) => boolean;

function normalizeCnpj(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  return d.length === 14 ? d : null;
}

function parseDateYmd(s: string): string | null {
  const t = String(s ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    return null;
  }
  const d = new Date(`${t}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return t;
}

const STATUSES: FiscalProfileStatus[] = ["RASCUNHO", "EM_VALIDACAO", "APROVADO", "BLOQUEADO"];

function isFiscalProfileStatus(s: string): s is FiscalProfileStatus {
  return (STATUSES as string[]).includes(s);
}

const FISCAL_EVENT_STATUSES: FiscalEventWorkflowStatus[] = ["OPEN", "ACK", "RESOLVED"];

function isFiscalEventWorkflowStatus(s: string): s is FiscalEventWorkflowStatus {
  return (FISCAL_EVENT_STATUSES as string[]).includes(s);
}

/**
 * Rotas admin RT (mig. 014): perfil CNPJ, catálogo municipal, log de emissão.
 * Montadas em `/internal/admin` com o mesmo `assertPlatformAdmin` do restante.
 */
export function mountRtFiscalDeterministicAdminRoutes(
  r: Router,
  assertPlatformAdmin: AssertPlatformAdmin
): void {
  r.get(
    "/rt-fiscal/fiscal-profiles",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const tenantId = String(req.query.tenant_id ?? "").trim();
      if (!UUID_RE.test(tenantId)) {
        res.status(400).json({ error: "invalid_query", message: "tenant_id (UUID) é obrigatório." });
        return;
      }
      const cnpj = normalizeCnpj(String(req.query.cnpj ?? ""));
      const statusQ = String(req.query.status ?? "").trim();
      const status = statusQ && isFiscalProfileStatus(statusQ) ? statusQ : null;
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      try {
        const pool = getPool();
        const profiles = await listFiscalProfiles(pool, {
          tenantId,
          cnpj: cnpj ?? undefined,
          status,
          limit
        });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_LIST_FISCAL_PROFILES",
          message: "Listagem perfis fiscais RT.",
          tenant_id: tenantId,
          payload_redacted: { count: profiles.length }
        });
        res.json({ profiles });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({
            error: "rt_schema_unavailable",
            message: "Tabelas RT (mig. 014) não encontradas."
          });
          return;
        }
        throw e;
      }
    })
  );

  r.post(
    "/rt-fiscal/fiscal-profiles",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const body = req.body as {
        automacao_tenant_id?: string;
        cnpj?: string;
        regime_tributario?: string;
        codigo_servico_padrao?: string;
        municipio_prestacao_padrao?: string;
        catalog_version?: string;
        cnae?: string | null;
        natureza_operacao?: string | null;
      };
      const tenantId = String(body?.automacao_tenant_id ?? "").trim();
      const cnpj = normalizeCnpj(String(body?.cnpj ?? ""));
      const regime = String(body?.regime_tributario ?? "").trim();
      const codServ = String(body?.codigo_servico_padrao ?? "").trim();
      const municipioPadrao = String(body?.municipio_prestacao_padrao ?? "").trim();
      const catalogVersion = String(body?.catalog_version ?? "default").trim() || "default";

      if (!UUID_RE.test(tenantId) || !cnpj || !regime || !codServ) {
        res.status(400).json({
          error: "invalid_body",
          message: "automacao_tenant_id, cnpj, regime_tributario e codigo_servico_padrao são obrigatórios."
        });
        return;
      }
      if (!assertValidIbge(municipioPadrao)) {
        res.status(400).json({
          error: "invalid_body",
          message: "municipio_prestacao_padrao deve ser código IBGE (6 ou 7 dígitos)."
        });
        return;
      }
      try {
        const pool = getPool();
        const profile = await insertFiscalProfileDraft(pool, {
          tenantId,
          cnpj,
          regimeTributario: regime,
          codigoServicoPadrao: codServ,
          municipioPrestacaoPadrao: municipioPadrao,
          catalogVersion,
          cnae: body.cnae ?? null,
          naturezaOperacao: body.natureza_operacao ?? null
        });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_FISCAL_PROFILE_CREATED",
          message: "Perfil fiscal RT criado (RASCUNHO).",
          tenant_id: tenantId,
          payload_redacted: { profile_id: profile.id, versao: profile.versao }
        });
        res.status(201).json({ profile });
      } catch (e: unknown) {
        const err = e as { code?: string; message?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        if (err.code === "23503") {
          res.status(400).json({ error: "tenant_not_found", message: "tenant_id inexistente em automacao.tenants." });
          return;
        }
        throw e;
      }
    })
  );

  r.patch(
    "/rt-fiscal/fiscal-profiles/:profileId",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const profileId = String(req.params.profileId ?? "").trim();
      const body = req.body as {
        automacao_tenant_id?: string;
        status?: string;
        aprovado_por?: string | null;
      };
      const tenantId = String(body?.automacao_tenant_id ?? "").trim();
      const newStatusRaw = String(body?.status ?? "").trim();
      const aprovadoPor = String(body?.aprovado_por ?? "").trim();

      if (!UUID_RE.test(profileId) || !UUID_RE.test(tenantId) || !isFiscalProfileStatus(newStatusRaw)) {
        res.status(400).json({
          error: "invalid_body",
          message: "automacao_tenant_id (UUID), status (RASCUNHO|EM_VALIDACAO|APROVADO|BLOQUEADO) obrigatórios."
        });
        return;
      }
      const newStatus = newStatusRaw;

      try {
        const pool = getPool();
        const current = await fetchFiscalProfileById(pool, tenantId, profileId);
        if (!current) {
          res.status(404).json({ error: "profile_not_found" });
          return;
        }
        if (!canTransitionFiscalProfileStatus(current.status, newStatus)) {
          res.status(409).json({
            error: "invalid_status_transition",
            from: current.status,
            to: newStatus
          });
          return;
        }
        if (newStatus === "APROVADO" && !aprovadoPor) {
          res.status(400).json({
            error: "invalid_body",
            message: "aprovado_por é obrigatório ao definir status APROVADO."
          });
          return;
        }
        const updated = await applyFiscalProfileStatusUpdate(pool, {
          tenantId,
          profileId,
          newStatus,
          aprovadoPor: newStatus === "APROVADO" ? aprovadoPor : null
        });
        if (!updated) {
          res.status(404).json({ error: "profile_not_found" });
          return;
        }
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_FISCAL_PROFILE_STATUS",
          message: "Status perfil fiscal RT atualizado.",
          tenant_id: tenantId,
          payload_redacted: { profile_id: profileId, status: newStatus }
        });
        res.json({ profile: updated });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        throw e;
      }
    })
  );

  r.get(
    "/rt-fiscal/municipal-rules",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const tenantId = String(req.query.tenant_id ?? "").trim();
      const catalogVersion = String(req.query.catalog_version ?? "").trim() || "default";
      const statusQ = String(req.query.status ?? "").trim();
      const status = statusQ === "ATIVO" || statusQ === "INATIVO" ? statusQ : null;
      const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
      if (!UUID_RE.test(tenantId)) {
        res.status(400).json({ error: "invalid_query", message: "tenant_id (UUID) é obrigatório." });
        return;
      }
      try {
        const pool = getPool();
        const rules = await listMunicipalTaxRules(pool, { tenantId, catalogVersion, status, limit });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_LIST_MUNICIPAL_RULES",
          message: "Listagem regras municipais RT.",
          tenant_id: tenantId,
          payload_redacted: { count: rules.length, catalog_version: catalogVersion }
        });
        res.json({ rules });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        throw e;
      }
    })
  );

  r.post(
    "/rt-fiscal/municipal-rules",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const body = req.body as {
        automacao_tenant_id?: string;
        catalog_version?: string;
        municipio_codigo_ibge?: string;
        municipio_nome?: string | null;
        uf?: string | null;
        codigo_servico?: string;
        aliquota_iss?: number;
        retencao_padrao?: boolean;
        regime_aplicavel?: string;
        data_inicio_vigencia?: string;
        data_fim_vigencia?: string | null;
        status?: string;
      };
      const tenantId = String(body?.automacao_tenant_id ?? "").trim();
      const catalogVersion = String(body?.catalog_version ?? "default").trim() || "default";
      const ibge = String(body?.municipio_codigo_ibge ?? "").trim();
      const codServ = String(body?.codigo_servico ?? "").trim();
      const regime = String(body?.regime_aplicavel ?? "").trim();
      const ini = parseDateYmd(String(body?.data_inicio_vigencia ?? ""));
      const fimRaw = body?.data_fim_vigencia;
      const fim =
        fimRaw === null || fimRaw === undefined || String(fimRaw).trim() === ""
          ? null
          : parseDateYmd(String(fimRaw));
      const al = Number(body?.aliquota_iss);
      const ret = body?.retencao_padrao === true;
      const statusRaw = String(body?.status ?? "ATIVO").trim();
      const status = statusRaw === "INATIVO" ? "INATIVO" : "ATIVO";
      const uf = String(body?.uf ?? "").trim();
      const ufOk = uf === "" || /^[A-Za-z]{2}$/.test(uf);

      if (!UUID_RE.test(tenantId) || !assertValidIbge(ibge) || !codServ || !regime || !ini || !ufOk) {
        res.status(400).json({
          error: "invalid_body",
          message:
            "automacao_tenant_id, municipio_codigo_ibge (IBGE), codigo_servico, regime_aplicavel, data_inicio_vigencia (YYYY-MM-DD) obrigatórios; uf com 2 letras se informado."
        });
        return;
      }
      if (fimRaw != null && String(fimRaw).trim() !== "" && fim === null) {
        res.status(400).json({ error: "invalid_body", message: "data_fim_vigencia inválida (use YYYY-MM-DD ou vazio)." });
        return;
      }
      if (!Number.isFinite(al) || al < 0 || al > 0.3) {
        res.status(400).json({
          error: "invalid_body",
          message: "aliquota_iss deve ser número entre 0 e 0.30 (limite físico do BD)."
        });
        return;
      }

      try {
        const pool = getPool();
        const rule = await upsertMunicipalTaxRule(pool, {
          tenantId,
          catalogVersion,
          municipioCodigoIbge: ibge,
          municipioNome: body.municipio_nome ?? null,
          uf: uf === "" ? null : uf.toUpperCase(),
          codigoServico: codServ,
          aliquotaIss: al,
          retencaoPadrao: ret,
          regimeAplicavel: regime,
          dataInicioVigencia: ini,
          dataFimVigencia: fim,
          status
        });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_MUNICIPAL_RULE_UPSERT",
          message: "Regra municipal RT upsert.",
          tenant_id: tenantId,
          payload_redacted: { rule_id: rule.id, versao: rule.versao }
        });
        res.status(200).json({ rule });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        if (err.code === "23503") {
          res.status(400).json({ error: "tenant_not_found", message: "tenant_id inexistente em automacao.tenants." });
          return;
        }
        throw e;
      }
    })
  );

  r.get(
    "/rt-fiscal/nf-emission-log",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const tenantId = String(req.query.tenant_id ?? "").trim();
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      if (!UUID_RE.test(tenantId)) {
        res.status(400).json({ error: "invalid_query", message: "tenant_id (UUID) é obrigatório." });
        return;
      }
      try {
        const pool = getPool();
        const entries = await listNfEmissionLog(pool, { tenantId, limit });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_LIST_NF_EMISSION_LOG",
          message: "Listagem nf_emission_log RT.",
          tenant_id: tenantId,
          payload_redacted: { count: entries.length }
        });
        res.json({ entries });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        throw e;
      }
    })
  );

  r.get(
    "/rt-fiscal/fiscal-events",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const tenantId = String(req.query.tenant_id ?? "").trim();
      const statusQ = String(req.query.status ?? "").trim();
      const status = statusQ && isFiscalEventWorkflowStatus(statusQ) ? statusQ : null;
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      if (!UUID_RE.test(tenantId)) {
        res.status(400).json({ error: "invalid_query", message: "tenant_id (UUID) é obrigatório." });
        return;
      }
      try {
        const pool = getPool();
        const events = await listFiscalEvents(pool, { tenantId, status, limit });
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_LIST_FISCAL_EVENTS",
          message: "Listagem fiscal_event RT.",
          tenant_id: tenantId,
          payload_redacted: { count: events.length }
        });
        res.json({ events });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        throw e;
      }
    })
  );

  r.patch(
    "/rt-fiscal/fiscal-events/:eventId",
    asyncHandler(async (req, res) => {
      if (!assertPlatformAdmin(req, res)) {
        return;
      }
      const eventId = String(req.params.eventId ?? "").trim();
      const body = req.body as { automacao_tenant_id?: string; status?: string };
      const tenantId = String(body?.automacao_tenant_id ?? "").trim();
      const newStatusRaw = String(body?.status ?? "").trim();

      if (!UUID_RE.test(eventId) || !UUID_RE.test(tenantId) || !isFiscalEventWorkflowStatus(newStatusRaw)) {
        res.status(400).json({
          error: "invalid_body",
          message: "automacao_tenant_id (UUID), status (OPEN|ACK|RESOLVED) obrigatórios."
        });
        return;
      }
      const newStatus = newStatusRaw;

      try {
        const pool = getPool();
        const updated = await updateFiscalEventStatus(pool, { tenantId, eventId, newStatus });
        if (!updated) {
          res.status(409).json({
            error: "invalid_fiscal_event_transition",
            message: "Evento inexistente ou transição de status não permitida."
          });
          return;
        }
        logFromRequest(req, {
          level: "info",
          event_code: "RT_ADMIN_FISCAL_EVENT_STATUS",
          message: "Status fiscal_event atualizado.",
          tenant_id: tenantId,
          payload_redacted: { event_id: eventId, status: newStatus }
        });
        res.json({ event: updated });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === "42P01") {
          res.status(503).json({ error: "rt_schema_unavailable", message: "Aplique migração 014." });
          return;
        }
        throw e;
      }
    })
  );
}
