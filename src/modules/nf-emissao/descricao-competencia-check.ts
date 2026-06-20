/**
 * Coerência descrição do serviço × competência (mês/ano).
 * Padrões conservadores ("em março", "março/2026") para evitar falso positivo em endereços.
 *
 * Manter alinhado com o Code node "V12 | Descrição x Competência" no workflow n8n Emissor_NF_V12.
 */

export type DescricaoCompetenciaPolicy = "off" | "warn" | "block";

export interface CompetenceParts {
  month: number;
  year: number;
}

export interface DescricaoCompetenciaResult {
  ok: boolean;
  conflict: boolean;
  competenceLabel: string;
  reasons: string[];
}

const MONTH_WORD_TO_NUM: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  março: 3,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12
};

const MONTH_ALT = Object.keys(MONTH_WORD_TO_NUM).join("|");

export function parseCompetenceMonthYear(dataStr: string): CompetenceParts | null {
  const s = String(dataStr ?? "").trim();
  if (!s) return null;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split("/").map((x) => Number(x));
    if (!Number.isFinite(mm) || !Number.isFinite(yyyy) || mm < 1 || mm > 12) return null;
    return { month: mm, year: yyyy };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m] = s.split("-").map((x) => Number(x));
    if (!Number.isFinite(m) || !Number.isFinite(y) || m < 1 || m > 12) return null;
    return { month: m, year: y };
  }
  return null;
}

function monthFromMatch(word: string): number | null {
  return MONTH_WORD_TO_NUM[word.toLowerCase()] ?? null;
}

/** "em março", "em março de 2026" */
const RE_EM_MES = new RegExp(`\\bem\\s+(${MONTH_ALT})(?:\\s+de\\s*)?(20\\d{2})?\\b`, "gi");

/** "março/2026" */
const RE_MES_ANO = new RegExp(`\\b(${MONTH_ALT})\\s*/\\s*(20\\d{2})\\b`, "gi");

export function analyzeDescricaoVsCompetencia(
  descricao: string,
  dataCompetencia: string
): { conflict: boolean; reasons: string[]; competence: CompetenceParts | null } {
  const reasons: string[] = [];
  const comp = parseCompetenceMonthYear(dataCompetencia);
  if (!comp) {
    return { conflict: false, reasons: [], competence: null };
  }

  const text = String(descricao ?? "");

  let m: RegExpExecArray | null;
  const reEm = new RegExp(RE_EM_MES.source, "gi");
  while ((m = reEm.exec(text)) !== null) {
    const mon = monthFromMatch(m[1]);
    const yr = m[2] ? Number(m[2]) : null;
    if (mon != null && mon !== comp.month) {
      reasons.push(
        `Texto cita "em ${m[1]}" e a competência é ${String(comp.month).padStart(2, "0")}/${comp.year}.`
      );
    }
    if (yr != null && Number.isFinite(yr) && yr !== comp.year) {
      reasons.push(`Texto cita ano ${yr} após mês e a competência é ${comp.year}.`);
    }
  }

  const reSlash = new RegExp(RE_MES_ANO.source, "gi");
  while ((m = reSlash.exec(text)) !== null) {
    const mon = monthFromMatch(m[1]);
    const yr = Number(m[2]);
    if (mon != null && mon !== comp.month) {
      reasons.push(
        `Texto cita "${m[1]}/${m[2]}" e a competência é ${String(comp.month).padStart(2, "0")}/${comp.year}.`
      );
    }
    if (Number.isFinite(yr) && yr !== comp.year) {
      reasons.push(`Texto cita ano ${yr} em mês/ano e a competência é ${comp.year}.`);
    }
  }

  const unique = [...new Set(reasons)];
  return { conflict: unique.length > 0, reasons: unique, competence: comp };
}

export function checkDescricaoCompetencia(
  descricao: string,
  dataCompetencia: string,
  policy: DescricaoCompetenciaPolicy
): DescricaoCompetenciaResult {
  if (policy === "off") {
    return { ok: true, conflict: false, competenceLabel: "", reasons: [] };
  }

  const { conflict, reasons, competence } = analyzeDescricaoVsCompetencia(descricao, dataCompetencia);
  const competenceLabel = competence
    ? `${String(competence.month).padStart(2, "0")}/${competence.year}`
    : "";

  if (!conflict) {
    return { ok: true, conflict: false, competenceLabel, reasons: [] };
  }

  if (policy === "warn") {
    return { ok: true, conflict: true, competenceLabel, reasons };
  }

  return { ok: false, conflict: true, competenceLabel, reasons };
}

export function normalizeDescricaoCompetenciaPolicy(raw: string | undefined | null): DescricaoCompetenciaPolicy {
  const s = String(raw ?? "off")
    .trim()
    .toLowerCase();
  if (s === "warn" || s === "block" || s === "off") return s;
  return "off";
}
