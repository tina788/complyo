/**
 * @file calcul.ts
 * @description Moteur d'estimation paramétrique de conformité réglementaire.
 *   Choisit automatiquement le mode optimal (absorbé / interne / externe) pour
 *   chaque tâche, ordonnance le plan via RCPSP+CPM, et calcule les métriques
 *   budgétaires et Gantt du projet de mise en conformité.
 * @module complyo/lib
 * @author Christine Njall
 * @version 1.0.0
 * @see {@link planificateur.ts} pour l'algorithme RCPSP sous-jacent
 * @see {@link scores.ts} pour le calcul des facteurs d'ajustement
 */

// ════════════════════════════════════════════
// Moteur de calcul — Optimiseur coût-mode
// Choisit automatiquement interne / externe / absorbé selon le moins cher
// ════════════════════════════════════════════

import { RawTask, RATES, MUST_EXT, EXT_MEDIUM, EXT_LARGE, WD, SizeClass, TASKS } from './loi25'
import { planifier, getMaxParallel } from './planificateur'
import type { Factors } from './scores'

export type Strategy  = 'obligations' | 'cost' | 'duration'
export type TaskMode  = 'absorbe' | 'interne' | 'interne_optimise' | 'externe' | 'externe_obligatoire'

export interface CostedTask extends RawTask {
  dur:              number
  useExt:           boolean
  costZero:         boolean
  absorbedBy?:      string
  costExt:          number
  costInt:          number
  cost:             number
  valorisation:     number
  // Optimizer fields
  mode:             TaskMode
  reason:           string
  economie:         number        // savings vs best alternative
  coutAlternatif:   number | null // cost if the other mode were chosen
  rebasculee:       boolean       // switched ext→int to fit budget
  manquant?:        number        // shortfall when excluded
}

export interface ScheduledTask extends CostedTask {
  start:       number
  end:         number
  empUsed:     number
  estParallele: boolean
}

export interface GanttStats {
  dureeSansParallele: number
  dureeAvecParallele: number
  gainJours:          number
  gainMois:           number
  moisTotal:          number
}

export interface Suggestion {
  type:    'skill' | 'budget' | 'timeline'
  label:   string
  detail:  string
  gain:    string
  skillKey?: string
  montant?:  number
}

