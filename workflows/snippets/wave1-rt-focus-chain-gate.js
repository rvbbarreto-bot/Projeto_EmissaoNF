/**
 * n8n Code node (cadeia unica) — ANTES do nó Focus.
 *
 * Encadeia em um único nó:
 * 1) Governança Wave1: POST /internal/emission-governance/pre-emit-check
 * 2) Resolve RT:       POST /internal/rt-fiscal/resolve
 * 3) Preview Payload:  POST /internal/rt-fiscal/focus-payload-preview
 *
 * IF recomendado após este nó:
 * {{ $json.governance_ok === true && $json.rt_fiscal_ok === true && $json.focus_payload_preview_ok === true }}
 */
const prev = $json || {};
const baseUrl = String($env.SAAS_CORE_BASE_URL || "").trim().replace(/\/$/, "");
const key = String($env.INTERNAL_AUTOMACAO_KEY || $env.FISCAL_INTERNAL_KEY || "").trim();
const correlationId = String($execution.id || "").trim() || `n8n-${Date.now()}`;

const tenantId = String(prev.tenant_id || prev.id || "").trim();
const cnpjRaw = prev.cpf_cnpj_emitente || prev.prestador_cnpj || prev.cnpj_emitente || prev.emitente_cnpj || "";
const cnpj = String(cnpjRaw).replace(/\D/g, "");

const competencia = String(prev.competencia || prev.data_competencia || prev.competence_date || "").trim();
const municipio = String(prev.municipio_codigo_ibge || prev.ibge_municipio || prev.codigo_municipio_ibge || "").trim();
const codigoServico = String(prev.codigo_servico || prev.service_code || "").trim();
const valorServicoRaw = prev.valor_servico ?? prev.valor_total_servico ?? prev.valor;
const valorServico = Number(valorServicoRaw);

if (!baseUrl || !key) {
  return [
    {
      json: {
        ...prev,
        governance_ok: true,
        governance_skip: "env_saas_missing",
        rt_fiscal_ok: true,
        rt_fiscal_skip: "env_saas_missing",
        focus_payload_preview_ok: false,
        focus_payload_preview_skip: "env_saas_missing",
        cadeia_ok: false,
        mensagem_saida:
          "Variáveis SAAS_CORE_BASE_URL / INTERNAL_AUTOMACAO_KEY ausentes no n8n; cadeia fiscal não executada."
      }
    }
  ];
}

if (!tenantId || cnpj.length !== 14) {
  return [
    {
      json: {
        ...prev,
        governance_ok: false,
        rt_fiscal_ok: false,
        focus_payload_preview_ok: false,
        cadeia_ok: false,
        mensagem_saida:
          "tenant_id e cnpj do emissor (14 dígitos) são obrigatórios para a cadeia de emissão."
      }
    }
  ];
}

const headers = {
  "content-type": "application/json",
  "x-internal-key": key,
  "x-correlation-id": correlationId
};

async function post(url, body) {
  return this.helpers.httpRequest({ method: "POST", url, headers, body, json: true });
}

try {
  // 1) Governança
  const gov = await post.call(this, `${baseUrl}/internal/emission-governance/pre-emit-check`, {
    automacao_tenant_id: tenantId,
    cnpj_emissor: cnpj
  });
  const governanceOk = !!(gov && gov.ok === true);

  if (!governanceOk) {
    return [
      {
        json: {
          ...prev,
          governance_pre_emit: gov,
          governance_ok: false,
          governance_blocked: true,
          rt_fiscal_ok: false,
          focus_payload_preview_ok: false,
          cadeia_ok: false,
          mensagem_saida:
            "Emissão bloqueada na governança: " + String(gov?.detail || "checklist/termos pendente.")
        }
      }
    ];
  }

  // 2) Resolve RT
  if (!competencia || !municipio || !codigoServico) {
    return [
      {
        json: {
          ...prev,
          governance_pre_emit: gov,
          governance_ok: true,
          rt_fiscal_ok: false,
          rt_fiscal_blocked: true,
          focus_payload_preview_ok: false,
          cadeia_ok: false,
          mensagem_saida:
            "Dados insuficientes para resolve RT (competencia, municipio_codigo_ibge, codigo_servico)."
        }
      }
    ];
  }

  const rt = await post.call(this, `${baseUrl}/internal/rt-fiscal/resolve`, {
    automacao_tenant_id: tenantId,
    cnpj,
    competencia,
    municipio_codigo_ibge: municipio,
    codigo_servico: codigoServico
  });
  const rtOk = !!(rt && rt.ok === true);
  if (!rtOk) {
    return [
      {
        json: {
          ...prev,
          governance_pre_emit: gov,
          governance_ok: true,
          rt_fiscal_resolve: rt,
          rt_fiscal_ok: false,
          rt_fiscal_blocked: true,
          focus_payload_preview_ok: false,
          cadeia_ok: false,
          mensagem_saida: "Resolução fiscal RT bloqueada: " + String(rt?.detail || "sem detalhe")
        }
      }
    ];
  }

  // 3) Preview payload Focus v1
  if (!Number.isFinite(valorServico) || valorServico <= 0) {
    return [
      {
        json: {
          ...prev,
          governance_pre_emit: gov,
          governance_ok: true,
          rt_fiscal_resolve: rt,
          rt_fiscal_ok: true,
          focus_payload_preview_ok: false,
          cadeia_ok: false,
          mensagem_saida: "valor_servico inválido para gerar preview do payload Focus."
        }
      }
    ];
  }

  const preview = await post.call(this, `${baseUrl}/internal/rt-fiscal/focus-payload-preview`, {
    automacao_tenant_id: tenantId,
    cnpj_emitente: cnpj,
    competencia,
    municipio_codigo_ibge: municipio,
    codigo_servico: codigoServico,
    valor_servico: valorServico,
    rt_resolve: {
      ok: true,
      aliquota: rt.aliquota,
      retencao: rt.retencao,
      regra_id: rt.regra_id,
      regra_versao: rt.regra_versao,
      catalog_version: rt.catalog_version,
      fiscal_profile_id: rt.fiscal_profile_id
    }
  });

  const previewOk = !!(preview && preview.ok === true);
  return [
    {
      json: {
        ...prev,
        governance_pre_emit: gov,
        governance_ok: true,
        rt_fiscal_resolve: rt,
        rt_fiscal_ok: true,
        focus_payload_preview: preview,
        focus_payload_preview_ok: previewOk,
        focus_payload: preview?.focus_payload || null,
        nt_readiness: preview?.nt_readiness || null,
        cadeia_ok: governanceOk && rtOk && previewOk,
        mensagem_saida: previewOk
          ? prev.mensagem_saida
          : "Falha no preview do payload Focus; revisar campos de entrada."
      }
    }
  ];
} catch (e) {
  const msg = e && e.message ? String(e.message) : String(e);
  return [
    {
      json: {
        ...prev,
        governance_ok: false,
        rt_fiscal_ok: false,
        focus_payload_preview_ok: false,
        cadeia_ok: false,
        mensagem_saida: "Falha técnica na cadeia governança/RT/payload: " + msg
      }
    }
  ];
}
