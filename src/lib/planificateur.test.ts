// ════════════════════════════════════════════
// Tests de validation du planificateur parallèle
// npm test
// ════════════════════════════════════════════

import { describe, test, expect } from 'vitest'
import { planifier, topoSort } from './planificateur'

// ── CAS 1 : Tâches indépendantes ─────────────────────────────────────────────
test('CAS 1 — Tâches indépendantes démarrent en parallèle', () => {
  const tasks = [
    { id: 1, name: 'A', dur: 5, dep: null },
    { id: 2, name: 'B', dur: 5, dep: null },
  ]
  const result = planifier(tasks, 2)

  expect(result.planning[0].jourDebut).toBe(0)
  expect(result.planning[1].jourDebut).toBe(0)
  expect(result.dureeTotal).toBe(5)
  expect(result.gainJours).toBe(5)
  expect(result.planning[0].estParallele).toBe(true)
  expect(result.planning[1].estParallele).toBe(true)
})

// ── CAS 2 : Chaîne séquentielle ───────────────────────────────────────────────
test('CAS 2 — Chaîne séquentielle sans parallélisme possible', () => {
  const tasks = [
    { id: 1, name: 'A', dur: 5, dep: null },
    { id: 2, name: 'B', dur: 5, dep: 1 },
    { id: 3, name: 'C', dur: 5, dep: 2 },
  ]
  const result = planifier(tasks, 3)

  const a = result.planning.find(t => t.id === 1)!
  const b = result.planning.find(t => t.id === 2)!
  const c = result.planning.find(t => t.id === 3)!

  expect(a.jourDebut).toBe(0)
  expect(a.jourFin).toBe(5)
  expect(b.jourDebut).toBe(5)
  expect(b.jourFin).toBe(10)
  expect(c.jourDebut).toBe(10)
  expect(c.jourFin).toBe(15)
  expect(result.dureeTotal).toBe(15)
  expect(result.gainJours).toBe(0)
})

// ── CAS 3 : Convergence ───────────────────────────────────────────────────────
test('CAS 3 — Convergence : C attend la fin de A (le plus long)', () => {
  const tasks = [
    { id: 1, name: 'A', dur: 5, dep: null },
    { id: 2, name: 'B', dur: 3, dep: null },
    { id: 3, name: 'C', dur: 5, dep: 1 },  // dépend de A (5j)
  ]
  const result = planifier(tasks, 2)

  const a = result.planning.find(t => t.id === 1)!
  const b = result.planning.find(t => t.id === 2)!
  const c = result.planning.find(t => t.id === 3)!

  expect(a.jourDebut).toBe(0)
  expect(b.jourDebut).toBe(0)   // A et B en parallèle
  expect(c.jourDebut).toBe(5)   // C démarre après A (EF=5)
  expect(c.jourFin).toBe(10)
  expect(result.dureeTotal).toBe(10)
})

// ── CAS 4 : Contrainte ressource ─────────────────────────────────────────────
test('CAS 4 — Contrainte ressource limite le parallélisme', () => {
  const tasks = [
    { id: 1, name: 'A', dur: 5, dep: null },
    { id: 2, name: 'B', dur: 5, dep: null },
    { id: 3, name: 'C', dur: 5, dep: null },
  ]
  const result = planifier(tasks, 2)

  const tasksByStart = [...result.planning].sort((a, b) => a.jourDebut - b.jourDebut)
  const at0    = tasksByStart.filter(t => t.jourDebut === 0)
  const after0 = tasksByStart.filter(t => t.jourDebut > 0)

  expect(at0.length).toBe(2)
  expect(after0.length).toBe(1)
  expect(after0[0].jourDebut).toBe(5)
  expect(result.dureeTotal).toBe(10)
})

// ── CAS 5 : Chemin critique ───────────────────────────────────────────────────
// Réseau :
//   A (3j)  →  C (5j) → fin
//   B (7j)  →  C (5j) → fin
//
// Chemin A+C = 3+5 = 8j
// Chemin B+C = 7+5 = 12j  ← chemin critique
//
// B et C doivent être critiques (marge = 0)
// A doit avoir une marge de 4j (peut démarrer au plus tard j=4)
test('CAS 5 — Chemin critique correctement identifié', () => {
  const tasks = [
    { id: 1, name: 'A', dur: 3, dep: null },
    { id: 2, name: 'B', dur: 7, dep: null },
    { id: 3, name: 'C', dur: 5, dep: 2 },  // dépend de B (le plus long)
  ]
  const result = planifier(tasks, 3)  // maxParallel=3 pour ne pas bloquer

  const a = result.planning.find(t => t.id === 1)!
  const b = result.planning.find(t => t.id === 2)!
  const c = result.planning.find(t => t.id === 3)!

  // B et C sont sur le chemin critique
  expect(b.estCritique).toBe(true)
  expect(c.estCritique).toBe(true)
  expect(result.cheminCritique).toContain(2)
  expect(result.cheminCritique).toContain(3)

  // A n'est pas critique (marge > 0)
  expect(a.estCritique).toBe(false)
  expect(a.margeJours).toBeGreaterThan(0)

  // Durée totale = B + C = 7 + 5 = 12
  expect(result.dureeTotal).toBe(12)
})

// ── BONUS : Tri topologique ───────────────────────────────────────────────────
test('topoSort — les prérequis précèdent toujours leurs dépendants', () => {
  const tasks = [
    { id: 3, name: 'C', dur: 5, dep: 1 },
    { id: 1, name: 'A', dur: 5, dep: null },
    { id: 2, name: 'B', dur: 3, dep: 1 },
    { id: 4, name: 'D', dur: 2, dep: 2 },
  ]
  const sorted = topoSort(tasks)
  const idx = (id: number) => sorted.findIndex(t => t.id === id)

  expect(idx(1)).toBeLessThan(idx(2))
  expect(idx(1)).toBeLessThan(idx(3))
  expect(idx(2)).toBeLessThan(idx(4))
})
