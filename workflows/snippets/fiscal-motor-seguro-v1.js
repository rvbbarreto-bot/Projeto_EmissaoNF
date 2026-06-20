/**
 * Mirrors SafeFiscalEngine + TaxEngine for n8n Code node.
 * Keep in sync with src/modules/fiscal-engine.
 */
const tenant = $items('Aplicar Tenant + Contexto', 0, 0)?.[0]?.json || {};
const ref = $items('Preparar Ref NF', 0, 0)?.[0]?.json || {};
const atual = $json || {};
const merge = { ...tenant, ...ref, ...atual };

function str(v, fallback = '') {
  return String(v ?? fallback).trim();
}

function toBool(v, fallback) {
  if (typeof v === 'boolean') return v;
  const s = str(v).toLowerCase();
  if (!s) return fallback;
  if (['1', 'true', 'sim', 'yes', 'y'].includes(s)) return true;
  if (['0', 'false', 'nao', 'no', 'n'].includes(s)) return false;
  return fallback;
}

function toDateISO(dateInput) {
  const fonte = str(dateInput);
  if (!fonte) return new Date().toISOString().slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(fonte)) {
    const [dd, mm, yyyy] = fonte.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(fonte)) return fonte;
  return new Date().toISOString().slice(0, 10);
}

function parseMoney(v) {
  const s = String(v ?? '0').trim();
  if (!s) return 0;
  const normalized = s.replace(/\./g, '').replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function mapPolicy(t) {
  const engineOn = toBool(t.fiscal_engine_enabled, false);
  const forceLegacyFlag = toBool(t.fiscal_force_legacy_only, true);
  const forceLegacyOnly = !engineOn || forceLegacyFlag;
  let rtcDeclarativeEffectiveFrom;
  const raw = t.rtc_declarative_effective_from;
  if (raw != null && str(raw) !== '') {
    const s = raw instanceof Date && !Number.isNaN(raw.getTime())
      ? raw.toISOString().slice(0, 10)
      : str(raw).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) rtcDeclarativeEffectiveFrom = s;
  }
  const cbs = str(t.rtc_cbs_rate);
  const ibs = str(t.rtc_ibs_rate);
  const rtcRates = cbs !== '' && ibs !== '' ? { cbsRate: cbs, ibsRate: ibs } : undefined;
  return {
    tenantId: str(t.tenant_id, 'default'),
    forceLegacyOnly,
    rtcDeclarativeEffectiveFrom,
    rtcRates
  };
}

function resolveMode(competenceDate, policy) {
  if (policy.forceLegacyOnly) return 'legacy_nfse_nacional';
  const from = (policy.rtcDeclarativeEffectiveFrom || '').trim();
  if (!from || competenceDate < from) return 'legacy_nfse_nacional';
  return 'rtc_declarativo_2026';
}

function resolveIntended(competenceDate, policy) {
  const from = (policy.rtcDeclarativeEffectiveFrom || '').trim();
  if (!from || competenceDate < from) return 'legacy_nfse_nacional';
  return 'rtc_declarativo_2026';
}

const ENGINE_VERSION = '1.0.0';

function legacyTrail(tenantId, serviceValue) {
  const now = new Date().toISOString();
  return {
    tenantId,
    engineVersion: ENGINE_VERSION,
    strategyId: 'legacy_nfse_nacional',
    inputSnapshot: { tenantId, competenceDate: merge.data, serviceValue },
    computedAtIso: now,
    lines: [
      {
        code: 'ISSQN_MUN',
        description:
          'ISSQN municipal apuration (legacy NFS-e national model).',
        base: serviceValue,
        rate: null,
        amount: '0',
        nature: 'apuracao_municipal'
      },
      {
        code: 'TOT_TRIB_LEG',
        description:
          'Legacy totTrib-style informatives; not IBS/CBS.',
        base: serviceValue,
        rate: null,
        amount: '0',
        nature: 'informativo'
      }
    ],
    warnings: [
      'Legacy mode: no IBSCBS block. Use rtc_declarativo_2026 when layout NT allows.'
    ]
  };
}

function rtcTrail(tenantId, serviceValue, rates) {
  const now = new Date().toISOString();
  const base = parseMoney(serviceValue);
  const cbsAmt = Math.round(base * Number(rates.cbsRate) * 100) / 100;
  const ibsAmt = Math.round(base * Number(rates.ibsRate) * 100) / 100;
  return {
    tenantId,
    engineVersion: ENGINE_VERSION,
    strategyId: 'rtc_declarativo_2026',
    inputSnapshot: { tenantId, competenceDate: merge.data, serviceValue },
    computedAtIso: now,
    lines: [
      {
        code: 'CBS_DECL',
        description:
          'CBS declarative highlight (calibration; rounding per official NT).',
        base: serviceValue,
        rate: rates.cbsRate,
        amount: cbsAmt.toFixed(2),
        nature: 'declarativo'
      },
      {
        code: 'IBS_DECL',
        description: 'IBS declarative highlight (calibration).',
        base: serviceValue,
        rate: rates.ibsRate,
        amount: ibsAmt.toFixed(2),
        nature: 'declarativo'
      }
    ],
    warnings: [
      'Verify NT 007 / IBSCBS layout and official rounding before production.',
      'Do not add to operation total without tax validation.'
    ]
  };
}

const policy = mapPolicy(merge);
const competenceDate = toDateISO(merge.data);
const serviceValue = parseMoney(merge.valor).toFixed(2);
const inputTenantId = str(merge.tenant_id, policy.tenantId);

if (inputTenantId !== policy.tenantId) {
  throw new Error('FISCAL_TENANT_MISMATCH');
}

let intendedMode = resolveIntended(competenceDate, policy);
let mode = resolveMode(competenceDate, policy);
let fallbackApplied = false;
let fallbackReason;
let errorDetail;
let trail;

if (mode === 'rtc_declarativo_2026' && !policy.rtcRates) {
  mode = 'legacy_nfse_nacional';
  fallbackApplied = true;
  fallbackReason = 'RTC_RATES_MISSING';
  trail = legacyTrail(policy.tenantId, serviceValue);
} else if (mode === 'legacy_nfse_nacional') {
  trail = legacyTrail(policy.tenantId, serviceValue);
  if (policy.forceLegacyOnly && intendedMode === 'rtc_declarativo_2026') {
    fallbackApplied = true;
    fallbackReason = 'FORCE_LEGACY_ONLY';
  }
} else {
  try {
    trail = rtcTrail(policy.tenantId, serviceValue, policy.rtcRates);
  } catch (e) {
    errorDetail = e instanceof Error ? e.message : String(e);
    fallbackApplied = true;
    fallbackReason = 'RTC_ENGINE_EXCEPTION';
    trail = legacyTrail(policy.tenantId, serviceValue);
  }
}

return [
  {
    json: {
      ...merge,
      fiscal_calculo_versao: 'n8n-1.0.0',
      fiscal_resolved_mode: mode,
      fiscal_intended_mode: intendedMode,
      fiscal_fallback_applied: fallbackApplied,
      fiscal_fallback_reason: fallbackReason,
      fiscal_error_detail: errorDetail,
      fiscal_audit_trail: trail,
      fiscal_competence_iso: competenceDate,
      fiscal_service_value_decimal: serviceValue
    }
  }
];