export interface OptimalPlan {
  tasks:              ScheduledTask[]
  excluded:           CostedTask[]
  budgetUtilise:      number
  budgetRestant:      number
  totPhase1:          number
  totExt:             number
  savings:            number
  monthly:            number[]
  months:             number
  emp:                number
  budget:             number
  maxMonths:          number
  fac:                Factors
  empSize:            string
  nbAbsorbed:         number
  nbInternes:         number
  nbExternes:         number
  mobilisationInterne: number
  valInternalisee:    number
  legalCovered:       number
  legalTotal:         number
  excludedCost:       number
  rebasculees:        number[]
  economieVsToutExt:  number
  strategy:           Strategy
  ganttStats:         GanttStats
  suggestions:        Suggestion[]
  startDate?:         string | null
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Convertit une tranche d'effectif en classe de taille organisationnelle.
 *
 * @param emp - Tranche d'effectif (ex. `'1-10'`, `'51-250'`, `'5000+'`)
 * @returns `'small'` pour ≤ 50 employés, `'medium'` pour 51–250, `'large'` sinon
 * @example
 * getSizeClass('11-50')  // → 'small'
 * getSizeClass('51-250') // → 'medium'
 * getSizeClass('1001-5000') // → 'large'
 */
export function getSizeClass(emp: string): SizeClass {
  if (!emp || emp === '1-10' || emp === '11-50') return 'small'
  if (emp === '51-250') return 'medium'
  return 'large'
}

/**
 * Retourne les valeurs par défaut de délai et d'effectif disponible
 * selon la taille de l'organisation.
 *
 * @param emp - Tranche d'effectif (même format que {@link getSizeClass})
 * @returns Objet `{ months, emp }` avec le délai maximum (mois) et le
 *   nombre d'employés mobilisables par défaut
 * @example
 * getSizeDefaults('11-50')   // → { months: 6, emp: 2 }
 * getSizeDefaults('51-250')  // → { months: 12, emp: 3 }
 * getSizeDefaults('5000+')   // → { months: 15, emp: 5 }
 */
export function getSizeDefaults(emp: string): { months: number; emp: number } {
  const sc = getSizeClass(emp)
  if (sc === 'small')  return { months: 6,  emp: 2 }
  if (sc === 'medium') return { months: 12, emp: 3 }
  return                      { months: 15, emp: 5 }
}

function availableInternally(
  role: string,
  skills: { juriste: boolean; ti: boolean; rh: boolean; compliance: boolean; direction: boolean }
): boolean {
  const map: Record<string, boolean> = {
    'Juriste':      skills.juriste,
    'TI':           skills.ti,
    'Analyste TI':  skills.ti,
    'Sécurité TI':  skills.ti,
    'RH':           skills.rh,
    'Compliance':   skills.compliance,
    'Direction':    skills.direction,
  }
  return map[role] ?? false
}

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

// ── tCost — choisit automatiquement le mode optimal ──────────────────────────

/**
 * Calcule le coût optimal d'une tâche en choisissant automatiquement
 * le mode d'exécution le moins cher parmi quatre options :
 *
 * - **absorbe** : réalisé par une ressource interne existante sans surcoût
 *   (valorisation comptable uniquement)
 * - **externe_obligatoire** : externalisation imposée (audits ISACA Art. 12
 *   Loi 25, ou recommandation taille organisation)
 * - **interne** : compétence disponible en interne et coût interne < externe
 * - **externe** : aucune compétence interne, ou externe moins cher
 *
 * La durée ajustée est calculée par la formule paramétrique :
 * `dur = max(1, round(t.avg × sf × cf × mf))`
 *
 * @param t - Tâche brute issue du référentiel Loi 25 ou ISO 27001
 * @param fac - Facteurs d'ajustement `{ sf, cf, mf }` issus de {@link getFactors}
 * @param _modeHint - Ignoré (conservé pour compatibilité) — le mode est toujours
 *   calculé automatiquement
 * @param empSize - Tranche d'effectif de l'organisation (ex. `'51-250'`)
 * @param skills - Compétences internes disponibles par catégorie de rôle
 * @returns {@link CostedTask} enrichi avec `dur`, `cost`, `mode`, `reason`,
 *   `economie`, `coutAlternatif` et indicateurs de comparaison
 * @example
 * const costed = tCost(task, { sf: 1.0, cf: 1.3, mf: 1.5 }, 'auto', '51-250', {
 *   juriste: true, ti: false, rh: false, compliance: false, direction: true,
 * })
 * console.log(costed.mode)  // 'absorbe' | 'interne' | 'externe' | ...
 */
export function tCost(
  t: RawTask,
  fac: Factors,
  _modeHint: 'interne' | 'externe' | 'auto' = 'auto',  // kept for compat, ignored
  empSize: string,
  skills = { juriste: false, ti: false, rh: false, compliance: false, direction: false }
): CostedTask {
  const dur     = Math.max(1, Math.round(t.avg * fac.sf * fac.cf * fac.mf))
  const r       = RATES[t.role] ?? { e: 600, i: 450 }
  const sc      = getSizeClass(empSize)
  const forceExt = MUST_EXT.has(t.id)
  const sizeForceExt = (sc === 'medium' && EXT_MEDIUM.has(t.id)) || (sc === 'large' && EXT_LARGE.has(t.id))

  const costExt = Math.round(dur * r.e * t.res)
  const costInt = Math.round(dur * r.i * t.res)

  // ── Option A : Absorbé ──
  const canAbsorb = !forceExt && !sizeForceExt && t.res === 1 &&
    availableInternally(t.role, skills) &&
    (sc === 'small' ? (t.type === 'simple' || t.type === 'analysis') : t.type === 'simple')

  if (canAbsorb) {
    return {
      ...t, dur, useExt: false, costZero: true, absorbedBy: t.role,
      costExt, costInt, cost: 0, valorisation: costInt,
      mode: 'absorbe',
      reason: `${t.role} interne disponible — dans les attributions habituelles`,
      economie: costInt,
      coutAlternatif: costInt,
      rebasculee: false,
    }
  }

  // ── Option B : Externe obligatoire (audits ISACA, taille) ──
  if (forceExt || sizeForceExt) {
    const raison = forceExt
      ? 'Indépendance ISACA obligatoire — Art. 12 Loi 25'
      : `Externalisation recommandée pour org. ${sc}`
    return {
      ...t, dur, useExt: true, costZero: false,
      costExt, costInt, cost: costExt, valorisation: 0,
      mode: 'externe_obligatoire',
      reason: raison,
      economie: 0,
      coutAlternatif: null,
      rebasculee: false,
    }
  }

  const hasSkill = availableInternally(t.role, skills)

  // ── Option C : Compétence interne disponible — comparer les deux ──
  if (hasSkill) {
    if (costInt <= costExt) {
      return {
        ...t, dur, useExt: false, costZero: false,
        costExt, costInt, cost: costInt, valorisation: 0,
        mode: 'interne',
        reason: `${t.role} interne disponible — interne moins cher (${FMT(costInt)} vs ${FMT(costExt)})`,
        economie: costExt - costInt,
        coutAlternatif: costExt,
        rebasculee: false,
      }
    } else {
      return {
        ...t, dur, useExt: true, costZero: false,
        costExt, costInt, cost: costExt, valorisation: 0,
        mode: 'externe',
        reason: `Externe moins cher (${FMT(costExt)} vs ${FMT(costInt)} interne)`,
        economie: costInt - costExt,
        coutAlternatif: costInt,
        rebasculee: false,
      }
    }
  }

  // ── Option D : Pas de compétence interne → externe ──
  return {
    ...t, dur, useExt: true, costZero: false,
    costExt, costInt, cost: costExt, valorisation: 0,
    mode: 'externe',
    reason: `Externe — compétence ${t.role} absente en interne`,
    economie: 0,
    coutAlternatif: null,
    rebasculee: false,
  }
}

// ── schedule ─────────────────────────────────────────────────────────────────

/**
 * Ordonnance une liste de tâches coûtées via l'algorithme RCPSP+CPM
 * en tenant compte des dépendances et de la contrainte de ressources.
 *
 * Délègue à {@link planifier} de `planificateur.ts` qui calcule les dates
 * ES/EF/LS/LF et le chemin critique, puis enrichit chaque tâche avec
 * les champs `start`, `end`, `empUsed` et `estParallele`.
 *
 * @param tasks - Tâches coûtées à ordonnancer (avec `dep` pour les dépendances)
 * @param maxEmp - Nombre maximum d'employés mobilisables en parallèle
 * @returns Tableau de {@link ScheduledTask} trié selon l'ordre d'exécution CPM
 * @example
 * const scheduled = schedule(costedTasks, 3)
 * const lastDay = Math.max(...scheduled.map(t => t.end))
 */
export function schedule(tasks: CostedTask[], maxEmp: number): ScheduledTask[] {
  const maxParallel = Math.max(1, maxEmp)
  const planTasks = tasks.map(t => ({ id: t.id, name: t.name, dur: Math.max(1, t.dur), dep: t.dep }))
  const { planning } = planifier(planTasks, maxParallel)

  const byId = new Map(tasks.map(t => [t.id, t]))
  return planning.map(p => {
    const t = byId.get(p.id)!
    return {
      ...t,
      start:       p.jourDebut,
      end:         p.jourFin,
      empUsed:     Math.min(t.res, maxParallel),
      estParallele: p.estParallele,
    }
  })
}

// ── monthlyBreakdown ──────────────────────────────────────────────────────────

/**
 * Répartit les coûts des tâches ordonnancées mois par mois (prorata temporis).
 *
 * Pour chaque mois `m`, calcule la fraction de chaque tâche qui tombe dans
 * la fenêtre `[m×WD, (m+1)×WD[` et impute le coût proportionnel.
 * Cela produit un profil de décaissement mensuel réaliste pour le budget.
 *
 * @param sched - Tâches ordonnancées avec `start`, `end`, `cost`, `dur`
 * @returns Tableau de coûts arrondis par mois (index 0 = mois 1), en CAD
 * @example
 * const monthly = monthlyBreakdown(scheduledTasks)
 * // monthly[0] = coût décaissé le premier mois
 */
export function monthlyBreakdown(sched: ScheduledTask[]): number[] {
  if (!sched.length) return []
  const maxDay = Math.max(...sched.map(t => t.end))
  const nm = Math.ceil(maxDay / WD)
  const costs = Array(nm).fill(0)
  sched.forEach(t => {
    for (let m = 0; m < nm; m++) {
      const ms = m * WD, me = (m + 1) * WD
      const ov = Math.max(0, Math.min(t.end, me) - Math.max(t.start, ms))
      if (ov > 0 && t.dur > 0) costs[m] += t.cost * (ov / t.dur)
    }
  })
  return costs.map(v => Math.round(v))
}

// ── computeSuggestions — 3 façons d'optimiser ────────────────────────────────

/**
 * Génère jusqu'à 3 suggestions d'optimisation pour le plan courant.
 *
 * Trois catégories analysées :
 * 1. **skill** — ajout d'une compétence interne manquante qui ferait passer
 *    des tâches en mode `absorbe` (coût zéro)
 * 2. **budget** — augmentation minimale du budget pour couvrir les prochaines
 *    obligations légales exclues
 * 3. **timeline** — étalement du plan sur +25 % de mois pour réduire le
 *    décaissement mensuel sans changer le coût total
 *
 * @param tasks - Référentiel de tâches brutes (Loi 25 ou ISO 27001)
 * @param fac - Facteurs d'ajustement courants `{ sf, cf, mf }`
 * @param budget - Budget disponible en CAD
 * @param empSize - Tranche d'effectif de l'organisation
 * @param skills - Compétences internes actuellement disponibles
 * @param currentPlan - Plan optimal déjà calculé (sert de base de comparaison)
 * @returns Tableau de 0 à 3 {@link Suggestion}, triées par impact décroissant
 */
export function computeSuggestions(
  tasks: RawTask[],
  fac: Factors,
  budget: number,
  empSize: string,
  skills: { juriste: boolean; ti: boolean; rh: boolean; compliance: boolean; direction: boolean },
  currentPlan: OptimalPlan
): Suggestion[] {
  const suggestions: Suggestion[] = []
  const skillKeys = ['juriste', 'ti', 'rh', 'compliance', 'direction'] as const

  // Suggestion 1 — Add a missing skill
  for (const key of skillKeys) {
    if (skills[key]) continue
    const newSkills = { ...skills, [key]: true }
    const newCosted = tasks.map(t => tCost(t, fac, 'auto', empSize, newSkills))
    const newAbsorbed = newCosted.filter(t => t.mode === 'absorbe')
    const extraAbsorbed = newAbsorbed.length - currentPlan.nbAbsorbed
    const savedAmount = newAbsorbed.reduce((s, t) => s + t.costInt, 0) -
      currentPlan.tasks.filter(t => t.mode === 'absorbe').reduce((s, t) => s + t.costInt, 0)
    if (extraAbsorbed > 0) {
      const labelMap: Record<string, string> = {
        juriste: 'Juriste interne', ti: 'Équipe TI', rh: 'Responsable RH',
        compliance: 'Responsable Compliance', direction: 'Direction générale',
      }
      suggestions.push({
        type: 'skill',
        label: `Ajouter ${labelMap[key]}`,
        detail: `${extraAbsorbed} tâche${extraAbsorbed > 1 ? 's' : ''} passent à 0 $`,
        gain: savedAmount > 0 ? `Économie : ${FMT(savedAmount)}` : `${extraAbsorbed} tâche${extraAbsorbed > 1 ? 's' : ''} absorbées`,
        skillKey: key,
      })
      if (suggestions.filter(s => s.type === 'skill').length >= 2) break
    }
  }

  // Suggestion 2 — Increase budget to cover next excluded legal tasks
  const nextLegal = currentPlan.excluded
    .filter(t => t.legal)
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 3)
  if (nextLegal.length > 0) {
    const extraBudget = nextLegal.reduce((s, t) => s + t.cost, 0)
    const articles = nextLegal.map(t => t.articleLoi25).filter(Boolean).join(', ')
    suggestions.push({
      type: 'budget',
      label: `Augmenter le budget de ${FMT(extraBudget)}`,
      detail: `${nextLegal.length} obligation${nextLegal.length > 1 ? 's' : ''} légale${nextLegal.length > 1 ? 's' : ''} supplémentaire${nextLegal.length > 1 ? 's' : ''} couvertes${articles ? ` — ${articles}` : ''}`,
      gain: `+${nextLegal.length} obligation${nextLegal.length > 1 ? 's' : ''} Loi 25`,
      montant: extraBudget,
    })
  }

