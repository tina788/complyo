// ════════════════════════════════════════════
// Planificateur parallèle RCPSP + CPM complet
// ES/EF/LS/LF · Chemin critique · Groupes parallèles
// ════════════════════════════════════════════

import { WD } from './loi25'

export interface PlanTask {
  id:   number
  name: string
  dur:  number         // durée en jours ouvrables
  dep:  number | null  // prérequis unique (null = aucun)
}

export interface PlannedTask extends PlanTask {
  jourDebut:    number
  jourFin:      number
  moisDebut:    number   // 1-indexed
  moisFin:      number
  estCritique:  boolean  // sur le chemin critique (marge = 0)
  estParallele: boolean  // chevauchement avec au moins une autre tâche
  parallelAvec: number[] // IDs des tâches simultanées
  margeJours:   number   // LS - ES (jours de flottement disponibles)
  ES:           number   // Early Start
  EF:           number   // Early Finish
  LS:           number   // Late Start
  LF:           number   // Late Finish
}

export interface PlanResult {
  planning:             PlannedTask[]
  dureeTotal:           number          // jours avec parallélisme
  moisTotal:            number
  dureeSansParallele:   number          // durée si tout séquentiel
  gainJours:            number
  gainMois:             number
  cheminCritique:       number[]        // IDs des tâches critiques
  groupesParalleles:    number[][]      // [[id1, id2], [id3, id4, id5], ...]
  coutParMois:          { mois: number; cout: number }[]
}

// ── Tri topologique (Kahn's algorithm) ────────────────────────────────────────
export function topoSort(tasks: PlanTask[]): PlanTask[] {
  const taskMap   = new Map(tasks.map(t => [t.id, t]))
  const inDegree  = new Map<number, number>(tasks.map(t => [t.id, 0]))
  const children  = new Map<number, number[]>()

  for (const t of tasks) {
    if (t.dep !== null && taskMap.has(t.dep)) {
      inDegree.set(t.id, (inDegree.get(t.id) ?? 0) + 1)
      if (!children.has(t.dep)) children.set(t.dep, [])
      children.get(t.dep)!.push(t.id)
    }
  }

  // Queue : tâches sans prérequis, triées par id pour résultat déterministe
  const queue = tasks
    .filter(t => (inDegree.get(t.id) ?? 0) === 0)
    .sort((a, b) => a.id - b.id)

  const sorted: PlanTask[] = []

  while (queue.length > 0) {
    const t = queue.shift()!
    sorted.push(t)
    const kids = (children.get(t.id) ?? []).sort()
    for (const childId of kids) {
      const d = (inDegree.get(childId) ?? 1) - 1
      inDegree.set(childId, d)
      if (d === 0) {
        const child = taskMap.get(childId)
        if (child) queue.push(child)
      }
    }
  }

  // Garde-fou cycle : ajoute les tâches restantes
  const sortedIds = new Set(sorted.map(t => t.id))
  tasks.filter(t => !sortedIds.has(t.id)).sort((a, b) => a.id - b.id).forEach(t => sorted.push(t))

  return sorted
}

// ── CPM — Forward + Backward pass ─────────────────────────────────────────────
function calcCPM(tasks: PlanTask[]): {
  ES: Map<number, number>
  EF: Map<number, number>
  LS: Map<number, number>
  LF: Map<number, number>
  marges: Map<number, number>
  cheminCritique: number[]
  dureeProjet: number
} {
  const sorted = topoSort(tasks)
  const taskMap = new Map(tasks.map(t => [t.id, t]))

  const ES = new Map<number, number>()
  const EF = new Map<number, number>()
  const LS = new Map<number, number>()
  const LF = new Map<number, number>()

  // ── Forward pass ──
  for (const t of sorted) {
    const esFromDep = (t.dep !== null && EF.has(t.dep)) ? EF.get(t.dep)! : 0
    ES.set(t.id, esFromDep)
    EF.set(t.id, esFromDep + t.dur)
  }

  const dureeProjet = Math.max(0, ...Array.from(EF.values()))

  // ── Backward pass (reverse topological order) ──
  for (const t of [...sorted].reverse()) {
    // Successeurs : tâches dont t est le prérequis
    const successorsLS = tasks
      .filter(x => x.dep === t.id && LS.has(x.id))
      .map(x => LS.get(x.id)!)

    const lfVal = successorsLS.length > 0
      ? Math.min(...successorsLS)
      : dureeProjet

    LF.set(t.id, lfVal)
    LS.set(t.id, lfVal - t.dur)
  }

  // ── Marges & chemin critique ──
  const marges = new Map<number, number>()
  const cheminCritique: number[] = []

  for (const t of tasks) {
    const marge = (LS.get(t.id) ?? 0) - (ES.get(t.id) ?? 0)
    marges.set(t.id, Math.round(marge * 100) / 100)  // arrondi flottant
    if (Math.abs(marge) < 0.001) cheminCritique.push(t.id)
  }

  return { ES, EF, LS, LF, marges, cheminCritique, dureeProjet }
}

