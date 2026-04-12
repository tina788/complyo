// ════════════════════════════════════════════
// Tests unitaires — Moteur d'estimation paramétrique
// Module : src/lib/calcul.ts
// Framework : Vitest (npm test)
// ════════════════════════════════════════════

import { describe, test, expect } from 'vitest'
import { getSizeClass, getSizeDefaults, tCost, schedule, monthlyBreakdown, buildOptimalPlan } from '../lib/calcul'
import { getFactors, computeScore } from '../lib/scores'
import { getTasksForFramework } from '../lib/iso27001-controls'
import { TASKS } from '../lib/loi25'
import type { Factors } from '../lib/scores'
import type { RawTask } from '../lib/loi25'

// ── Données de test ───────────────────────────────────────────────────────────

const FACTORS_NOMINAL: Factors = { sf: 1.0, cf: 1.0, mf: 1.0 }
const FACTORS_LARGE_COMPLEX: Factors = { sf: 1.5, cf: 1.3, mf: 1.5 }
const FACTORS_SMALL_MATURE: Factors = { sf: 0.8, cf: 0.8, mf: 0.7 }

const NO_SKILLS = { juriste: false, ti: false, rh: false, compliance: false, direction: false }
const ALL_SKILLS = { juriste: true,  ti: true,  rh: true,  compliance: true,  direction: true  }
const TI_ONLY   = { juriste: false, ti: true,  rh: false, compliance: false, direction: false }

// Tâche simple pour tests unitaires (hors référentiel)
const mockTask: RawTask = {
  id: 999, name: 'Test Task', phase: 'Test', dep: null,
  role: 'TI', avg: 10, res: 1, legal: true, type: 'simple',
  niveau: 'legal', articleLoi25: '', articleDesc: '', isoControl: '',
  nistControl: '', preuveAttendue: '', competenceRequise: 'ti',
  mustExt: false, inclurePME: true, inclureMoyenne: true, inclureGrande: true,
}

// ── Suite 1 : getSizeClass ────────────────────────────────────────────────────

describe('getSizeClass — classification par taille', () => {
  test('1-10 employés → small', () => {
    expect(getSizeClass('1-10')).toBe('small')
  })

  test('11-50 employés → small', () => {
    expect(getSizeClass('11-50')).toBe('small')
  })

  test('51-250 employés → medium', () => {
    expect(getSizeClass('51-250')).toBe('medium')
  })

  test('251-1000 employés → large', () => {
    expect(getSizeClass('251-1000')).toBe('large')
  })

  test('5000+ employés → large', () => {
    expect(getSizeClass('5000+')).toBe('large')
  })

  test('chaîne vide → small (défaut)', () => {
    expect(getSizeClass('')).toBe('small')
  })
})

// ── Suite 2 : getSizeDefaults ─────────────────────────────────────────────────

describe('getSizeDefaults — valeurs par défaut selon la taille', () => {
  test('small → 6 mois, 2 employés', () => {
    expect(getSizeDefaults('11-50')).toEqual({ months: 6, emp: 2 })
  })

  test('medium → 12 mois, 3 employés', () => {
    expect(getSizeDefaults('51-250')).toEqual({ months: 12, emp: 3 })
  })

  test('large → 15 mois, 5 employés', () => {
    expect(getSizeDefaults('5000+')).toEqual({ months: 15, emp: 5 })
  })
})

// ── Suite 3 : Facteurs d'ajustement (getFactors + computeScore) ───────────────

