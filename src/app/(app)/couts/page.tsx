'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TASKS } from '@/lib/loi25'
import { buildOptimalPlan } from '@/lib/calcul'
import { computeScore, getFactors } from '@/lib/scores'
import type { OptimalPlan } from '@/lib/calcul'
import { TaskMetricCard } from '@/components/TaskMetricCard'
import { FlowGuidanceBanner, FlowNav } from '@/components/FlowGuide'
import { GanttChart } from '@/components/GanttChart'

const FMT = (n: number) => n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

function CoutsTab({ plan }: { plan: OptimalPlan }) {
  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Coût total planifié', val: FMT(plan.budgetUtilise), sub: `sur ${FMT(plan.budget)} de budget` },
          { label: 'Référence externe', val: FMT(plan.totExt), sub: 'si 100 % externalisé' },
          { label: 'Économies estimées', val: FMT(plan.savings), sub: 'vs référence externe', green: true },
          { label: 'Valorisation interne', val: FMT(plan.mobilisationInterne), sub: `${plan.nbAbsorbed} tâches absorbées`, blue: true },
        ].map(k => (
          <Card key={k.label} className="border-[#E4E8EF]">
            <CardContent className="p-4">
              <div className="text-[10px] text-[#6B7A99] uppercase tracking-wide mb-1">{k.label}</div>
              <div className={`text-xl font-mono font-medium ${k.green ? 'text-[#1A7F5A]' : k.blue ? 'text-[#0057D9]' : 'text-[#0F1728]'}`}>{k.val}</div>
              <div className="text-[10px] text-[#6B7A99] mt-1">{k.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Phase 1 tasks */}
      {plan.tasks.length > 0 && (
        <div className="mb-6">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">
            Phase 1 — Dans le budget ({plan.tasks.length} tâches · {FMT(plan.budgetUtilise)})
          </div>
          <div className="space-y-0">
            {plan.tasks.map(t => (
              <TaskMetricCard key={t.id} t={t} />
            ))}
          </div>
        </div>
      )}

      {/* Phase 2 excluded tasks */}
      {plan.excluded.length > 0 && (
        <div className="mb-6">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">
            Phase 2 — Budget additionnel requis ({plan.excluded.length} tâches · {FMT(plan.excluded.reduce((s, t) => s + t.cost, 0))})
          </div>
          <div className="space-y-0 opacity-60">
            {plan.excluded.map(t => (
              <TaskMetricCard key={t.id} t={t} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-2">Grille tarifaire de référence</div>
        <table className="text-[11px] border-collapse">
          <thead>
            <tr className="border-b border-[#E4E8EF]">
              {['Rôle', 'Tarif interne/j', 'Tarif externe/j', 'Source'].map(h => (
                <th key={h} className="text-left py-1.5 px-3 text-[10px] font-semibold text-[#6B7A99] uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ['Conseiller juridique', '562 $', '700 $', 'Hays QC 2025'],
              ['Responsable PRP', '450 $', '600 $', 'Robert Half 2025'],
              ['Analyste TI / sécurité', '414 $', '500 $', 'Glassdoor QC 2025'],
              ['Gestionnaire projet', '450 $', '600 $', 'PMI, Robert Half'],
              ['Formateur', '350 $', '450 $', 'Marché QC 2025'],
              ['Auditeur indépendant', '550 $', '750 $', 'IIA Canada 2025'],
            ].map(([role, int_, ext, src]) => (
              <tr key={role} className="border-b border-[#E4E8EF] hover:bg-[#FAFBFC]">
                <td className="py-1.5 px-3 font-medium text-[#0F1728]">{role}</td>
                <td className="py-1.5 px-3 font-mono text-[#6B7A99]">{int_}</td>
                <td className="py-1.5 px-3 font-mono text-[#6B7A99]">{ext}</td>
                <td className="py-1.5 px-3 text-[10px] text-[#6B7A99]">{src}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

interface OrgData {
  employes?: string
  itComplexite?: string
  transferts?: string
  budget?: number
  delaiMois?: number
  employesDispos?: number
  nom?: string
  hasJuriste?: boolean
  hasTI?: boolean
  hasRH?: boolean
  hasCompliance?: boolean
  hasDirection?: boolean
}

export default function CoutsPage() {
  const [plan, setPlan] = useState<OptimalPlan | null>(null)
  const [orgData, setOrgData] = useState<OrgData | null>(null)
  const [budget, setBudget] = useState<number>(100000)
  const [loading, setLoading] = useState(true)

  const buildPlan = useCallback((org: OrgData, diag: (0 | 5 | 10 | null)[], budgetOverride?: number) => {
    const { mf } = computeScore(diag)
    const fac = getFactors(org?.employes ?? '', org?.itComplexite ?? 'modere', org?.transferts ?? 'non', mf)
    const skills = {
      juriste: org?.hasJuriste ?? false,
      ti: org?.hasTI ?? false,
      rh: org?.hasRH ?? false,
      compliance: org?.hasCompliance ?? false,
      direction: org?.hasDirection ?? false,
    }
    const b = budgetOverride ?? org?.budget ?? 100000
    return buildOptimalPlan(
      TASKS, fac, b, org?.delaiMois ?? 12,
      org?.employesDispos ?? 3, org?.employes ?? '11-50', skills, null
    )
  }, [])

  const load = useCallback(async () => {
    try {
      const [orgRes, diagRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
      ])
      const org = orgRes?.org ?? {}
      const diag = diagRes?.diagnostic
      const reponses = diag?.reponses ?? Array(10).fill(null)
      const initialBudget = org?.budget ?? 100000
      setBudget(initialBudget)
      setOrgData(org)
      setPlan(buildPlan(org, reponses, initialBudget))
    } finally {
      setLoading(false)
    }
  }, [buildPlan])

  useEffect(() => { load() }, [load])

  const handleBudgetChange = useCallback((newBudget: number) => {
    setBudget(newBudget)
    if (!orgData) return
    // Re-fetch diag reponses from the current plan's factor context
    // since we stored orgData, we can rebuild directly
    const diag = Array(10).fill(null) // use cached diag if available
    // Best effort: rebuild with new budget using last known org data
    const { mf } = computeScore(diag)
    const fac = getFactors(orgData?.employes ?? '', orgData?.itComplexite ?? 'modere', orgData?.transferts ?? 'non', mf)
    const skills = {
      juriste: orgData?.hasJuriste ?? false,
      ti: orgData?.hasTI ?? false,
      rh: orgData?.hasRH ?? false,
      compliance: orgData?.hasCompliance ?? false,
      direction: orgData?.hasDirection ?? false,
    }
    setPlan(buildOptimalPlan(
      TASKS, fac, newBudget, orgData?.delaiMois ?? 12,
      orgData?.employesDispos ?? 3, orgData?.employes ?? '11-50', skills, null
    ))
  }, [orgData])

  // Better: re-fetch diag when building plan for budget changes
  const handleBudgetChangeWithDiag = useCallback(async (newBudget: number) => {
    setBudget(newBudget)
    if (!orgData) return
    try {
      const diagRes = await fetch('/api/diagnostic').then(r => r.json()).catch(() => ({}))
      const reponses = diagRes?.diagnostic?.reponses ?? Array(10).fill(null)
      setPlan(buildPlan(orgData, reponses, newBudget))
    } catch {
      handleBudgetChange(newBudget)
    }
  }, [orgData, buildPlan, handleBudgetChange])

  if (loading) return <div className="max-w-6xl mx-auto text-[12px] text-[#6B7A99] animate-pulse">Calcul des coûts...</div>
  if (!plan) return null

  return (
    <div className="max-w-6xl mx-auto">
      <FlowGuidanceBanner
        step={5}
        titre="Simulation budget"
        sousTitre="Optimisez selon vos moyens"
        temps="2 minutes"
        detail="Ajustez le budget et les ressources pour voir l'impact en temps réel. Les tâches sont triées par priorité légale."
      />
      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Coûts &amp; Planification</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">Estimation ±20 % · Données au 1er avril 2026</p>
      </div>
      <Tabs defaultValue="couts">
        <TabsList className="mb-4 bg-[#F4F5F7] border border-[#E4E8EF]">
          <TabsTrigger value="couts" className="text-[12px]">Tableau des coûts</TabsTrigger>
          <TabsTrigger value="gantt" className="text-[12px]">Gantt interactif</TabsTrigger>
        </TabsList>
        <TabsContent value="couts">
          <CoutsTab plan={plan} />
        </TabsContent>
        <TabsContent value="gantt">
          <GanttChart
            plan={plan}
            budget={budget}
            orgNom={orgData?.nom}
            onBudgetChange={handleBudgetChangeWithDiag}
          />
        </TabsContent>
      </Tabs>
      <div className="mt-6 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4 leading-relaxed">
        ℹ Estimations ±20 % à titre indicatif · PMI PMBOK · DigiTrust · Robert Half · Données au 1er avril 2026 · Non un avis juridique
      </div>
      <FlowNav
        prev={{ href: '/plan', label: "Plan d'action" }}
        lastStep
      />
    </div>
  )
}
