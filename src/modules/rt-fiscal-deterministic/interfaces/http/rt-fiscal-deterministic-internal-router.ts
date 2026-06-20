import express, { Router } from "express";
import type { Pool } from "pg";
import { asyncHandler } from "../../../../platform/http/async-handler";
import { resolveDeterministicFiscalRule } from "../../application/resolve-deterministic-fiscal-rule";
import {
  fetchActiveMunicipalRules,
  fetchApprovedFiscalProfile,
  insertFiscalEvent,
  insertNfEmissionLog,
  severityForRtBlockedCodes
} from "../../infrastructure/rt-deterministic-repository";
import { getPool } from "../../../../platform/persistence/pool";
import { logFromRequest } from "../../../../platform/logging/structured-log";
import { buildFocusPayloadBrNfseV1 } from "../../application/build-focus-payload-v1";
import { buildNtReadinessV0 } from "../../application/nt-readiness-v0";
import { safeParseFocusPayloadPreviewBody } from "../../application/validate-focus-payload-preview-request";
import { safeParseRtFiscalResolveBody } from "../../application/validate-rt-resolve-request";

function resolveInternalAutomacaoKey(): string | null {
  const a = process.env.INTERNAL_AUTOMACAO_KEY?.trim();
  if (a) {
    return a;
  }
  return process.env.FISCAL_INTERNAL_KEY?.trim() || null;
}

function assertInternalKey(req: express.Request, res: express.Response): boolean {
  const expected = resolveInternalAutomacaoKey();
  if (!expected) {
    res.status(503).json({
      error: "rt_fiscal_internal_disabled",
      message: "Defina INTERNAL_AUTOMACAO_KEY (ou FISCAL_INTERNAL_KEY) para /internal/rt-fiscal."
    });
    return false;
  }
  const sent = String(req.headers["x-internal-key"] ?? "").trim();
  if (sent !== expected) {
    res.status(401).json({ error: "unauthorized" });
    return false;
  }
  return true;
}

function rtFiscalEventsEnabled(): boolean {
  const v = process.env.RT_FISCAL_EVENTS_ENABLED?.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "off") {
    return false;
  }
  return true;
}

async function tryInsertRtBlockedFiscalEvent(
  pool: Pool,
  args: {
    tenantId: string;
    blockedCodes: string[];
    detail: string;
    correlationId: string | null;
    context: Record<string, unknown>;
  }
): Promise<void> {
  if (!rtFiscalEventsEnabled()) {
    return;
  }
  try {
    await insertFiscalEvent(pool, {
      tenantId: args.tenantId,
      tipoEvento: "RT_RESOLVE_BLOCKED",
      severidade: severityForRtBlockedCodes(args.blockedCodes),
      descricao: args.detail.slice(0, 4000),
      metadata: {
        blocked_codes: args.blockedCodes,
        correlation_id: args.correlationId,
        ...args.context
      }
    });
  } catch {
    /* não bloquear resposta HTTP */
  }
}

/**
 * RT determinístico — resolução de regra municipal + log de emissão.
 * Autenticação: mesmo padrão de `/internal/emission-governance` (x-internal-key).
 */