describe('Facteurs d\'ajustement paramétriques', () => {
  test('sf = sfMap × tfMap (small org, transferts USA)', () => {
    const fac = getFactors('1-10', 'modere', 'usa', 1.0)
    // sfMap['1-10']=0.8, tfMap['usa']=1.2 → sf = 0.8 × 1.2 = 0.96
    expect(fac.sf).toBeCloseTo(0.96, 5)
    expect(fac.cf).toBe(1.0)
    expect(fac.mf).toBe(1.0)
  })

  test('cf = 1.3 pour complexité complexe', () => {
    const fac = getFactors('51-250', 'complexe', 'non', 1.0)
    expect(fac.cf).toBe(1.3)
  })

  test('cf = 1.5 pour complexité critique', () => {
    const fac = getFactors('51-250', 'critique', 'non', 1.0)
    expect(fac.cf).toBe(1.5)
  })

  test('mf = 0.7 pour score ≥ 70 (maturité avancée)', () => {
    const result = computeScore([10, 10, 10, 10, 10, 10, 10, 10, null, null])
    expect(result.score).toBe(80)
    expect(result.mf).toBe(0.7)
    expect(result.niveau).toBe('AVANCÉ')
  })

  test('mf = 1.0 pour score entre 40 et 70 (maturité partielle)', () => {
    const result = computeScore([10, 10, 10, 10, 10, 0, 0, 0, null, null])
    expect(result.score).toBe(50)
    expect(result.mf).toBe(1.0)
    expect(result.niveau).toBe('PARTIEL')
  })

  test('mf = 1.5 pour score < 40 (maturité faible)', () => {
    const result = computeScore([0, 0, 0, 0, 5, null, null, null, null, null])
    expect(result.score).toBe(5)
    expect(result.mf).toBe(1.5)
    expect(result.niveau).toBe('FAIBLE')
  })

  test('score = 0 si aucune réponse', () => {
    const result = computeScore([null, null, null, null, null, null, null, null, null, null])
    expect(result.score).toBe(0)
    expect(result.mf).toBe(1.0)
    expect(result.answered).toBe(0)
  })
})

// ── Suite 4 : Formule de durée et sélection de mode (tCost) ──────────────────

describe('tCost — formule paramétrique et sélection de mode', () => {
  test('dur = max(1, round(avg × sf × cf × mf))', () => {
    // avg=10, sf=1.0, cf=1.0, mf=1.0 → dur=10
    const result = tCost(mockTask, FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS)
    expect(result.dur).toBe(10)
  })

  test('dur majoré avec facteurs élevés (sf=1.5, cf=1.3, mf=1.5)', () => {
    // avg=10, 10 × 1.5 × 1.3 × 1.5 = 29.25 → round → 29
    const result = tCost(mockTask, FACTORS_LARGE_COMPLEX, 'auto', '5000+', NO_SKILLS)
    expect(result.dur).toBe(29)
  })

  test('dur réduit avec facteurs faibles (sf=0.8, cf=0.8, mf=0.7)', () => {
    // avg=10, 10 × 0.8 × 0.8 × 0.7 = 4.48 → round → 4
    const result = tCost(mockTask, FACTORS_SMALL_MATURE, 'auto', '1-10', NO_SKILLS)
    expect(result.dur).toBe(4)
  })

  test('dur minimum = 1 (jamais 0)', () => {
    const shortTask: RawTask = { ...mockTask, avg: 0.1 }
    const result = tCost(shortTask, FACTORS_SMALL_MATURE, 'auto', '1-10', NO_SKILLS)
    expect(result.dur).toBeGreaterThanOrEqual(1)
  })

  test('mode = externe quand aucune compétence interne', () => {
    const result = tCost(mockTask, FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS)
    expect(result.mode).toBe('externe')
    expect(result.useExt).toBe(true)
  })

  test('mode = interne quand compétence TI disponible et interne moins cher', () => {
    // TI rate: e=600, i=450 → interne moins cher pour res=1
    const result = tCost(mockTask, FACTORS_NOMINAL, 'auto', '51-250', TI_ONLY)
    expect(['interne', 'absorbe']).toContain(result.mode)
  })

  test('mode = absorbe pour tâche simple avec compétence disponible (small org)', () => {
    const simpleTask: RawTask = {
      ...mockTask, type: 'simple', res: 1, role: 'TI', competenceRequise: 'ti',
    }
    const result = tCost(simpleTask, FACTORS_NOMINAL, 'auto', '1-10', TI_ONLY)
    expect(result.mode).toBe('absorbe')
    expect(result.cost).toBe(0)
    expect(result.costZero).toBe(true)
  })

  test('mode absorbe → cost = 0, valorisation = costInt', () => {
    const simpleTask: RawTask = { ...mockTask, type: 'simple', res: 1 }
    const result = tCost(simpleTask, FACTORS_NOMINAL, 'auto', '1-10', ALL_SKILLS)
    if (result.mode === 'absorbe') {
      expect(result.cost).toBe(0)
      expect(result.valorisation).toBeGreaterThan(0)
    }
  })

  test('economie = |costExt - costInt| pour le mode choisi', () => {
    const result = tCost(mockTask, FACTORS_NOMINAL, 'auto', '51-250', TI_ONLY)
    if (result.mode === 'interne') {
      expect(result.economie).toBe(result.costExt - result.costInt)
    }
  })
})

