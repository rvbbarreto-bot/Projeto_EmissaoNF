/**
 * n8n Code node — coloque **depois** de `wave1-governance-gate.js` e **antes** do Payload Builder / Focus.
 * Chama `POST /internal/rt-fiscal/resolve` com a mesma chave interna da governança.
 *
 * Entrada (no item JSON): `tenant_id` ou `id` (automacao.tenants), CNPJ do emissor (mesmos aliases do gate Wave1),
 * mais obrigatórios para RT: `competencia` (YYYY-MM-DD), `municipio_codigo_ibge`, `codigo_servico`
 * (podem vir mapeados do item anterior).
 *
 * Saída: `rt_fiscal_ok`, `rt_fiscal_resolve`, `rt_fiscal_blocked` (true quando ok:false com bloqueio de negócio).
 * Ramo Focus: use IF `governance_ok === true && rt_fiscal_ok === true`.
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

const competencia = String(prev.competencia || prev.data_competencia || prev.competence_date || "").trim();
const municipio = String(prev.municipio_codigo_ibge || prev.ibge_municipio || prev.codigo_municipio_ibge || "").trim();
const codigoServico = String(prev.codigo_servico || prev.service_code || "").trim();

if (!baseUrl || !key) {
  return [
    {
      json: {
        ...prev,
        rt_fiscal_ok: true,
        rt_fiscal_skip: "env_saas_missing",
        rt_fiscal_resolve: null,
        rt_fiscal_blocked: false
      }
    }
  ];
}

if (!tenantId || cnpj.length !== 14 || !competencia || !municipio || !codigoServico) {
  return [
    {
      json: {
        ...prev,
        rt_fiscal_ok: false,
        rt_fiscal_blocked: true,
        rt_fiscal_resolve: {
          ok: false,
          detail: "tenant_id, cnpj (14 dígitos), competencia, municipio_codigo_ibge e codigo_servico são obrigatórios para o resolve RT."
        },
        mensagem_saida:
          (prev.mensagem_saida ? prev.mensagem_saida + " " : "") +
          "Dados insuficientes para resolução fiscal determinística (IBGE/serviço/competência)."
      }
    }
  ];
}

try {
  const res = await this.helpers.httpRequest({
    method: "POST",
    url: `${baseUrl}/internal/rt-fiscal/resolve`,
    headers: {
      "content-type": "application/json",
      "x-internal-key": key,
      "x-correlation-id": String($execution.id || "").trim() || `n8n-${Date.now()}`
    },
    body: {
      automacao_tenant_id: tenantId,
      cnpj: cnpj,
      competencia: competencia,
      municipio_codigo_ibge: municipio,
      codigo_servico: codigoServico
    },
    json: true
  });

  const ok = !!(res && res.ok === true);
  const blocked = !!(res && res.ok === false);

  let mensagem_saida = prev.mensagem_saida;
  if (blocked && res && Array.isArray(res.blocked_codes)) {
    mensagem_saida =
      (mensagem_saida ? mensagem_saida + " " : "") +
      "Resolução fiscal RT bloqueada (" +
      res.blocked_codes.join(", ") +
      "). " +
      String(res.detail || "");
  }

  return [
    {
      json: {
        ...prev,
        rt_fiscal_resolve: res,
        rt_fiscal_ok: ok,
        rt_fiscal_blocked: blocked,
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
        rt_fiscal_ok: false,
        rt_fiscal_blocked: true,
        rt_fiscal_resolve: { ok: false, error: "http_rt_resolve_exception", detail: msg },
        mensagem_saida:
          (prev.mensagem_saida ? prev.mensagem_saida + " " : "") +
          "Falha ao contactar o serviço de resolução fiscal RT. Tente novamente ou contate o suporte."
      }
    }
  ];
}
