'use client'

// ════════════════════════════════════════════
// SidebarBadgesContext — badges temps réel pour la nav
// Utilise OrgContext + DiagContext déjà montés,
// et fait 3 fetches légers (écarts, tâches, incidents)
// ════════════════════════════════════════════

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { useOrg } from './OrgContext'
import { useDiag } from './DiagContext'
import { buildOptimalPlan, getSizeClass } from '@/lib/calcul'
import { getFactors } from '@/lib/scores'
import { TASKS } from '@/lib/loi25'

export interface SidebarBadges {
  // /ecarts
  ecartsCount:    number    // total écarts
  ecartsCritiques: number   // écarts critiques (rouge si > 0)
  // /plan
  planTaches:     number    // tâches dans le plan
  planBudget:     number    // budget utilisé calculé
  // /preuves
  preuvesOk:      number    // tâches COMPLETE
  preuvesTotal:   number    // total tasks = 35
  // /incidents
  incidentsOuverts: number  // incidents non clos
  // flow state
  hasGapAnalysis: boolean   // au moins une analyse générée
  diagDone:       boolean   // diagnostic complété (≥5 réponses)
}

interface Ctx {
  badges: SidebarBadges
  loaded: boolean
}

const DEFAULT: SidebarBadges = {
  ecartsCount: 0, ecartsCritiques: 0,
  planTaches: 0, planBudget: 0,
  preuvesOk: 0, preuvesTotal: 35,
  incidentsOuverts: 0,
  hasGapAnalysis: false,
  diagDone: false,
}

const SidebarBadgesContext = createContext<Ctx>({ badges: DEFAULT, loaded: false })

export function SidebarBadgesProvider({ children }: { children: React.ReactNode }) {
  const { org, loading: orgLoading } = useOrg()
  const { sr } = useDiag()
  const [badges, setBadges] = useState<SidebarBadges>(DEFAULT)
  const [loaded, setLoaded] = useState(false)

  // ── Compute plan badges from org + diag (no extra fetch) ──
  const planBadges = useMemo(() => {
    if (!org) return { planTaches: 0, planBudget: 0 }
    const skills = {
      juriste:    org.hasJuriste,
      ti:         org.hasTI,
      rh:         org.hasRH,
      compliance: org.hasCompliance,
      direction:  org.hasDirection,
    }
    const empSize    = org.employes    ?? '11-50'
    const itComp     = org.itComplexite ?? 'modere'
    const transferts = org.transferts  ?? 'non'
    const budget     = org.budget      ?? 100000
    const delai      = org.delaiMois   ?? 12
    const empDispos  = org.employesDispos ?? 3
    const mf         = sr.mf ?? 1.0

    const fac  = getFactors(empSize, itComp, transferts, mf)
    const plan = buildOptimalPlan(TASKS, fac, budget, delai, empDispos, empSize, skills, null)
    return { planTaches: plan.tasks.length, planBudget: plan.budgetUtilise }
  }, [org, sr.mf])

  // ── Fetch remote data ──
  const fetchRemote = useCallback(async () => {
    const [gapRes, diagRes, tachesRes, incidentsRes] = await Promise.allSettled([
      fetch('/api/gap-analysis').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/diagnostic').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/taches').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/incidents').then(r => r.ok ? r.json() : null).catch(() => null),
    ])

    const gapData    = gapRes.status       === 'fulfilled' ? gapRes.value       : null
    const diagData   = diagRes.status      === 'fulfilled' ? diagRes.value      : null
    const tachesData = tachesRes.status    === 'fulfilled' ? tachesRes.value    : null
    const incsData   = incidentsRes.status === 'fulfilled' ? incidentsRes.value : null

    const tachesList: { statut?: string }[] = tachesData?.taches ?? []
    const incsList:   { statut?: string }[] = incsData?.incidents ?? []

    const diagReponses: (number | null)[] = diagData?.diagnostic?.reponses ?? []
    const diagAnswered = diagReponses.filter(v => v !== null).length

    setBadges(prev => ({
      ...prev,
      ecartsCount:     0,  // no longer used for flow badges
      ecartsCritiques: 0,
      preuvesOk:       tachesList.filter(t => t.statut === 'COMPLETE').length,
      preuvesTotal:    35,
      incidentsOuverts: incsList.filter(i => i.statut !== 'CLOS' && i.statut !== 'RESOLU').length,
      hasGapAnalysis:  !!(gapData?.hasAnalysis),
      diagDone:        diagAnswered >= 5,
    }))
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!orgLoading) fetchRemote()
  }, [orgLoading, fetchRemote])

  // Merge plan badges (recomputed when org/diag changes) with remote badges
  const merged = useMemo<SidebarBadges>(() => ({
    ...badges,
    planTaches: planBadges.planTaches,
    planBudget: planBadges.planBudget,
  }), [badges, planBadges])

  return (
    <SidebarBadgesContext.Provider value={{ badges: merged, loaded }}>
      {children}
    </SidebarBadgesContext.Provider>
  )
}

export function useSidebarBadges() {
  return useContext(SidebarBadgesContext)
}