// ── Planificateur principal RCPSP ─────────────────────────────────────────────
export function planifier(tasks: PlanTask[], maxParallel: number): PlanResult {
  if (tasks.length === 0) {
    return {
      planning: [], dureeTotal: 0, moisTotal: 0,
      dureeSansParallele: 0, gainJours: 0, gainMois: 0,
      cheminCritique: [], groupesParalleles: [], coutParMois: [],
    }
  }

  // ── Étape 1 : CPM ──
  const { ES, EF, LS, LF, marges, cheminCritique } = calcCPM(tasks)

  // ── Étape 2 : Affectation contrainte ressources ──
  const chargeParJour = new Map<number, number>()
  const getCharge     = (j: number) => chargeParJour.get(j) ?? 0
  const addCharge     = (debut: number, fin: number) => {
    for (let j = debut; j < fin; j++)
      chargeParJour.set(j, (chargeParJour.get(j) ?? 0) + 1)
  }

  // Trier par ES croissant, priorité critique en premier, puis durée desc
  const sorted = topoSort(tasks).sort((a, b) => {
    const esA = ES.get(a.id) ?? 0, esB = ES.get(b.id) ?? 0
    if (esA !== esB) return esA - esB
    // Tâches critiques en premier dans les ex-aequo
    const critA = cheminCritique.includes(a.id) ? 0 : 1
    const critB = cheminCritique.includes(b.id) ? 0 : 1
    if (critA !== critB) return critA - critB
    return b.dur - a.dur  // plus longue d'abord
  })

  const jourDebutReel = new Map<number, number>()
  const jourFinReel   = new Map<number, number>()

  for (const t of sorted) {
    // ES réel = max(EF réel des prérequis)
    const esReel = (t.dep !== null && jourFinReel.has(t.dep))
      ? jourFinReel.get(t.dep)!
      : (ES.get(t.id) ?? 0)

    // Chercher le premier créneau de dur jours où charge < maxParallel
    let debut = esReel
    let safety = 0
    while (safety < 10000) {
      let ok = true
      for (let j = debut; j < debut + t.dur; j++) {
        if (getCharge(j) >= maxParallel) { debut = j + 1; ok = false; break }
      }
      if (ok) break
      safety++
    }

    const fin = debut + t.dur
    addCharge(debut, fin)
    jourDebutReel.set(t.id, debut)
    jourFinReel.set(t.id, fin)
  }

  // ── Étape 3 : Construire le planning final ──
  const dureeTotal = Math.max(0, ...Array.from(jourFinReel.values()))

  const planning: PlannedTask[] = tasks.map(t => {
    const debut = jourDebutReel.get(t.id) ?? 0
    const fin   = jourFinReel.get(t.id)   ?? 0

    const parallelAvec = tasks
      .filter(x => x.id !== t.id &&
        (jourDebutReel.get(x.id) ?? 0) < fin &&
        (jourFinReel.get(x.id)   ?? 0) > debut)
      .map(x => x.id)

    return {
      ...t,
      jourDebut:    debut,
      jourFin:      fin,
      moisDebut:    Math.max(1, Math.ceil(debut / WD)),
      moisFin:      Math.ceil(fin / WD) || 1,
      estCritique:  cheminCritique.includes(t.id),
      estParallele: parallelAvec.length > 0,
      parallelAvec,
      margeJours:   marges.get(t.id) ?? 0,
      ES:           ES.get(t.id) ?? 0,
      EF:           EF.get(t.id) ?? 0,
      LS:           LS.get(t.id) ?? 0,
      LF:           LF.get(t.id) ?? 0,
    }
  })

  // ── Étape 4 : Groupes parallèles ──
  const groupesParalleles = detecterGroupesParalleles(planning)

  // ── Étape 5 : Coût par mois (sans info coût ici — interface extension possible) ──
  const moisTotal = Math.ceil(dureeTotal / WD) || 1
  const coutParMois: { mois: number; cout: number }[] = Array.from({ length: moisTotal }, (_, i) => ({
    mois: i + 1,
    cout: 0,  // alimenté par calcul.ts via monthlyBreakdown si coûts disponibles
  }))

  // ── Étape 6 : Statistiques ──
  const dureeSansParallele = tasks.reduce((s, t) => s + t.dur, 0)
  const gainJours = Math.max(0, dureeSansParallele - dureeTotal)

  return {
    planning,
    dureeTotal,
    moisTotal,
    dureeSansParallele,
    gainJours,
    gainMois: Math.floor(gainJours / WD),
    cheminCritique,
    groupesParalleles,
    coutParMois,
  }
}

// ── Détecter les groupes de tâches simultanées ────────────────────────────────
function detecterGroupesParalleles(planning: PlannedTask[]): number[][] {
  const visites = new Set<number>()
  const groupes: number[][] = []

  for (const t of planning) {
    if (!t.estParallele || visites.has(t.id)) continue
    const groupe = Array.from(new Set([t.id, ...t.parallelAvec]))
    groupe.forEach(id => visites.add(id))
    if (groupe.length > 1) groupes.push(groupe)
  }

  return groupes
}

// ── Optimiseur de durée — compare 3 options de maxParallel ────────────────────
export interface DureeOption {
  label:        string
  maxParallel:  number
  dureeTotal:   number
  moisTotal:    number
  gainMois:     number
  gainJours:    number
}

export function optimiserDuree(tasks: PlanTask[], empSize: string): {
  economique:    DureeOption  // maxParallel - 1
  recommande:    DureeOption  // maxParallel par défaut
  accelere:      DureeOption  // maxParallel + 1
} {
  const base = getMaxParallel(empSize)

  const run = (mp: number): DureeOption & Omit<PlanResult, 'planning' | 'groupesParalleles' | 'coutParMois'> => {
    const r = planifier(tasks, Math.max(1, mp))
    return { ...r, label: '', maxParallel: mp }
  }

  const r0 = run(Math.max(1, base - 1))
  const r1 = run(base)
  const r2 = run(base + 1)

  return {
    economique: { ...r0, label: 'Économique' },
    recommande: { ...r1, label: 'Recommandé' },
    accelere:   { ...r2, label: 'Accéléré' },
  }
}

// ── getMaxParallel ─────────────────────────────────────────────────────────────
export function getMaxParallel(empSize: string): number {
  if (!empSize || empSize === '1-10' || empSize === '11-50') return 2
  if (empSize === '51-250') return 3
  return 5
}