export function createRtFiscalDeterministicInternalRouter(): Router {
  const r = Router();
  r.use(express.json({ limit: "128kb" }));

  r.post("/resolve", asyncHandler(async (req, res) => {
    if (!assertInternalKey(req, res)) {
      return;
    }

    const validated = safeParseRtFiscalResolveBody(req.body);
    if (!validated.ok) {
      logFromRequest(req, {
        level: "warn",
        event_code: "RT_FISCAL_RESOLVE_VALIDATION_FAILED",
        message: "Corpo inválido no resolve RT (Fase 2).",
        payload_redacted: { issue_count: validated.issues.length, codes: validated.issues.map((x) => x.code) }
      });
      res.status(400).json({
        ok: false,
        error: "validation_failed",
        blocked_codes: ["RT_VALIDATION_FAILED"],
        validation_issues: validated.issues,
        detail: "Payload não passou na validação estrutural; ver validation_issues."
      });
      return;
    }

    const { automacao_tenant_id: tenantId, cnpj, competencia, municipio_codigo_ibge: municipio, codigo_servico: codigoServico } =
      validated.data;

    const payloadRedacted = {
      automacao_tenant_id: tenantId,
      cnpj: "***" + cnpj.slice(-4),
      competencia,
      municipio_codigo_ibge: municipio,
      codigo_servico: codigoServico
    };

    const pool = getPool();
    let profile: Awaited<ReturnType<typeof fetchApprovedFiscalProfile>> = null;

    try {
      profile = await fetchApprovedFiscalProfile(pool, tenantId, cnpj);
    } catch (e: unknown) {
      const err = e as { code?: string };
      if (err.code === "42P01") {
        res.status(503).json({
          error: "rt_schema_unavailable",
          message: "Tabelas RT não encontradas (aplique migração 014)."
        });
        return;
      }
      throw e;
    }

    const writeLog = async (args: {
      ok: boolean;
      aliquota: number | null;
      regraId: string | null;
      regraVersao: number | null;
      fiscalProfileId: string | null;
      status: "SUCESSO" | "ERRO" | "BLOQUEADO";
      mensagem: string;
      extra?: Record<string, unknown>;
    }) => {
      try {
        await insertNfEmissionLog(pool, {
          tenantId,
          cnpj,
          municipioCodigoIbge: municipio,
          codigoServico: codigoServico,
          aliquotaAplicada: args.aliquota,
          regraId: args.regraId,
          regraVersao: args.regraVersao,
          fiscalProfileId: args.fiscalProfileId,
          payloadEnviado: { ...payloadRedacted, ...args.extra },
          status: args.status,
          mensagemRetorno: args.mensagem,
          correlationId: req.correlationId ?? null
        });
      } catch {
        /* não falhar a resposta HTTP por falha de log */
      }
    };

    if (!profile) {
      await writeLog({
        ok: false,
        aliquota: null,
        regraId: null,
        regraVersao: null,
        fiscalProfileId: null,
        status: "BLOQUEADO",
        mensagem: "Nenhum fiscal_profile APROVADO para este tenant e CNPJ.",
        extra: { blocked_codes: ["FISCAL_PROFILE_NOT_FOUND"] }
      });
      logFromRequest(req, {
        level: "warn",
        event_code: "RT_FISCAL_RESOLVE_BLOCKED",
        message: "Resolução RT bloqueada — perfil inexistente ou não aprovado.",
        tenant_id: tenantId,
        payload_redacted: { reason: "no_approved_profile" }
      });
      await tryInsertRtBlockedFiscalEvent(pool, {
        tenantId,
        blockedCodes: ["FISCAL_PROFILE_NOT_FOUND"],
        detail: "Nenhum fiscal_profile APROVADO para este tenant e CNPJ.",
        correlationId: req.correlationId ?? null,
        context: { municipio_codigo_ibge: municipio, codigo_servico: codigoServico, competencia }
      });
      res.status(200).json({
        ok: false,
        blocked_codes: ["FISCAL_PROFILE_NOT_FOUND"],
        detail: "Nenhum fiscal_profile APROVADO para este tenant e CNPJ."
      });
      return;
    }

    let rules: Awaited<ReturnType<typeof fetchActiveMunicipalRules>> = [];
    try {
      rules = await fetchActiveMunicipalRules(pool, tenantId, profile.catalog_version);
    } catch (e: unknown) {
      const err = e as { code?: string };
      if (err.code === "42P01") {
        res.status(503).json({
          error: "rt_schema_unavailable",
          message: "Tabelas RT não encontradas (aplique migração 014)."
        });
        return;
      }
      throw e;
    }

    const out = resolveDeterministicFiscalRule(
      {
        status: profile.status,
        catalog_version: profile.catalog_version,
        regime_tributario: profile.regime_tributario
      },
      rules,
      {
        competence_date: competencia,
        municipio_codigo_ibge: municipio,
        codigo_servico: codigoServico
      }
    );

    if (!out.ok) {
      await writeLog({
        ok: false,
        aliquota: null,
        regraId: null,
        regraVersao: null,
        fiscalProfileId: profile.id,
        status: "BLOQUEADO",
        mensagem: out.detail,
        extra: { blocked_codes: out.blocked_codes }
      });
      logFromRequest(req, {
        level: "warn",
        event_code: "RT_FISCAL_RESOLVE_BLOCKED",
        message: "Resolução RT bloqueada — regra ou perfil.",
        tenant_id: tenantId,
        payload_redacted: { blocked_codes: out.blocked_codes }
      });
      await tryInsertRtBlockedFiscalEvent(pool, {
        tenantId,
        blockedCodes: out.blocked_codes,
        detail: out.detail,
        correlationId: req.correlationId ?? null,
        context: {
          fiscal_profile_id: profile.id,
          municipio_codigo_ibge: municipio,
          codigo_servico: codigoServico,
          competencia
        }
      });
      res.status(200).json({
        ok: false,
        blocked_codes: out.blocked_codes,
        detail: out.detail,
        fiscal_profile_id: profile.id
      });
      return;
    }

    await writeLog({
      ok: true,
      aliquota: out.aliquota,
      regraId: out.regra_id,
      regraVersao: out.regra_versao,
      fiscalProfileId: profile.id,
      status: "SUCESSO",
      mensagem: "Regra determinística resolvida.",
      extra: {
        retencao: out.retencao,
        catalog_version: out.catalog_version
      }
    });

    logFromRequest(req, {
      level: "info",
      event_code: "RT_FISCAL_RESOLVE_OK",
      message: "Resolução RT OK.",
      tenant_id: tenantId,
      payload_redacted: { regra_id: out.regra_id, aliquota: out.aliquota }
    });

    res.status(200).json({
      ok: true,
      aliquota: out.aliquota,
      retencao: out.retencao,
      regra_id: out.regra_id,
      regra_versao: out.regra_versao,
      catalog_version: out.catalog_version,
      fiscal_profile_id: profile.id,
      /** ISS = valor_servico × aliquota (apenas na camada de emissão que tiver o valor). */
      formula: "ISS = valor_servico * aliquota"
    });
  }));

  /**
   * Payload Builder v1 — preview determinístico (sem chamar Focus).
   * Use o JSON `rt_fiscal_resolve` de sucesso + `valor_servico` do item n8n.
   */
  r.post(
    "/focus-payload-preview",
    asyncHandler(async (req, res) => {
      if (!assertInternalKey(req, res)) {
        return;
      }
      const parsed = safeParseFocusPayloadPreviewBody(req.body);
      if (!parsed.ok) {
        logFromRequest(req, {
          level: "warn",
          event_code: "RT_FISCAL_FOCUS_PAYLOAD_PREVIEW_VALIDATION_FAILED",
          message: "Corpo inválido no preview do payload Focus (builder v1).",
          payload_redacted: { issue_count: parsed.issues.length, codes: parsed.issues.map((x) => x.code) }
        });
        res.status(400).json({
          ok: false,
          error: "validation_failed",
          blocked_codes: ["RT_VALIDATION_FAILED"],
          validation_issues: parsed.issues,
          detail: "Payload não passou na validação do builder v1."
        });
        return;
      }
      const d = parsed.data;
      const focus_payload = buildFocusPayloadBrNfseV1({
        automacao_tenant_id: d.automacao_tenant_id.trim(),
        cnpj_emitente: d.cnpj_emitente.replace(/\D/g, ""),
        competencia: d.competencia.trim(),
        municipio_codigo_ibge: d.municipio_codigo_ibge.trim(),
        codigo_servico: d.codigo_servico.trim(),
        valor_servico: d.valor_servico,
        rt_resolve: {
          aliquota: d.rt_resolve.aliquota,
          retencao: d.rt_resolve.retencao,
          regra_id: d.rt_resolve.regra_id,
          regra_versao: d.rt_resolve.regra_versao,
          catalog_version: d.rt_resolve.catalog_version.trim(),
          fiscal_profile_id: d.rt_resolve.fiscal_profile_id
        }
      });
      logFromRequest(req, {
        level: "info",
        event_code: "RT_FISCAL_FOCUS_PAYLOAD_PREVIEW_OK",
        message: "Preview payload Focus v1 gerado.",
        tenant_id: d.automacao_tenant_id.trim(),
        payload_redacted: { payload_version: focus_payload.payload_version }
      });
      res.status(200).json({
        ok: true,
        focus_payload,
        /** F1b: lacunas NT explícitas — fora do JSON enviado ao Focus para não poluir o contrato v1. */
        nt_readiness: buildNtReadinessV0()
      });
    })
  );

  return r;
}
