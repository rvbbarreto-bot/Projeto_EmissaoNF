const atual = $json || {};
const tenant = $items('Aplicar Tenant + Contexto', 0, 0)?.[0]?.json || {};
const ref = $items('Preparar Ref NF', 0, 0)?.[0]?.json || {};

const merge = {
  ...tenant,
  ...ref,
  ...atual,
};

const PRE_VALIDADOR_VERSAO = 'v3.3.0';

// =========================
// HELPERS
// =========================
function onlyDigits(v) {
  return String(v ?? '').replace(/\D/g, '');
}

function str(v, fallback = '') {
  return String(v ?? fallback).trim();
}

function toBool(v, fallback = false) {
  if (typeof v === 'boolean') return v;
  const s = str(v).toLowerCase();
  if (!s) return fallback;
  if (['1', 'true', 'sim', 'yes', 'y'].includes(s)) return true;
  if (['0', 'false', 'nao', 'não', 'no', 'n'].includes(s)) return false;
  return fallback;
}

function isValidYMD(yyyy, mm, dd) {
  const y = Number(yyyy);
  const m = Number(mm);
  const d = Number(dd);

  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;

  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function toDateISO(dateInput) {
  const fonte = str(dateInput);

  if (!fonte) {
    throw new Error('data: não informada');
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(fonte)) {
    const [dd, mm, yyyy] = fonte.split('/');
    if (!isValidYMD(yyyy, mm, dd)) {
      throw new Error(`data inválida. Recebido="${fonte}"`);
    }
    return `${yyyy}-${mm}-${dd}`;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(fonte)) {
    const [yyyy, mm, dd] = fonte.split('-');
    if (!isValidYMD(yyyy, mm, dd)) {
      throw new Error(`data inválida. Recebido="${fonte}"`);
    }
    return fonte;
  }

  throw new Error(`data inválida. Formatos aceitos: DD/MM/AAAA ou AAAA-MM-DD. Recebido="${fonte}"`);
}

function parseNumberFlexible(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  let s = str(value);
  if (!s) return NaN;

  s = s.replace(/\s/g, '');

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      // 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,234.56
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    // 1,02
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    // 1.02 ou 102
    s = s.replace(/,/g, '');
  }

  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;

  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function toMoney(value, fieldName) {
  const n = parseNumberFlexible(value);
  if (!Number.isFinite(n)) {
    throw new Error(`${fieldName}: valor inválido. Recebido="${value ?? ''}"`);
  }
  return n;
}

function pushIfFilled(obj, key, value) {
  const isNumber = typeof value === 'number' && Number.isFinite(value);
  const isString = typeof value === 'string' && value.trim() !== '';
  if (isNumber || isString) {
    obj[key] = value;
  }
}

// =========================
// CONTROLES DE COMPORTAMENTO
// =========================
const usarFallbackMunicipioTomadorPelaPrestacao = toBool(
  merge.usar_municipio_prestacao_como_municipio_tomador ??
  merge.fallback_municipio_tomador_pela_prestacao ??
  true,
  true
);

const exigirMunicipioTomadorQuandoHouverEndereco = toBool(
  merge.exigir_municipio_tomador_quando_houver_endereco ??
  false,
  false
);

const enviarImPrestador = toBool(
  merge.enviar_im_prestador_nfse_nacional ??
  merge.enviar_im_prestador ??
  false,
  false
);

// =========================
// NORMALIZAÇÃO DE CAMPOS
// =========================
const erros = [];
const warnings = [];

const cpfCnpjFonte =
  merge.cpf_cnpj ??
  merge.cpfCnpj ??
  merge.documento ??
  merge.documento_tomador ??
  merge.cnpj_tomador ??
  merge.cpf_tomador ??
  '';

const rawDoc = onlyDigits(cpfCnpjFonte);
const cnpjPrestador = onlyDigits(merge.cnpj_prestador);

const codigoMunicipioEmissora = onlyDigits(
  merge.codigo_municipio_emissora ||
  merge.codigo_municipio_prestacao_padrao ||
  ''
);

const codigoMunicipioPrestacao = onlyDigits(
  merge.codigo_municipio_prestacao ||
  merge.codigo_municipio_prestacao_padrao ||
  merge.codigo_municipio_emissora ||
  ''
);

const codigoMunicipioTomadorInformado = onlyDigits(
  merge.tomador_codigo_municipio ||
  merge.codigo_municipio_tomador ||
  merge.tomador_municipio_codigo ||
  ''
);

const codigoTribNacionalIss = onlyDigits(
  merge.codigo_tributacao_nacional_iss ||
  merge.codigo_servico ||
  merge.codigo_tributacao_nacional_iss_padrao ||
  ''
);

// IMPORTANTE:
// NÃO usar codigo_tributario_municipio_padrao como fallback aqui,
// pois no seu ambiente ele está com "01.07.01", que não é cTribMun válido.
const codigoTribMunicipalIssFonte =
  merge.codigo_tributacao_municipal_iss ??
  merge.codigo_tributario_municipio ??
  '';

const codigoTribMunicipalIssDigits = onlyDigits(codigoTribMunicipalIssFonte);
let codigoTribMunicipalIss = '';

if (str(codigoTribMunicipalIssFonte)) {
  if (codigoTribMunicipalIssDigits.length === 3) {
    codigoTribMunicipalIss = codigoTribMunicipalIssDigits;
  } else {
    warnings.push(
      `codigo_tributacao_municipal_iss informado mas inválido; omitido. Recebido="${codigoTribMunicipalIssFonte}"`
    );
  }
}

const valorServico = toMoney(merge.valor, 'valor_servico');
const dataCompetencia = toDateISO(merge.data);
const dataEmissao = `${dataCompetencia}T00:00:00-03:00`;

const codigoOpcaoSimplesNacional = str(
  merge.codigo_opcao_simples_nacional,
  '3'
);

const regimeEspecialTributacao = str(
  merge.regime_especial_tributacao,
  '0'
);

const regimeTributarioSimplesNacional = str(
  merge.regime_tributario_simples_nacional,
  '1'
);

const razaoSocialTomador = str(
  merge.nome_tomador || merge.razao_social_tomador
);

const descricaoServico = str(
  merge.descricao || merge.descricao_servico
);

const emailTomador = str(
  merge.tomador_email || merge.email_tomador
);

const logradouroTomador = str(merge.tomador_logradouro);
const numeroTomador = str(merge.tomador_numero);
const complementoTomador = str(merge.tomador_complemento);
const bairroTomador = str(merge.tomador_bairro);
const ufTomador = str(merge.tomador_uf).toUpperCase();
const cepTomador = onlyDigits(merge.tomador_cep);

const tributacaoIss = str(merge.tributacao_iss, '1');
const tipoRetencaoIss = str(merge.tipo_retencao_iss, '1');

const aliquotaIss = parseNumberFlexible(
  merge.aliquota_iss ??
  merge.aliquota_iss_padrao ??
  '0,05'
);

if (!Number.isFinite(aliquotaIss) || aliquotaIss < 0) {
  erros.push(`aliquota_iss inválida. Recebido="${merge.aliquota_iss ?? merge.aliquota_iss_padrao ?? ''}"`);
}

const valorIssInformado = str(merge.valor_iss);
const valorIss = valorIssInformado !== ''
  ? toMoney(valorIssInformado, 'valor_iss')
  : Number((valorServico * aliquotaIss).toFixed(2));

const percFed = str(merge.percentual_total_tributos_federais, '0.00');
const percEst = str(merge.percentual_total_tributos_estaduais, '0.00');
const percMun = str(merge.percentual_total_tributos_municipais, '0.00');

const codigoNbs = str(merge.codigo_nbs);
const inscricaoMunicipalPrestador = str(merge.inscricao_municipal_prestador);

// =========================
// VALIDAÇÕES
// =========================
if (!str(merge.focus_token)) erros.push('focus_token: não informado');
if (!str(merge.focus_base_url)) erros.push('focus_base_url: não informado');
if (!str(merge.ref_nf)) erros.push('ref_nf: não informado');

if (cnpjPrestador.length !== 14) {
  erros.push(`cnpj_prestador inválido. Recebido="${merge.cnpj_prestador || ''}"`);
}

if (codigoMunicipioEmissora.length !== 7) {
  erros.push(`codigo_municipio_emissora inválido. Recebido="${merge.codigo_municipio_emissora || ''}"`);
}

if (!(rawDoc.length === 11 || rawDoc.length === 14)) {
  erros.push(`cpf/cnpj tomador inválido. Recebido="${cpfCnpjFonte}"`);
}

if (!razaoSocialTomador) erros.push('razao_social_tomador não informada');
if (!descricaoServico) erros.push('descricao_servico não informada');

if (!(valorServico > 0)) {
  erros.push(`valor_servico inválido. Recebido="${merge.valor || ''}"`);
}

if (codigoMunicipioPrestacao.length !== 7) {
  erros.push(`codigo_municipio_prestacao inválido. Recebido="${merge.codigo_municipio_prestacao || ''}"`);
}

if (codigoTribNacionalIss.length !== 6) {
  erros.push(
    `codigo_tributacao_nacional_iss inválido. Recebido="${
      merge.codigo_tributacao_nacional_iss ||
      merge.codigo_servico ||
      merge.codigo_tributacao_nacional_iss_padrao ||
      ''
    }"`
  );
}

if (!['1', '2', '3'].includes(codigoOpcaoSimplesNacional)) {
  erros.push(`codigo_opcao_simples_nacional inválido. Recebido="${codigoOpcaoSimplesNacional}"`);
}

if (!['0', '1', '2', '3', '4', '5', '6', '9'].includes(regimeEspecialTributacao)) {
  erros.push(`regime_especial_tributacao inválido. Recebido="${regimeEspecialTributacao}"`);
}

if (
  codigoOpcaoSimplesNacional === '3' &&
  !['1', '2', '3'].includes(regimeTributarioSimplesNacional)
) {
  erros.push(
    `regime_tributario_simples_nacional obrigatório e inválido para optante ME/EPP. Recebido="${regimeTributarioSimplesNacional}"`
  );
}

if (!['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(tributacaoIss)) {
  erros.push(`tributacao_iss inválido. Recebido="${tributacaoIss}"`);
}

if (!['1', '2'].includes(tipoRetencaoIss)) {
  erros.push(`tipo_retencao_iss inválido. Recebido="${tipoRetencaoIss}"`);
}

if (!(valorIss >= 0)) {
  erros.push(`valor_iss inválido. Recebido="${valorIss}"`);
}

// =========================
// ENDEREÇO DO TOMADOR
// =========================
const temEnderecoTomador =
  !!cepTomador ||
  !!logradouroTomador ||
  !!numeroTomador ||
  !!complementoTomador ||
  !!bairroTomador ||
  !!ufTomador;

let codigoMunicipioTomador = codigoMunicipioTomadorInformado;
let origemMunicipioTomador = '';

if (codigoMunicipioTomadorInformado) {
  origemMunicipioTomador = 'informado';
}

if (codigoMunicipioTomador && codigoMunicipioTomador.length !== 7) {
  warnings.push('tomador_codigo_municipio informado mas inválido; será desconsiderado');
  codigoMunicipioTomador = '';
  origemMunicipioTomador = 'informado_invalido';
}

if (
  !codigoMunicipioTomador &&
  temEnderecoTomador &&
  usarFallbackMunicipioTomadorPelaPrestacao &&
  codigoMunicipioPrestacao.length === 7
) {
  codigoMunicipioTomador = codigoMunicipioPrestacao;
  origemMunicipioTomador = 'fallback_codigo_municipio_prestacao';
  warnings.push(
    'codigo_municipio_tomador ausente; usado codigo_municipio_prestacao como fallback para envio do endereço do tomador.'
  );
}

const temMunicipioTomadorValido = codigoMunicipioTomador.length === 7;

if (!enviarImPrestador && inscricaoMunicipalPrestador) {
  warnings.push('inscricao_municipal_prestador disponível mas omitida por política anti-E0120');
}

if (!temMunicipioTomadorValido && temEnderecoTomador) {
  const msg = 'Endereço do tomador preenchido sem codigo_municipio_tomador válido.';
  if (exigirMunicipioTomadorQuandoHouverEndereco) {
    erros.push(`${msg} Informe o código do município do tomador antes de emitir.`);
  } else {
    warnings.push(`${msg} O endereço será omitido do payload.`);
  }
}

if (erros.length) {
  throw new Error('Pré-validação Focus NFS-e Nacional falhou: ' + erros.join(' | '));
}

// =========================
// PAYLOAD FINAL
// =========================
const payloadFocus = {
  data_emissao: dataEmissao,
  data_competencia: dataCompetencia,
  codigo_municipio_emissora: Number(codigoMunicipioEmissora),
  cnpj_prestador: cnpjPrestador,
  codigo_opcao_simples_nacional: Number(codigoOpcaoSimplesNacional),
  regime_especial_tributacao: Number(regimeEspecialTributacao),
  razao_social_tomador: razaoSocialTomador,
  codigo_municipio_prestacao: Number(codigoMunicipioPrestacao),
  codigo_tributacao_nacional_iss: codigoTribNacionalIss,
  descricao_servico: descricaoServico,
  valor_servico: Number(valorServico.toFixed(2)),
  valor_iss: Number(Number(valorIss).toFixed(2)),
  tributacao_iss: Number(tributacaoIss),
  tipo_retencao_iss: Number(tipoRetencaoIss),
  percentual_total_tributos_federais: percFed,
  percentual_total_tributos_estaduais: percEst,
  percentual_total_tributos_municipais: percMun
};

if (codigoOpcaoSimplesNacional === '3') {
  payloadFocus.regime_tributario_simples_nacional = Number(regimeTributarioSimplesNacional);
}

if (rawDoc.length === 14) payloadFocus.cnpj_tomador = rawDoc;
if (rawDoc.length === 11) payloadFocus.cpf_tomador = rawDoc;

pushIfFilled(payloadFocus, 'email_tomador', emailTomador);

if (temMunicipioTomadorValido) {
  payloadFocus.codigo_municipio_tomador = Number(codigoMunicipioTomador);
  pushIfFilled(payloadFocus, 'cep_tomador', cepTomador);
  pushIfFilled(payloadFocus, 'logradouro_tomador', logradouroTomador);
  pushIfFilled(payloadFocus, 'numero_tomador', numeroTomador);
  pushIfFilled(payloadFocus, 'complemento_tomador', complementoTomador);
  pushIfFilled(payloadFocus, 'bairro_tomador', bairroTomador);
  pushIfFilled(payloadFocus, 'uf_tomador', ufTomador);
}

pushIfFilled(payloadFocus, 'codigo_nbs', codigoNbs);

// só envia se for realmente válido com 3 dígitos
pushIfFilled(payloadFocus, 'codigo_tributacao_municipal_iss', codigoTribMunicipalIss);

if (enviarImPrestador && inscricaoMunicipalPrestador) {
  payloadFocus.inscricao_municipal_prestador = inscricaoMunicipalPrestador;
}

delete payloadFocus.totTrib;
delete payloadFocus.indicador_total_tributacao;

// =========================
// FISCAL (nó "Fiscal | Motor seguro (RTC)" antes deste nó)
// =========================
function buildFiscalMotorDebug(m) {
  const trail = m.fiscal_audit_trail;
  const lines = Array.isArray(trail?.lines) ? trail.lines : [];
  return {
    presente: !!(m.fiscal_calculo_versao || m.fiscal_resolved_mode),
    calculo_versao: m.fiscal_calculo_versao ?? null,
    resolved_mode: m.fiscal_resolved_mode ?? null,
    intended_mode: m.fiscal_intended_mode ?? null,
    fallback_applied: m.fiscal_fallback_applied ?? null,
    fallback_reason: m.fiscal_fallback_reason ?? null,
    error_detail: m.fiscal_error_detail ?? null,
    competence_iso: m.fiscal_competence_iso ?? null,
    service_value_decimal: m.fiscal_service_value_decimal ?? null,
    strategy_id: trail?.strategyId ?? null,
    engine_version: trail?.engineVersion ?? null,
    linhas_resumo: lines.map((l) => ({
      code: l.code,
      amount: l.amount,
      rate: l.rate,
      nature: l.nature
    })),
    audit_warnings: Array.isArray(trail?.warnings) ? trail.warnings : []
  };
}

function buildFiscalDebugParagraph(d) {
  if (!d.presente) {
    return (
      '[Fiscal] Nenhum bloco fiscal no item (esperado após o nó "Fiscal | Motor seguro (RTC)" e colunas migradas em automacao.tenants). ' +
      'Se o fluxo foi alterado, reordene os nós ou confira a execução.'
    );
  }
  const fb = d.fallback_applied
    ? `Fallback aplicado (${d.fallback_reason || 'motivo n/d'}).`
    : 'Sem fallback para esta competência; modo efetivo coerente com a política.';
  const linesHint = d.linhas_resumo.length
    ? ` Destaques: ${d.linhas_resumo.map((x) => `${x.code}=${x.amount}`).join('; ')}.`
    : '';
  const err = d.error_detail ? ` Detalhe erro: ${d.error_detail}.` : '';
  return (
    `[Fiscal ${d.calculo_versao || 'n/d'}] Modo resolvido: ${d.resolved_mode || 'n/d'}; intenção: ${d.intended_mode || 'n/d'}. ` +
    `Competência ${d.competence_iso || 'n/d'}, base R$ ${d.service_value_decimal || 'n/d'}. ${fb}${linesHint}${err}`
  );
}

const fiscalMotorDebug = buildFiscalMotorDebug(merge);

// =========================
// RESUMO E DEBUG
// =========================
const payloadFocusResumo = {
  ref_nf: merge.ref_nf || '',
  tenant: merge.tenant_slug || merge.tenant_id || '',
  versao_pre_validador: PRE_VALIDADOR_VERSAO,
  doc_tomador_tipo: rawDoc.length === 14 ? 'cnpj' : (rawDoc.length === 11 ? 'cpf' : 'invalido'),
  simples_nacional: codigoOpcaoSimplesNacional,
  regime_sn: codigoOpcaoSimplesNacional === '3' ? regimeTributarioSimplesNacional : '',
  regime_especial: regimeEspecialTributacao,
  municipio_emissora: codigoMunicipioEmissora,
  municipio_prestacao: codigoMunicipioPrestacao,
  municipio_tomador: temMunicipioTomadorValido ? codigoMunicipioTomador : '',
  origem_municipio_tomador: origemMunicipioTomador,
  codigo_tributacao: codigoTribNacionalIss,
  valor_servico: Number(valorServico.toFixed(2)),
  valor_iss: Number(Number(valorIss).toFixed(2)),
  envia_im_prestador: enviarImPrestador && !!inscricaoMunicipalPrestador,
  envia_endereco_tomador: temMunicipioTomadorValido && temEnderecoTomador,
  envia_codigo_tributacao_municipal_iss: !!codigoTribMunicipalIss
};

const payloadFocusDebug = {
  meta: {
    versao_pre_validador: PRE_VALIDADOR_VERSAO,
    tenant_id: merge.tenant_id || '',
    tenant_slug: merge.tenant_slug || '',
    ref_nf: merge.ref_nf || '',
    ambiente_nfse: merge.ambiente_nfse || '',
    tipo_emissao_nfse: merge.tipo_emissao_nfse || 'nacional',
    gerado_em: new Date().toISOString()
  },
  fiscal_motor: fiscalMotorDebug,
  fiscal_debug_paragraph: buildFiscalDebugParagraph(fiscalMotorDebug),
  configuracao: {
    usar_fallback_municipio_tomador_pela_prestacao: usarFallbackMunicipioTomadorPelaPrestacao,
    exigir_municipio_tomador_quando_houver_endereco: exigirMunicipioTomadorQuandoHouverEndereco,
    enviar_im_prestador: enviarImPrestador
  },
  origem_campos: {
    codigo_opcao_simples_nacional: merge.codigo_opcao_simples_nacional ? 'tenant/input' : 'default_node',
    regime_tributario_simples_nacional: merge.regime_tributario_simples_nacional ? 'tenant/input' : 'default_node',
    regime_especial_tributacao: merge.regime_especial_tributacao ? 'tenant/input' : 'default_node',
    codigo_tributacao_nacional_iss: merge.codigo_tributacao_nacional_iss
      ? 'codigo_tributacao_nacional_iss'
      : (merge.codigo_servico ? 'codigo_servico_fallback' : 'codigo_tributacao_nacional_iss_padrao'),
    codigo_tributacao_municipal_iss: merge.codigo_tributacao_municipal_iss
      ? 'codigo_tributacao_municipal_iss'
      : (merge.codigo_tributario_municipio ? 'codigo_tributario_municipio' : 'nao_informado_ou_omitido'),
    valor_servico: merge.valor ? 'input_usuario' : 'erro_ou_vazio',
    data_competencia: merge.data ? 'input_usuario' : 'erro_ou_vazio',
    municipio_tomador: origemMunicipioTomador || 'nao_informado'
  },
  entrada_bruta: {
    cpf_cnpj: cpfCnpjFonte,
    valor: merge.valor || '',
    data: merge.data || '',
    tomador_codigo_municipio: merge.tomador_codigo_municipio || merge.codigo_municipio_tomador || '',
    tomador_cep: merge.tomador_cep || '',
    tomador_logradouro: merge.tomador_logradouro || '',
    tomador_numero: merge.tomador_numero || '',
    tomador_complemento: merge.tomador_complemento || '',
    tomador_bairro: merge.tomador_bairro || '',
    tomador_uf: merge.tomador_uf || '',
    tomador_email: merge.tomador_email || merge.email_tomador || '',
    codigo_tributacao_municipal_iss: merge.codigo_tributacao_municipal_iss || '',
    codigo_tributario_municipio: merge.codigo_tributario_municipio || '',
    codigo_tributario_municipio_padrao: merge.codigo_tributario_municipio_padrao || '',
    inscricao_municipal_prestador: merge.inscricao_municipal_prestador || ''
  },
  normalizacao: {
    raw_doc: rawDoc,
    cnpj_prestador: cnpjPrestador,
    codigo_municipio_emissora: codigoMunicipioEmissora,
    codigo_municipio_prestacao: codigoMunicipioPrestacao,
    codigo_municipio_tomador: codigoMunicipioTomador,
    origem_municipio_tomador: origemMunicipioTomador,
    codigo_tributacao_nacional_iss: codigoTribNacionalIss,
    codigo_tributacao_municipal_iss: codigoTribMunicipalIss,
    valor_servico: valorServico,
    valor_iss: valorIss,
    data_competencia: dataCompetencia,
    data_emissao: dataEmissao
  },
  decisoes_payload: {
    usa_cnpj_tomador: rawDoc.length === 14,
    usa_cpf_tomador: rawDoc.length === 11,
    envia_codigo_municipio_tomador: temMunicipioTomadorValido,
    envia_endereco_tomador: temMunicipioTomadorValido && temEnderecoTomador,
    usou_fallback_municipio_tomador: origemMunicipioTomador === 'fallback_codigo_municipio_prestacao',
    omite_endereco_tomador_por_falta_cmun: !temMunicipioTomadorValido && temEnderecoTomador,
    envia_im_prestador: enviarImPrestador && !!inscricaoMunicipalPrestador,
    envia_codigo_nbs: !!codigoNbs,
    envia_codigo_tributacao_municipal_iss: !!codigoTribMunicipalIss,
    envia_regime_tributario_simples_nacional: codigoOpcaoSimplesNacional === '3',
    remove_totTrib: true,
    remove_indicador_total_tributacao: true
  },
  warnings
};

return [
  {
    json: {
      ...merge,
      payload_focus: payloadFocus,
      payload_focus_resumo: payloadFocusResumo,
      payload_focus_debug: payloadFocusDebug
    }
  }
];