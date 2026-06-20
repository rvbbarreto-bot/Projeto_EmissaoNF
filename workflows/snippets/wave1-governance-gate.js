/**
 * n8n Code node (Wave 1) — coloque ANTES de "Emitir NF Focus".
 * Variáveis de ambiente no n8n: SAAS_CORE_BASE_URL, INTERNAL_AUTOMACAO_KEY ou FISCAL_INTERNAL_KEY
 *
 * Entrada: JSON do fluxo (deve conter tenant_id / id do automacao.tenants e CNPJ do emissor).
 * Saída: mescla governance_pre_emit, governance_ok, governance_blocked (true só quando strict bloqueou checklist/termos).
 * Ramo Focus (C1-03): use IF com `governance_ok === true` — nunca confie só em `!governance_blocked` para erros ok:false+strict:false.
 */
const prev = $json || {};
const baseUrl = String($env.SAAS_CORE_BASE_URL || "")
  .trim()
  .replace(/\/$/, "");
const key = String($env.INTERNAL_AUTOMACAO_KEY || $env.FISCAL_INTERNAL_KEY || "").trim();

const tenantId = String(prev.tenant_id || prev.id || "").trim();
const cnpjRaw =
  prev.cpf_cnpj_emitente ||
  prev.prestador_cnpj ||
  prev.cnpj_emitente ||
  prev.emitente_cnpj ||
  "";
const cnpj = String(cnpjRaw).replace(/\D/g, "");

if (!baseUrl || !key) {
  return [
    {
      json: {
        ...prev,
        governance_ok: true,
        governance_skip: "env_saas_missing",
        governance_pre_emit: null
      }
    }
  ];
}

if (!tenantId || (cnpj.length !== 11 && cnpj.length !== 14)) {
  return [
    {
      json: {
        ...prev,
        governance_ok: false,
        governance_blocked: true,
        governance_pre_emit: {
          ok: false,
          detail: "tenant_id ou cnpj_emissor ausente/ inválido para gate SaaS."
        },
        mensagem_saida:
          "Não foi possível validar a emissão: faltam dados de tenant ou CNPJ do emissor para o controle interno. Contate o suporte."
      }
    }
  ];
}

try {
  const res = await this.helpers.httpRequest({
    method: "POST",
    url: `${baseUrl}/internal/emission-governance/pre-emit-check`,
    headers: {
      "content-type": "application/json",
      "x-internal-key": key,
      "x-correlation-id": String($execution.id || "").trim() || `n8n-${Date.now()}`
    },
    body: {
      automacao_tenant_id: tenantId,
      cnpj_emissor: cnpj
    },
    json: true
  });

  const ok = !!(res && res.ok === true);
  const strictBlock = !!(res && res.ok === false && res.strict === true);

  let mensagem_saida = prev.mensagem_saida;
  if (!ok && res) {
    if (strictBlock && Array.isArray(res.blocked_codes)) {
      const codes = res.blocked_codes.join(", ");
      mensagem_saida =
        "Emissão pausada pelo controle interno (" +
        codes +
        "). Conclua checklist/termos no escritório ou contate o suporte. " +
        String(res.detail || "");
    } else if (Array.isArray(res.blocked_codes) && res.blocked_codes.length > 0) {
      const codes = res.blocked_codes.join(", ");
      mensagem_saida =
        "Não foi possível validar a emissão (" + codes + "). " + String(res.detail || "Contate o suporte.");
    } else if (res.detail) {
      mensagem_saida = String(res.detail);
    } else {
      mensagem_saida = "Não foi possível validar a emissão. Contate o suporte.";
    }
  }

  return [
    {
      json: {
        ...prev,
        governance_pre_emit: res,
        governance_ok: ok,
        governance_blocked: strictBlock,
        mensagem_saida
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
        governance_blocked: true,
        governance_pre_emit: { ok: false, error: "http_gate_exception", detail: msg },
        mensagem_saida:
          "Não foi possível contactar o serviço de governança da emissão. Tente novamente em instantes ou contate o suporte."
      }
    }
  ];
}