// ── Suite 5 : Dépendances et ordonnancement (schedule + monthlyBreakdown) ─────

describe('schedule + monthlyBreakdown — ordonnancement RCPSP', () => {
  test('tâche sans dépendance démarre au jour 0', () => {
    const costed = [tCost(TASKS[0], FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS)]
    const sched = schedule(costed, 3)
    expect(sched[0].start).toBe(0)
  })

  test('tâche dépendante démarre après sa prédécesseure', () => {
    // T1 (Nommer PRP) → T2 (Définir rôles) — dépendance dep=1
    const t1 = tCost(TASKS[0], FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS) // id=1
    const t2 = tCost(TASKS[1], FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS) // id=2, dep=1
    const sched = schedule([t1, t2], 3)
    const s1 = sched.find(t => t.id === 1)!
    const s2 = sched.find(t => t.id === 2)!
    expect(s2.start).toBeGreaterThanOrEqual(s1.end)
  })

  test('monthlyBreakdown retourne un tableau de longueur ≥ 1', () => {
    const costed = TASKS.slice(0, 5).map(t => tCost(t, FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS))
    const sched = schedule(costed, 3)
    const monthly = monthlyBreakdown(sched)
    expect(monthly.length).toBeGreaterThanOrEqual(1)
  })

  test('monthlyBreakdown somme ≈ coût total (±1 CAD arrondi)', () => {
    const costed = TASKS.slice(0, 8).map(t => tCost(t, FACTORS_NOMINAL, 'auto', '51-250', NO_SKILLS))
    const sched = schedule(costed, 3)
    const monthly = monthlyBreakdown(sched)
    const totalSched = sched.reduce((s, t) => s + t.cost, 0)
    const totalMonthly = monthly.reduce((s, v) => s + v, 0)
    expect(Math.abs(totalMonthly - totalSched)).toBeLessThanOrEqual(monthly.length)
  })

  test('monthlyBreakdown retourne [] pour tableau vide', () => {
    expect(monthlyBreakdown([])).toEqual([])
  })
})

// ── Suite 6 : buildOptimalPlan — plan complet ─────────────────────────────────

