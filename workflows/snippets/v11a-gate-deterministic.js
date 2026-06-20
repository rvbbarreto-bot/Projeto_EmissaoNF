/**
 * n8n Code node: V11A | Gate fiscal determinístico
 * Entrada: saída de "Preparar Ref NF" (deve conter ref_nf + campos merge do fluxo + tenant em Aplicar Tenant).
 * Regras por tenant_segment: generico | corretora_seguros | servico_ti
 */
const d = $json || {};
const tenant = $items("Aplicar Tenant + Contexto", 0, 0)?.[0]?.json || {};

const seg = String(d.tenant_segment || tenant.tenant_segment || "generico").toLowerCase();

function onlyDigits(s) {
  return String(s ?? "").replace(/\D/g, "");
}
function str(v) {
  return String(v ?? "").trim();
}

function parseMoney(v) {
  const s = str(v);
  if (!s) return NaN;
  let x = s.replace(/\s/g, "");
  const hasComma = x.includes(",");
  const hasDot = x.includes(".");
  if (hasComma && hasDot) {
    x = x.lastIndexOf(",") > x.lastIndexOf(".") ? x.replace(/\./g, "").replace(",", ".") : x.replace(/,/g, "");
  } else if (hasComma) {
    x = x.replace(/\./g, "").replace(",", ".");
  }
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}

const erros = [];

const tenantId = str(d.tenant_id || tenant.tenant_id);
if (!tenantId) erros.push("tenant_id ausente");

if (!["generico", "corretora_seguros", "servico_ti"].includes(seg)) {
  erros.push("tenant_segment invalido");
}

const cnpjPrest = onlyDigits(d.cnpj_prestador || tenant.cnpj_prestador);
if (cnpjPrest.length !== 14) {
  erros.push("cnpj_prestador invalido (14 digitos)");
}

const docTom = onlyDigits(d.cpf_cnpj);
if (!(docTom.length === 11 || docTom.length === 14)) {
  erros.push("cpf_cnpj_tomador invalido");
}

if (!str(d.nome_tomador)) {
  erros.push("nome_tomador ausente");
}

const munPrest = onlyDigits(
  d.codigo_municipio_prestacao || d.codigo_municipio_prestacao_padrao || tenant.codigo_municipio_prestacao_padrao
);
if (munPrest.length !== 7) {
  erros.push("codigo_municipio_prestacao invalido (7 digitos IBGE)");
}

const tribNac = onlyDigits(
  d.codigo_servico || d.codigo_tributacao_nacional_iss || d.codigo_tributacao_nacional_iss_padrao || tenant.codigo_tributacao_nacional_iss_padrao
);
if (tribNac.length !== 6) {
  erros.push("codigo_tributacao_nacional_iss invalido (6 digitos)");
}

if (!str(d.descricao)) {
  erros.push("descricao_servico ausente");
}

const valor = parseMoney(d.valor);
if (!Number.isFinite(valor) || valor <= 0) {
  erros.push("valor_servicos deve ser > 0");
}

if (!str(d.data)) {
  erros.push("data_competencia ausente");
}

const munTom = onlyDigits(d.tomador_codigo_municipio);
let codigoNbsOut = str(d.codigo_nbs);

const hasEndereco = !!(
  d.tomador_cep ||
  d.tomador_logradouro ||
  d.tomador_numero ||
  d.tomador_bairro ||
  d.tomador_uf
);

if (seg === "corretora_seguros") {
  if (munTom.length !== 7) {
    erros.push("corretora: codigo_municipio_tomador obrigatorio (7 digitos)");
  }
  const strict =
    tenant.fiscal_corretora_strict === true || String(tenant.fiscal_corretora_strict).toLowerCase() === "true";
  const perfil = String(tenant.fiscal_corretora_perfil_padrao || "livre").toLowerCase();
  if (strict) {
    if (perfil === "seguradora" && docTom.length !== 14) {
      erros.push('corretora strict perfil "seguradora": CNPJ tomador obrigatorio');
    }
    if (perfil === "segurado" && docTom.length !== 11) {
      erros.push('corretora strict perfil "segurado": CPF tomador obrigatorio');
    }
  }
  if (!codigoNbsOut && tenant.fiscal_corretora_codigo_nbs_padrao) {
    codigoNbsOut = str(tenant.fiscal_corretora_codigo_nbs_padrao);
  }
  if (strict && !codigoNbsOut) {
    erros.push("corretora strict: codigo_nbs obrigatorio (informe ou fiscal_corretora_codigo_nbs_padrao no tenant)");
  }
}

if (seg === "servico_ti") {
  if (hasEndereco && munTom.length !== 7) {
    erros.push("servico_ti: com endereco do tomador, informe codigo_municipio_tomador (7 digitos)");
  }
}

if (seg === "generico") {
  if (hasEndereco && munTom.length !== 7) {
    erros.push("generico: com endereco do tomador, informe codigo_municipio_tomador (7 digitos)");
  }
}

const ok = erros.length === 0;
const motivo = erros.join(" | ");
const motivoSql = motivo.replace(/'/g, "''").slice(0, 4000);

const lista = erros.map((e) => "* " + e).join(String.fromCharCode(10));
const msg = ok
  ? ""
  : "Nao foi possivel emitir (validacao fiscal V11A):" +
    String.fromCharCode(10) +
    String.fromCharCode(10) +
    lista +
    String.fromCharCode(10) +
    String.fromCharCode(10) +
    "Ajuste os dados ou contate o escritorio.";

return [
  {
    json: {
      ...d,
      tenant_segment_resolvido: seg,
      codigo_nbs: codigoNbsOut || d.codigo_nbs,
      v11a_gate_ok: ok,
      v11a_gate_erros: erros,
      v11a_motivo_bloqueio: motivo,
      v11a_motivo_sql_safe: motivoSql,
      mensagem_saida: msg
    }
  }
];
