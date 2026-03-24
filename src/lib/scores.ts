/**
 * @file scores.ts
 * @description Calcul du score de maturité organisationnelle et des facteurs
 *   d'ajustement PMI/PMBOK utilisés dans l'estimation paramétrique.
 *   Le score (0–100) est dérivé des réponses au diagnostic en 10 questions
 *   réparties en trois domaines : gouvernance, données et sécurité.
 *   Le facteur de maturité `mf` (0.7 | 1.0 | 1.5) module les durées des tâches.
 * @module complyo/lib
 * @author Christine Njall
 * @version 1.0.0
 * @see {@link calcul.ts} pour l'utilisation des facteurs dans `tCost`
 */

// ════════════════════════════════════════════
// Calcul du score de maturité et facteurs PMI PMBOK
// ════════════════════════════════════════════

export type DiagAnswers = (0 | 5 | 10 | null)[]

// Domain definitions — questions are 0-indexed
export const DOMAIN_DEFS = {
  gouvernance: { label: 'Gouvernance', questions: [0, 1, 6, 9] },
  donnees:     { label: 'Données',     questions: [2, 3, 4, 7] },
  securite:    { label: 'Sécurité',    questions: [5, 8] },
} as const

export interface DomainScore {
  score: number           // 0–100
  label: string
  questions: readonly number[]
  answered: number
  total: number
}

export interface ScoreResult {
  score: number
  mf: number              // maturity factor (backward compat)
  mfacteur: number        // alias for mf
  answered: number
  level: 'Faible' | 'Modéré' | 'Élevé'  // backward compat
  niveau: 'FAIBLE' | 'PARTIEL' | 'AVANCÉ' // display label
  levelColor: 'red' | 'amber' | 'green'
  conformes: number       // answers === 10
  partiels: number        // answers === 5
  nonConformes: number    // answers === 0 or null
  domaines: {
    gouvernance: DomainScore
    donnees: DomainScore
    securite: DomainScore
  }
}

function calcDomainScore(diag: DiagAnswers, def: { label: string; questions: readonly number[] }): DomainScore {
  const answered = def.questions.filter(q => diag[q] !== null).length
  const sum = def.questions.reduce<number>((acc, q) => acc + (diag[q] ?? 0), 0)
  const score = answered === 0 ? 0 : Math.round((sum / (answered * 10)) * 100)
  return { score, label: def.label, questions: def.questions, answered, total: def.questions.length }
}

/**
 * Calcule le score de maturité organisationnelle à partir des réponses
 * au diagnostic en 10 questions (valeurs : `0` non-conforme, `5` partiel,
 * `10` conforme, `null` non répondu).
 *
 * Formule : `score = Σ(réponses non-nulles)` — max 100 pts.
 * Seuils de maturité et facteur `mf` :
 * - score ≥ 70 → `AVANCÉ` → `mf = 0.7` (durées réduites de 30 %)
 * - score ≥ 40 → `PARTIEL` → `mf = 1.0` (durées nominales)
 * - score < 40  → `FAIBLE`  → `mf = 1.5` (durées majorées de 50 %)
 *
 * @param diag - Tableau de 10 réponses indexées 0–9
 * @returns {@link ScoreResult} avec score global, niveau de maturité,
 *   facteur `mf`, décompte par type de réponse et scores par domaine
 * @example
 * const result = computeScore([10, 5, 0, 10, null, 5, 10, 0, 5, 10])
 * // result.score → 55, result.niveau → 'PARTIEL', result.mf → 1.0
 */
export function computeScore(diag: DiagAnswers): ScoreResult {
  const answered = diag.filter(v => v !== null).length
  const conformes = diag.filter(v => v === 10).length
  const partiels = diag.filter(v => v === 5).length
  const nonConformes = diag.filter(v => v === 0 || v === null).length

  const domaines = {
    gouvernance: calcDomainScore(diag, DOMAIN_DEFS.gouvernance),
    donnees:     calcDomainScore(diag, DOMAIN_DEFS.donnees),
    securite:    calcDomainScore(diag, DOMAIN_DEFS.securite),
  }

  if (answered === 0) {
    return {
      score: 0, mf: 1.0, mfacteur: 1.0, answered: 0,
      level: 'Faible', niveau: 'FAIBLE', levelColor: 'red',
      conformes: 0, partiels: 0, nonConformes: 10,
      domaines,
    }
  }

  const sum = diag.filter((v): v is 0 | 5 | 10 => v !== null).reduce<number>((a, v) => a + v, 0)
  // 10 questions × 10 pts max = 100 — score = sum direct
  const score = sum
  const mf = score >= 70 ? 0.7 : score >= 40 ? 1.0 : 1.5
  const level = score >= 70 ? 'Élevé' : score >= 40 ? 'Modéré' : 'Faible'
  const niveau = score >= 70 ? 'AVANCÉ' : score >= 40 ? 'PARTIEL' : 'FAIBLE'
  const levelColor = score >= 70 ? 'green' : score >= 40 ? 'amber' : 'red'

  return { score, mf, mfacteur: mf, answered, level, niveau, levelColor, conformes, partiels, nonConformes, domaines }
}

export interface Factors {
  sf: number
  cf: number
  mf: number
}

/**
 * Calcule les trois facteurs d'ajustement paramétriques `{ sf, cf, mf }`
 * utilisés dans la formule de durée de {@link tCost}.
 *
 * - **sf** (Size Factor) — combine la taille de l'organisation et les
 *   transferts de données transfrontaliers :
 *   `sf = sfMap[emp] × tfMap[trans]`
 *   - Petite org (≤ 50 emp) : 0.8 × multiplicateur territorial
 *   - Moyenne (51–250) : 1.0 × multiplicateur territorial
 *   - Grande (> 250) : 1.5 × multiplicateur territorial
 * - **cf** (Complexity Factor) — complexité de l'environnement TI :
 *   `simple=0.8`, `modere=1.0`, `complexe=1.3`, `critique=1.5`
 * - **mf** (Maturity Factor) — passé directement depuis {@link computeScore}
 *
 * @param emp - Tranche d'effectif (ex. `'51-250'`)
 * @param it - Complexité TI (`'simple'` | `'modere'` | `'complexe'` | `'critique'`)
 * @param trans - Portée des transferts (`'non'` | `'canada'` | `'usa'` | `'international'`)
 * @param mf - Facteur de maturité calculé par {@link computeScore}
 * @returns `{ sf, cf, mf }` — les trois facteurs à passer à {@link buildOptimalPlan}
 * @example
 * const fac = getFactors('51-250', 'complexe', 'usa', 1.0)
 * // fac → { sf: 1.2, cf: 1.3, mf: 1.0 }
 */
export function getFactors(
  emp: string,
  it: string,
  trans: string,
  mf: number
): Factors {
  const sfMap: Record<string, number> = {
    '1-10': 0.8, '11-50': 0.8,
    '51-250': 1.0,
    '251-1000': 1.5, '1001-5000': 1.5, '5000+': 1.5,
  }
  const cfMap: Record<string, number> = {
    simple: 0.8, modere: 1.0, complexe: 1.3, critique: 1.5,
  }
  const tfMap: Record<string, number> = {
    non: 1.0, canada: 1.1, usa: 1.2, international: 1.3,
  }
  const sf = (sfMap[emp] ?? 1.0) * (tfMap[trans] ?? 1.0)
  const cf = cfMap[it] ?? 1.0
  return { sf, cf, mf }
}