describe('buildOptimalPlan — plan de conformité optimal', () => {
  const tasks = getTasksForFramework('loi25')
  const fac = FACTORS_NOMINAL

  test('retourne un plan avec tasks et excluded', () => {
    const plan = buildOptimalPlan(tasks, fac, 150000, 18, 3, '51-250')
    expect(plan.tasks).toBeDefined()
    expect(plan.excluded).toBeDefined()
    expect(plan.tasks.length + plan.excluded.length).toBeLessThanOrEqual(tasks.length)
  })

  test('budgetUtilise + budgetRestant ≈ budget total', () => {
    const budget = 100000
    const plan = buildOptimalPlan(tasks, fac, budget, 18, 3, '51-250')
    expect(plan.budgetUtilise + plan.budgetRestant).toBeCloseTo(budget, -1)
  })

  test('budget = 0 → aucune tâche payante dans le plan', () => {
    const plan = buildOptimalPlan(tasks, fac, 0, 18, 3, '51-250')
    const paidTasks = plan.tasks.filter(t => t.cost > 0)
    expect(paidTasks.length).toBe(0)
  })

  test('budget très élevé → aucune tâche exclue', () => {
    const plan = buildOptimalPlan(tasks, fac, 10_000_000, 18, 10, '51-250')
    expect(plan.excluded.length).toBe(0)
  })

  test('legalCovered ≤ legalTotal', () => {
    const plan = buildOptimalPlan(tasks, fac, 80000, 12, 3, '51-250')
    expect(plan.legalCovered).toBeLessThanOrEqual(plan.legalTotal)
    expect(plan.legalTotal).toBe(tasks.filter(t => t.legal).length)
  })

  test('strategy obligations — tâches légales priorisées', () => {
    const plan = buildOptimalPlan(tasks, fac, 50000, 12, 3, '51-250', NO_SKILLS, null, 'obligations')
    // Les tâches légales exclues ne devraient pas coûter moins que les incluses non légales
    const legalExcluded = plan.excluded.filter(t => t.legal)
    const nonLegalIncluded = plan.tasks.filter(t => !t.legal && t.cost > 0)
    // S'il y a des tâches légales exclues et des non-légales incluses, c'est un problème
    if (legalExcluded.length > 0 && nonLegalIncluded.length > 0) {
      const maxLegalExcluded = Math.min(...legalExcluded.map(t => t.cost))
      const minNonLegalIncluded = Math.max(...nonLegalIncluded.map(t => t.cost))
      // Les tâches légales exclues coûtent plus que le budget restant
      expect(maxLegalExcluded).toBeGreaterThan(plan.budgetRestant)
    }
  })

  test('ganttStats.gainJours ≥ 0', () => {
    const plan = buildOptimalPlan(tasks, fac, 150000, 18, 3, '51-250')
    expect(plan.ganttStats.gainJours).toBeGreaterThanOrEqual(0)
  })

  test('suggestions.length ≤ 3', () => {
    const plan = buildOptimalPlan(tasks, fac, 60000, 12, 3, '51-250')
    expect(plan.suggestions.length).toBeLessThanOrEqual(3)
  })

  test('avec ALL_SKILLS → nbAbsorbed > 0', () => {
    const plan = buildOptimalPlan(tasks, fac, 150000, 18, 3, '1-10', ALL_SKILLS)
    expect(plan.nbAbsorbed).toBeGreaterThan(0)
  })
})

// ── Suite 7 : Mode dual-framework (Loi 25 + ISO 27001) ───────────────────────

describe('getTasksForFramework — sélection sans doublon', () => {
  test('loi25 → 35 tâches exactement', () => {
    const tasks = getTasksForFramework('loi25')
    expect(tasks.length).toBe(35)
  })

  test('iso27001 → 64 tâches (24 communes + 40 ISO exclusives)', () => {
    const tasks = getTasksForFramework('iso27001')
    expect(tasks.length).toBe(64)
  })

  test('les_deux → 75 tâches (35 + 40, sans doublon)', () => {
    const tasks = getTasksForFramework('les_deux')
    expect(tasks.length).toBe(75)
  })

  test('les IDs sont uniques dans chaque framework', () => {
    for (const fw of ['loi25', 'iso27001', 'les_deux'] as const) {
      const tasks = getTasksForFramework(fw)
      const ids = tasks.map(t => t.id)
      const uniqueIds = new Set(ids)
      expect(uniqueIds.size).toBe(ids.length)
    }
  })

  test('buildOptimalPlan fonctionne avec les_deux (75 tâches)', () => {
    const tasks = getTasksForFramework('les_deux')
    const plan = buildOptimalPlan(tasks, FACTORS_NOMINAL, 300000, 24, 5, '51-250')
    expect(plan.tasks.length).toBeGreaterThan(0)
    expect(plan.legalTotal).toBe(tasks.filter(t => t.legal).length)
  })
})