  // Suggestion 3 — Extend timeline to reduce monthly burn
  if (currentPlan.months > 0 && budget > 0) {
    const extendedMonths = Math.ceil(currentPlan.months * 1.25)
    const currentMonthly = Math.round(budget / currentPlan.months)
    const newMonthly = Math.round(budget / extendedMonths)
    if (newMonthly < currentMonthly) {
      suggestions.push({
        type: 'timeline',
        label: `Étaler sur ${extendedMonths} mois au lieu de ${currentPlan.months}`,
        detail: `Budget mensuel réduit de ${FMT(currentMonthly)}/mois à ${FMT(newMonthly)}/mois`,
        gain: 'Même plan, même coût total',
      })
    }
  }

  return suggestions.slice(0, 3)
}

// ── buildOptimalPlan ──────────────────────────────────────────────────────────

/**
 * Point d'entrée principal du moteur d'estimation paramétrique.
 * Construit le plan de conformité optimal en 6 étapes :
 *
 * 1. Calcul du mode optimal de chaque tâche via {@link tCost}
 * 2. Tri selon la stratégie choisie (`obligations` | `cost` | `duration`)
 * 3. Remplissage du budget avec cascade et rebascule ext→int si nécessaire
 * 4. Construction de la liste des tâches exclues
 * 5. Ordonnancement RCPSP+CPM via {@link schedule}
 * 6. Calcul des métriques agrégées (Gantt, budget, légal, suggestions)
 *
 * @param tasks - Référentiel de tâches (Loi 25, ISO 27001, ou les deux)
 *   — utiliser {@link getTasksForFramework} pour obtenir la liste correcte
 * @param fac - Facteurs d'ajustement `{ sf, cf, mf }` calculés par {@link getFactors}
 * @param budget - Budget total disponible en CAD
 * @param maxMonths - Délai maximum acceptable en mois
 * @param availEmp - Nombre d'employés disponibles pour le projet
 * @param empSize - Tranche d'effectif (ex. `'51-250'`)
 * @param skills - Compétences internes disponibles par catégorie de rôle
 * @param startDate - Date de début du projet (ISO 8601, optionnelle)
 * @param strategy - Stratégie de priorisation des tâches :
 *   `'obligations'` (légal d'abord), `'cost'` (moins cher d'abord),
 *   `'duration'` (plus court d'abord)
 * @returns {@link OptimalPlan} complet avec tâches, exclusions, métriques
 *   budgétaires, statistiques Gantt et suggestions d'optimisation
 * @throws Ne lance pas d'exception — retourne un plan vide si `budget` est 0
 * @example
 * const tasks = getTasksForFramework('loi25')
 * const fac   = getFactors('51-250', 'modere', 'non', 1.0)
 * const plan  = buildOptimalPlan(tasks, fac, 80000, 12, 3, '51-250')
 * console.log(`${plan.legalCovered}/${plan.legalTotal} obligations couvertes`)
 */
export function buildOptimalPlan(
  tasks: RawTask[],
  fac: Factors,
  budget: number,
  maxMonths: number,
  availEmp: number,
  empSize: string,
  skills = { juriste: false, ti: false, rh: false, compliance: false, direction: false },
  startDate?: string | null,
  strategy: Strategy = 'obligations'
): OptimalPlan {
  // ── Étape 1 : Calculer le mode optimal de chaque tâche ──
  const costed = tasks.map(t => tCost(t, fac, 'auto', empSize, skills))

  // ── Étape 2 : Trier selon la stratégie ──
  const PRIO: Record<string, number> = { legal: 1, cai: 2, iso: 3, rec: 4 }
  const sorted = [...costed].sort((a, b) => {
    if (strategy === 'cost') return a.cost - b.cost
    if (strategy === 'duration') return a.dur - b.dur
    // 'obligations' : priorité légale d'abord, puis coût ASC
    const pDiff = (PRIO[a.niveau] ?? 4) - (PRIO[b.niveau] ?? 4)
    if (pDiff !== 0) return pDiff
    return a.cost - b.cost
  })

  // ── Étape 3 : Remplir le budget (cascade avec rebascule) ──
  let budgetRestant = budget
  const plan: CostedTask[] = []
  const rebasculees: number[] = []

  for (const t of sorted) {
    // Absorbé → toujours inclus
    if (t.mode === 'absorbe') {
      plan.push(t)
      continue
    }
    // Dans le budget → inclus
    if (t.cost <= budgetRestant) {
      plan.push(t)
      budgetRestant -= t.cost
      continue
    }
    // Hors budget — essayer de rebascule ext→int
    if ((t.mode === 'externe' || t.mode === 'externe_obligatoire') &&
        t.mode !== 'externe_obligatoire' &&
        availableInternally(t.role, skills)) {
      const intCost = t.costInt
      if (intCost <= budgetRestant) {
        const rebase: CostedTask = {
          ...t,
          useExt: false,
          cost: intCost,
          mode: 'interne_optimise',
          reason: `Rebasculé en interne pour respecter le budget — économie ${FMT(t.cost - intCost)} vs externe`,
          economie: t.cost - intCost,
          coutAlternatif: t.cost,
          rebasculee: true,
        }
        plan.push(rebase)
        rebasculees.push(t.id)
        budgetRestant -= intCost
        continue
      }
    }
    // Impossible → exclure
  }

  // ── Étape 4 : Excluded list ──
  const planIds = new Set(plan.map(t => t.id))
  const excluded = costed
    .filter(t => !planIds.has(t.id))
    .map(t => ({ ...t, manquant: Math.max(0, t.cost - (budget - (budget - budgetRestant))) }))

  // ── Étape 5 : Ordonnancer ──
  const maxParallel = getMaxParallel(empSize)
  const sched = plan.length ? schedule([...plan].sort((a, b) => a.id - b.id), maxParallel) : []
  const monthly = monthlyBreakdown(sched)
  const maxDay = sched.length ? Math.max(...sched.map(t => t.end)) : 0
  const months = Math.ceil(maxDay / WD) || 1

  // ── Étape 6 : Métriques ──
  const budgetUtilise    = budget - budgetRestant
  const absorbed         = plan.filter(t => t.mode === 'absorbe')
  const internes         = plan.filter(t => t.mode === 'interne' || t.mode === 'interne_optimise')
  const externes         = plan.filter(t => t.mode === 'externe' || t.mode === 'externe_obligatoire')
  const totExt           = costed.reduce((a, t) => a + t.costExt, 0)
  const coutSiToutExt    = costed.reduce((a, t) => a + t.costExt, 0)
  const mobilisationInterne = absorbed.reduce((a, t) => a + t.valorisation, 0)
  const legalCovered     = plan.filter(t => t.legal).length
  const legalTotal       = tasks.filter(t => t.legal).length
  const excludedCost     = excluded.reduce((a, t) => a + t.cost, 0)

  const dureeSansParallele = plan.reduce((s, t) => s + Math.max(1, t.dur), 0)
  const ganttStats: GanttStats = {
    dureeSansParallele,
    dureeAvecParallele: maxDay || 1,
    gainJours:  Math.max(0, dureeSansParallele - (maxDay || 0)),
    gainMois:   Math.max(0, Math.floor(dureeSansParallele / WD) - months),
    moisTotal:  months,
  }

  const partialPlan: OptimalPlan = {
    tasks: sched, excluded, budgetUtilise, budgetRestant,
    totPhase1: budgetUtilise, totExt, savings: coutSiToutExt - budgetUtilise,
    monthly, months, emp: availEmp,
    budget, maxMonths, fac, empSize,
    nbAbsorbed: absorbed.length,
    nbInternes: internes.length,
    nbExternes: externes.length,
    mobilisationInterne, valInternalisee: mobilisationInterne,
    legalCovered, legalTotal, excludedCost,
    rebasculees,
    economieVsToutExt: Math.max(0, coutSiToutExt - budgetUtilise),
    strategy,
    ganttStats,
    suggestions: [],  // filled below
    startDate,
  }

  const suggestions = computeSuggestions(tasks, fac, budget, empSize, skills, partialPlan)
  return { ...partialPlan, suggestions }
}
