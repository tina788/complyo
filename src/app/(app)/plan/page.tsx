'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { TASKS } from '@/lib/loi25'
import { buildOptimalPlan, getSizeClass } from '@/lib/calcul'
import { computeScore, getFactors } from '@/lib/scores'
import type { ScheduledTask, CostedTask, GanttStats, Strategy, Suggestion } from '@/lib/calcul'
import type { NiveauType } from '@/lib/loi25'
import MethodologieFooter from '@/components/MethodologieFooter'
import { TaskMetricCard } from '@/components/TaskMetricCard'
import { FlowGuidanceBanner, FlowNav } from '@/components/FlowGuide'
import { DollarSign, Clock, Target } from 'lucide-react'
import { ExportPDFButton } from '@/components/ExportPDFButton'

const FMT = (n: number) => n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

const PRIORITY: Record<NiveauType, { label: string; dot: string; border: string; badge: string }> = {
  legal: { label: 'Critique',  dot: 'bg-[#B91C1C]', border: 'border-[#FECACA]', badge: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
  cai:   { label: 'Important', dot: 'bg-[#B45309]', border: 'border-[#FED7AA]', badge: 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' },
  iso:   { label: 'Optionnel', dot: 'bg-[#6B7A99]', border: 'border-[#E4E8EF]', badge: 'bg-[#F4F5F7] text-[#6B7A99] border-[#E4E8EF]' },
  rec:   { label: 'Optionnel', dot: 'bg-[#6B7A99]', border: 'border-[#E4E8EF]', badge: 'bg-[#F4F5F7] text-[#6B7A99] border-[#E4E8EF]' },
}

const NIVEAU_SOURCE: Record<NiveauType, string> = {
  legal: 'Obligation légale Art. 93',
  cai:   'Bonne pratique CAI',
  iso:   'Cadre ISO/NIST',
  rec:   'Recommandation interne',
}

type Skills = { juriste: boolean; ti: boolean; rh: boolean; compliance: boolean; direction: boolean }

function getBudgetConfig(empSize: string) {
  const sc = getSizeClass(empSize)
  if (sc === 'small')  return { max: 50000,  step: 1000,  hint: '0 $ – 50 000 $' }
  if (sc === 'medium') return { max: 150000, step: 5000,  hint: '0 $ – 150 000 $' }
  return                      { max: 500000, step: 10000, hint: '0 $ – 500 000 $' }
}

function getContextMessage(budget: number, empSize: string, skills: Skills, absorbed: number, legalCovered: number, legalTotal: number): string {
  const hasSkill = Object.values(skills).some(Boolean)
  const sc = getSizeClass(empSize)

  if (budget === 0) {
    return `Avec 0 $ de budget, voici les ${absorbed} actions gratuites réalisables avec vos ressources existantes.`
  }
  if (budget < 25000) {
    return `Budget serré — focus sur les obligations légales à risque d'amende immédiat. ${absorbed > 0 ? `${absorbed} tâches internalisables à 0 $.` : ''}`
  }
  if (budget < 75000) {
    return `Budget suffisant pour couvrir les obligations légales essentielles (${legalCovered}/${legalTotal}). ${absorbed > 0 ? `${absorbed} tâches internalisables réduisent le coût réel.` : ''}`
  }
  if (sc === 'small') {
    return `Organisation agile — ${hasSkill ? `vos ressources internes absorbent ${absorbed} tâches à 0 $.` : 'focus interne recommandé.'} Budget suffisant pour une conformité complète.`
  }
  if (sc === 'medium') {
    return `Mix interne / externe recommandé. Gap analysis et EFVP à externaliser. ${absorbed > 0 ? `${absorbed} tâches internalisables à 0 $.` : ''}`
  }
  return `Programme structuré recommandé avec appui externe. Budget optimal — conformité complète possible (${legalCovered}/${legalTotal} obligations couvertes).`
}

const MODE_BADGE: Record<string, { label: string; cls: string }> = {
  absorbe:             { label: 'Absorbé',  cls: 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]' },
  interne:             { label: 'Interne',  cls: 'bg-[#EFF6FF] text-[#0057D9] border-[#BFDBFE]' },
  interne_optimise:    { label: 'Int. opt', cls: 'bg-[#EFF6FF] text-[#0057D9] border-[#BFDBFE]' },
  externe:             { label: 'Externe',  cls: 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' },
  externe_obligatoire: { label: 'Ext. oblig.', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
}

function TaskCard({ t, done, onToggle, assigning }: {
  t: ScheduledTask | CostedTask; done: boolean; onToggle: () => void; assigning: boolean
}) {
  return (
    <TaskMetricCard
      t={t}
      done={done}
      onToggle={onToggle}
      assigning={assigning}
    />
  )
}

const PHASE_COLORS: Record<string, string> = {
  'Gouvernance':    '#0057D9',
  'Cartographie':   '#7C3AED',
  'Gap Analysis':   '#B45309',
  'Implémentation': '#1A7F5A',
  'Sécurité':       '#B91C1C',
  'Documentation':  '#0891B2',
  'Formation':      '#6B7A99',
}

function GanttChart({ tasks, stats }: { tasks: ScheduledTask[]; stats: GanttStats }) {
  if (tasks.length === 0) return null

  const maxDay = stats.dureeAvecParallele
  const totalMonths = stats.moisTotal
  const WD_LOCAL = 22

  return (
    <div className="bg-white border border-[#E4E8EF] rounded-lg overflow-hidden mb-4">
      {/* Stats header */}
      <div className="grid grid-cols-3 divide-x divide-[#E4E8EF] bg-[#F8F9FC] border-b border-[#E4E8EF]">
        <div className="px-4 py-2.5">
          <div className="text-[9px] text-[#6B7A99] mb-0.5">Durée séquentielle</div>
          <div className="text-[13px] font-mono font-semibold text-[#6B7A99] line-through">
            {Math.ceil(stats.dureeSansParallele / WD_LOCAL)} mois
          </div>
        </div>
        <div className="px-4 py-2.5">
          <div className="text-[9px] text-[#6B7A99] mb-0.5">Durée optimisée</div>
          <div className="text-[13px] font-mono font-semibold text-[#1A7F5A]">
            {stats.moisTotal} mois ✓
          </div>
        </div>
        <div className="px-4 py-2.5">
          <div className="text-[9px] text-[#6B7A99] mb-0.5">Gain parallélisme</div>
          <div className="text-[13px] font-mono font-semibold text-[#0057D9]">
            {stats.gainMois > 0 ? `${stats.gainMois} mois économisés` : `${stats.gainJours} jours économisés`}
          </div>
        </div>
      </div>

      {/* Gantt body */}
      <div className="overflow-x-auto">
        <div style={{ minWidth: Math.max(600, totalMonths * 72 + 160) }}>
          {/* Month headers */}
          <div className="flex border-b border-[#E4E8EF] bg-[#F4F5F7]" style={{ paddingLeft: 160 }}>
            {Array.from({ length: totalMonths }, (_, i) => (
              <div
                key={i}
                className="flex-shrink-0 text-center text-[8px] text-[#6B7A99] py-1 border-l border-[#E4E8EF]"
                style={{ width: 72 }}
              >
                M{i + 1}
              </div>
            ))}
          </div>

          {/* Task rows */}
          {tasks.map(t => {
            const startPx  = (t.start / maxDay) * (totalMonths * 72)
            const widthPx  = Math.max(4, (t.dur  / maxDay) * (totalMonths * 72))
            const color    = PHASE_COLORS[t.phase] ?? '#6B7A99'
            const opacity  = t.estParallele ? 0.75 : 1

            return (
              <div key={t.id} className="flex items-center border-b border-[#F4F5F7] hover:bg-[#F8F9FC] group">
                {/* Task label */}
                <div className="flex-shrink-0 w-40 px-2 py-1">
                  <div className="text-[9px] text-[#3D4F6B] truncate">{t.name}</div>
                  {t.estParallele && (
                    <span className="text-[7px] text-[#0057D9] bg-[#EFF6FF] px-1 rounded">Simultané</span>
                  )}
                </div>
                {/* Bar area */}
                <div className="relative flex-1 h-6" style={{ width: totalMonths * 72 }}>
                  <div
                    className="absolute top-1 bottom-1 rounded"
                    style={{
                      left: startPx,
                      width: widthPx,
                      background: color,
                      opacity,
                    }}
                    title={`${t.name} · J${t.start}–J${t.end} · ${t.dur}j`}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 px-4 py-2 border-t border-[#E4E8EF] bg-[#FAFBFC]">
        {Object.entries(PHASE_COLORS).map(([phase, color]) => (
          <div key={phase} className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: color }} />
            <span className="text-[8px] text-[#6B7A99]">{phase}</span>
          </div>
        ))}
        <div className="flex items-center gap-1 ml-auto">
          <span className="w-2.5 h-2.5 rounded-sm inline-block bg-[#0057D9] opacity-75" />
          <span className="text-[8px] text-[#6B7A99]">Barre semi-transparente = exécution simultanée</span>
        </div>
      </div>
    </div>
  )
}

export default function PlanPage() {
  const [loading, setLoading] = useState(true)
  const [assigning, setAssigning] = useState<number | null>(null)
  const [tacheStatuts, setTacheStatuts] = useState<Record<number, string>>({})
  const [weakestDomain, setWeakestDomain] = useState<{ label: string; score: number } | null>(null)

  // Optimizer params — initialized from org profile, then locally editable
  const [budget, setBudget]             = useState(100000)
  const [empSize, setEmpSize]           = useState('11-50')
  const [empDispos, setEmpDispos]       = useState(3)
  const [delai, setDelai]               = useState(12)
  const [itComplexite, setItComplexite] = useState('modere')
  const [transferts, setTransferts]     = useState('non')
  const [diagMf, setDiagMf]             = useState(1.0)
  const [skills, setSkills]             = useState<Skills>({
    juriste: false, ti: false, rh: false, compliance: false, direction: false,
  })
  const [strategy, setStrategy] = useState<Strategy>('obligations')
  const [showTable, setShowTable] = useState(false)
  const [showPhase2, setShowPhase2] = useState(false)

  // Plan recomputes instantly when any optimizer param changes — no API call
  const plan = useMemo(() => {
    const fac = getFactors(empSize, itComplexite, transferts, diagMf)
    return buildOptimalPlan(TASKS, fac, budget, delai, empDispos, empSize, skills, null, strategy)
  }, [budget, empSize, empDispos, delai, itComplexite, transferts, diagMf, skills, strategy])

  const loadData = useCallback(async () => {
    try {
      const [orgRes, diagRes, tachesRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
        fetch('/api/taches').then(r => r.json()).catch(() => ({ taches: [] })),
      ])
      const org = orgRes?.org
      const diag = diagRes?.diagnostic
      const taches = tachesRes?.taches ?? []

      // Initialize optimizer from saved profile
      if (org) {
        setBudget(org.budget ?? 100000)
        setEmpSize(org.employes ?? '11-50')
        setEmpDispos(org.employesDispos ?? 3)
        setDelai(org.delaiMois ?? 12)
        setItComplexite(org.itComplexite ?? 'modere')
        setTransferts(org.transferts ?? 'non')
        setSkills({
          juriste:    org.hasJuriste    ?? false,
          ti:         org.hasTI        ?? false,
          rh:         org.hasRH        ?? false,
          compliance: org.hasCompliance ?? false,
          direction:  org.hasDirection  ?? false,
        })
      }

      // Diag maturity factor
      const reponses = diag?.reponses ?? Array(10).fill(null)
      const { mf, domaines } = computeScore(reponses)
      setDiagMf(mf)

      // Weakest domain
      const domList = [
        { label: domaines.gouvernance.label, score: domaines.gouvernance.score, answered: domaines.gouvernance.answered },
        { label: domaines.donnees.label,     score: domaines.donnees.score,     answered: domaines.donnees.answered },
        { label: domaines.securite.label,    score: domaines.securite.score,    answered: domaines.securite.answered },
      ].filter(d => d.answered > 0)
      if (domList.length > 0) setWeakestDomain(domList.reduce((a, b) => b.score < a.score ? b : a))

      // Task statuses
      const statMap: Record<number, string> = {}
      taches.forEach((t: { tacheId: number; statut: string }) => { statMap[t.tacheId] = t.statut })
      setTacheStatuts(statMap)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const toggle = async (tacheId: number) => {
    setAssigning(tacheId)
    try {
      const next = tacheStatuts[tacheId] === 'COMPLETE' ? 'A_FAIRE' : 'COMPLETE'
      await fetch('/api/taches', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tacheId, statut: next }) })
      setTacheStatuts(prev => ({ ...prev, [tacheId]: next }))
    } finally { setAssigning(null) }
  }

  if (loading) return <div className="max-w-5xl mx-auto pt-8 text-[12px] text-[#6B7A99] animate-pulse">Calcul du plan en cours...</div>

  const completed   = Object.values(tacheStatuts).filter(s => s === 'COMPLETE').length
  const budgetCfg   = getBudgetConfig(empSize)
  const ctxMsg      = getContextMessage(budget, empSize, skills, plan.nbAbsorbed, plan.legalCovered, plan.legalTotal)

  // 3-bloc layout: absorbed (0$) | paid-in-budget | phase2 accordion
  const absorbedTasks  = plan.tasks.filter(t => t.mode === 'absorbe' || t.costZero)
  const paidInBudget   = plan.tasks.filter(t => t.mode !== 'absorbe' && !t.costZero)
  const phase2Tasks    = plan.excluded
  const phase2Cost     = phase2Tasks.reduce((s, t) => s + t.cost, 0)

  const SKILL_LABELS: { key: keyof Skills; label: string }[] = [
    { key: 'juriste',    label: 'Juriste' },
    { key: 'ti',         label: 'TI' },
    { key: 'rh',         label: 'RH' },
    { key: 'compliance', label: 'Compliance' },
    { key: 'direction',  label: 'Direction' },
  ]

  const allTasks = [...plan.tasks, ...plan.excluded]
  const nbCritiques  = allTasks.filter(t => t.niveau === 'legal').length
  const nbImportants = allTasks.filter(t => t.niveau === 'cai').length
  const nbOptionnels = allTasks.filter(t => t.niveau === 'iso' || t.niveau === 'rec').length

  return (
    <div className="max-w-6xl mx-auto">
      <FlowGuidanceBanner
        step={4}
        titre="Plan d'action"
        sousTitre="Obligations priorisées"
        temps="2 minutes"
        detail="Actions triées : Critique · Important · Optionnel selon votre profil. L'optimiseur ajuste le plan en temps réel selon votre budget."
      />

      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h1 className="text-xl font-light text-[#0F1728]">Plan de remédiation</h1>
          <p className="text-[12px] text-[#6B7A99] mt-1">35 actions · Algorithme RCPSP · Budget-first · {completed}/35 complétées</p>
        </div>
        <ExportPDFButton variant="outline" label="Rapport PDF" />
      </div>

      {/* Plan summary KPIs */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 flex gap-3">
          <DollarSign size={16} className="text-[#1A7F5A] flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">Coût total du plan</div>
            <div className="text-[18px] font-bold font-mono text-[#0F1728]">{FMT(plan.budgetUtilise)}</div>
            <div className="text-[10px] text-[#6B7A99] flex gap-2 flex-wrap mt-0.5">
              <span className="text-[#1A7F5A]">{FMT(plan.mobilisationInterne)} absorbé</span>
              <span>· {FMT(plan.totExt)} si tout ext.</span>
            </div>
          </div>
        </div>
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 flex gap-3">
          <Clock size={16} className="text-[#1E3A5F] flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">Durée totale</div>
            <div className="text-[18px] font-bold font-mono text-[#0F1728]">{plan.ganttStats.moisTotal} mois</div>
            <div className="text-[10px] text-[#6B7A99] flex gap-2 mt-0.5">
              <span className="line-through">{Math.ceil(plan.ganttStats.dureeSansParallele / 22)} mois séq.</span>
              <span className="text-[#1A7F5A]">+{plan.ganttStats.gainMois} mois économisés</span>
            </div>
          </div>
        </div>
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 flex gap-3">
          <Target size={16} style={{ color: '#92400E' }} className="flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">Par priorité</div>
            <div className="text-[18px] font-bold font-mono text-[#0F1728]">{allTasks.length} tâches</div>
            <div className="text-[10px] flex gap-2 mt-0.5">
              <span className="text-[#B91C1C] font-semibold">{nbCritiques} crit.</span>
              <span className="text-[#B45309] font-semibold">{nbImportants} imp.</span>
              <span className="text-[#6B7A99]">{nbOptionnels} opt.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weakest domain banner */}
      {weakestDomain && weakestDomain.score < 70 && (
        <div className={`mb-4 flex items-center gap-2 px-3 py-2.5 rounded-lg border text-[11px] ${
          weakestDomain.score < 40 ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]' : 'bg-[#FFF7ED] border-[#FED7AA] text-[#B45309]'
        }`}>
          <span className="font-semibold">Domaine le plus à risque : {weakestDomain.label} ({weakestDomain.score}%)</span>
          <span className="text-[#6B7A99] ml-1">— Les tâches de ce domaine sont prioritaires dans votre plan.</span>
        </div>
      )}

      {/* ══ OPTIMISEUR ══ */}
      <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Optimiseur de budget</div>
          <div className="text-[9px] text-[#1A7F5A]">Le plan se recalcule en temps réel</div>
        </div>

        {/* Budget slider */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-medium text-[#3D4F6B]">Budget disponible</label>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setBudget(b => Math.max(0, b - 5000))} className="text-[9px] text-[#6B7A99] border border-[#E4E8EF] px-1.5 py-0.5 rounded hover:border-[#0057D9]">- 5k</button>
              <input
                type="number"
                value={budget}
                onChange={e => setBudget(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-24 border border-[#E4E8EF] rounded px-2 py-0.5 text-[11px] font-mono text-right focus:border-[#0057D9] outline-none"
              />
              <button onClick={() => setBudget(b => b + 5000)} className="text-[9px] text-[#6B7A99] border border-[#E4E8EF] px-1.5 py-0.5 rounded hover:border-[#0057D9]">+ 5k</button>
            </div>
          </div>
          <input
            type="range" min={0} max={budgetCfg.max} step={budgetCfg.step}
            value={Math.min(budget, budgetCfg.max)}
            onChange={e => setBudget(parseInt(e.target.value))}
            className="w-full accent-[#0057D9]"
          />
          <div className="flex justify-between text-[9px] text-[#6B7A99] mt-0.5">
            <span>0 $</span>
            <span className={`font-medium ${budget === 0 ? 'text-[#B91C1C]' : budget < 25000 ? 'text-[#B45309]' : budget < 75000 ? 'text-[#3D4F6B]' : 'text-[#1A7F5A]'}`}>
              {budget === 0 ? 'Aucun budget' : budget < 25000 ? 'Budget serré' : budget < 75000 ? 'Budget modéré' : 'Budget optimal'}
            </span>
            <span>{FMT(budgetCfg.max)}</span>
          </div>
        </div>

        {/* Strategy selector */}
        <div className="mb-3">
          <label className="block text-[10px] font-medium text-[#3D4F6B] mb-1.5">Stratégie</label>
          <div className="flex gap-2">
            {([
              { v: 'obligations', label: 'Maximiser les obligations' },
              { v: 'cost',        label: 'Minimiser le coût' },
              { v: 'duration',    label: 'Minimiser la durée' },
            ] as { v: Strategy; label: string }[]).map(s => (
              <button
                key={s.v}
                onClick={() => setStrategy(s.v)}
                className={`flex-1 py-1 text-[10px] rounded border transition-colors ${
                  strategy === s.v
                    ? 'bg-[#0057D9] border-[#0057D9] text-white font-medium'
                    : 'bg-[#F8F9FC] border-[#E4E8EF] text-[#6B7A99] hover:border-[#0057D9]'
                }`}
              >
                {strategy === s.v ? '● ' : '○ '}{s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Skills checkboxes */}
        <div className="mb-3">
          <label className="block text-[10px] font-medium text-[#3D4F6B] mb-1.5">Ressources internes disponibles</label>
          <div className="flex flex-wrap gap-2">
            {SKILL_LABELS.map(({ key, label }) => (
              <label key={key} className={`flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer text-[11px] transition-colors ${
                skills[key] ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0057D9]' : 'bg-[#F8F9FC] border-[#E4E8EF] text-[#6B7A99] hover:border-[#0057D9]'
              }`}>
                <input type="checkbox" checked={skills[key]} onChange={e => setSkills(prev => ({ ...prev, [key]: e.target.checked }))} className="hidden" />
                <span>{skills[key] ? '✓' : '○'}</span>{label}
              </label>
            ))}
          </div>
        </div>

        {/* Live stats — detailed breakdown */}
        <div className="border-t border-[#F4F5F7] pt-3 space-y-1.5">
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <div className="flex items-center justify-between bg-[#F0FDF4] rounded px-2 py-1.5">
              <span className="text-[#1A7F5A]">Absorbées (0 $)</span>
              <span className="font-mono font-semibold text-[#1A7F5A]">{plan.nbAbsorbed} tâches</span>
            </div>
            <div className="flex items-center justify-between bg-[#EFF6FF] rounded px-2 py-1.5">
              <span className="text-[#0057D9]">Internes</span>
              <span className="font-mono font-semibold text-[#0057D9]">{plan.nbInternes} tâches</span>
            </div>
            <div className="flex items-center justify-between bg-[#FFF7ED] rounded px-2 py-1.5">
              <span className="text-[#B45309]">Externes</span>
              <span className="font-mono font-semibold text-[#B45309]">{plan.nbExternes} tâches</span>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            <div>
              <div className="text-[9px] text-[#6B7A99] mb-0.5">Dans le budget</div>
              <div className="text-[14px] font-mono font-semibold text-[#0F1728]">{plan.tasks.length}<span className="text-[10px] text-[#6B7A99]">/35</span></div>
            </div>
            <div>
              <div className="text-[9px] text-[#6B7A99] mb-0.5">Obligations couvertes</div>
              <div className="text-[14px] font-mono font-semibold text-[#0F1728]">{plan.legalCovered}<span className="text-[10px] text-[#6B7A99]">/{plan.legalTotal}</span></div>
            </div>
            <div>
              <div className="text-[9px] text-[#6B7A99] mb-0.5">Budget utilisé</div>
              <div className="text-[14px] font-mono font-semibold text-[#0F1728]">{FMT(plan.budgetUtilise)}<span className="text-[10px] text-[#6B7A99]"> / {FMT(budget)}</span></div>
            </div>
            <div>
              <div className="text-[9px] text-[#6B7A99] mb-0.5">Économies vs tout ext.</div>
              <div className="text-[14px] font-mono font-semibold text-[#1A7F5A]">{FMT(plan.economieVsToutExt)}</div>
            </div>
          </div>
          {plan.rebasculees.length > 0 && (
            <div className="text-[9px] text-[#7C3AED] bg-[#F5F3FF] border border-[#DDD6FE] rounded px-2 py-1.5">
              {plan.rebasculees.length} tâche{plan.rebasculees.length > 1 ? 's' : ''} rebasculée{plan.rebasculees.length > 1 ? 's' : ''} ext→int pour respecter le budget
            </div>
          )}
        </div>

        {/* Contextual message */}
        <div className={`mt-3 px-3 py-2 rounded text-[11px] ${budget === 0 ? 'bg-[#FEF2F2] text-[#B91C1C]' : budget < 25000 ? 'bg-[#FFF7ED] text-[#B45309]' : 'bg-[#F0FDF4] text-[#1A7F5A]'}`}>
          {ctxMsg}
        </div>
      </div>

      {/* ══ SUGGESTIONS ══ */}
      {plan.suggestions.length > 0 && (
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 mb-4">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">
            {plan.suggestions.length} façon{plan.suggestions.length > 1 ? 's' : ''} d&apos;optimiser davantage
          </div>
          <div className="space-y-2">
            {plan.suggestions.map((s: Suggestion, i: number) => (
              <div key={i} className={`flex items-start gap-3 p-2.5 rounded border text-[11px] ${
                s.type === 'skill'     ? 'bg-[#F0FDF4] border-[#BBF7D0]' :
                s.type === 'budget'   ? 'bg-[#EFF6FF] border-[#BFDBFE]' :
                                        'bg-[#F5F3FF] border-[#DDD6FE]'
              }`}>
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded mt-0.5 flex-shrink-0 ${
                  s.type === 'skill'  ? 'bg-[#BBF7D0] text-[#1A7F5A]' :
                  s.type === 'budget' ? 'bg-[#BFDBFE] text-[#0057D9]' :
                                        'bg-[#DDD6FE] text-[#7C3AED]'
                }`}>{s.type === 'skill' ? 'RH' : s.type === 'budget' ? '$' : 'T'}</span>
                <div className="flex-1">
                  <div className="font-medium text-[#0F1728]">{s.label}</div>
                  <div className="text-[10px] text-[#3D4F6B] mt-0.5">{s.detail}</div>
                </div>
                <span className="text-[10px] font-semibold text-[#1A7F5A] whitespace-nowrap">{s.gain}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gantt */}
      {plan.tasks.length > 0 && (
        <GanttChart tasks={plan.tasks} stats={plan.ganttStats} />
      )}

      {/* ── BLOC 1 + 2 : 2 columns ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">

        {/* BLOC 1 — Gratuit (0 $) */}
        <div className="flex flex-col">
          <div className="rounded-t-lg border-x border-t px-3 py-2.5 bg-[#F0FDF4] border-[#BBF7D0]">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="w-2 h-2 rounded-full bg-[#1A7F5A]" />
              <span className="text-[11px] font-semibold text-[#1A7F5A]">Faire maintenant · 0 $</span>
              <span className="ml-auto text-[10px] text-[#6B7A99]">{absorbedTasks.length} actions</span>
            </div>
            <div className="text-[9px] text-[#6B7A99]">Ces actions ne coûtent rien — faites-les cette semaine</div>
          </div>
          <div className="flex-1 border border-[#E4E8EF] rounded-b-lg p-2.5 space-y-2 bg-[#FAFBFC]" style={{ minHeight: '200px' }}>
            {absorbedTasks.length === 0 ? (
              <div className="text-[10px] text-[#6B7A99] text-center py-6">Aucune tâche absorbable avec les ressources actuelles</div>
            ) : absorbedTasks.map(t => (
              <TaskCard
                key={t.id}
                t={t as ScheduledTask}
                done={tacheStatuts[t.id] === 'COMPLETE'}
                onToggle={() => toggle(t.id)}
                assigning={assigning === t.id}
              />
            ))}
          </div>
        </div>

        {/* BLOC 2 — Dans le budget */}
        <div className="flex flex-col">
          <div className="rounded-t-lg border-x border-t px-3 py-2.5 bg-[#EFF6FF] border-[#BFDBFE]">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="w-2 h-2 rounded-full bg-[#0057D9]" />
              <span className="text-[11px] font-semibold text-[#0057D9]">Dans votre budget · {FMT(plan.budgetUtilise)}</span>
              <span className="ml-auto text-[10px] text-[#6B7A99]">{paidInBudget.length} actions</span>
            </div>
            <div className="text-[9px] text-[#6B7A99]">Triées par priorité légale · budget restant : {FMT(Math.max(0, budget - plan.budgetUtilise))}</div>
            {/* Budget progress bar */}
            <div className="mt-1.5 h-1 bg-white/60 rounded-full overflow-hidden">
              <div className="h-full bg-[#0057D9] rounded-full" style={{ width: `${budget > 0 ? Math.min(100, (plan.budgetUtilise / budget) * 100) : 0}%` }} />
            </div>
          </div>
          <div className="flex-1 border border-[#E4E8EF] rounded-b-lg p-2.5 space-y-2 bg-[#FAFBFC]" style={{ minHeight: '200px' }}>
            {paidInBudget.length === 0 ? (
              <div className="text-[10px] text-[#6B7A99] text-center py-6">
                {budget === 0 ? 'Augmentez le budget pour inclure des tâches payantes' : 'Toutes les tâches sont absorbées à 0 $'}
              </div>
            ) : paidInBudget.map(t => (
              <TaskCard
                key={t.id}
                t={t as ScheduledTask}
                done={tacheStatuts[t.id] === 'COMPLETE'}
                onToggle={() => toggle(t.id)}
                assigning={assigning === t.id}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── BLOC 3 — Phase 2 accordion ── */}
      {phase2Tasks.length > 0 && (
        <div className="border border-[#E4E8EF] rounded-lg mb-4 overflow-hidden">
          <button
            onClick={() => setShowPhase2(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[11px] text-[#6B7A99] hover:bg-[#F8F9FC] transition-colors"
          >
            <div className="flex items-center gap-2">
              <span>{showPhase2 ? '▲' : '▸'}</span>
              <span className="font-medium text-[#3D4F6B]">Phase 2 — Quand votre budget le permet</span>
              <span className="text-[10px]">({phase2Tasks.length} tâches)</span>
            </div>
            <span className="font-mono text-[#B45309]">Budget additionnel requis : {FMT(phase2Cost)}</span>
          </button>
          {showPhase2 && (
            <div className="border-t border-[#E4E8EF] p-2.5 grid grid-cols-1 md:grid-cols-2 gap-2 bg-[#FAFBFC]">
              {phase2Tasks.map(t => (
                <TaskCard
                  key={t.id}
                  t={t as ScheduledTask}
                  done={tacheStatuts[t.id] === 'COMPLETE'}
                  onToggle={() => toggle(t.id)}
                  assigning={assigning === t.id}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ TABLEAU COMPARATIF ══ */}
      <div className="bg-white border border-[#E4E8EF] rounded-lg mb-4">
        <button
          onClick={() => setShowTable(v => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide hover:bg-[#F8F9FC]"
        >
          <span>Tableau comparatif interne / externe</span>
          <span>{showTable ? '▲' : '▼'}</span>
        </button>
        {showTable && (
          <div className="overflow-x-auto border-t border-[#E4E8EF]">
            <table className="w-full text-[10px]">
              <thead className="bg-[#F4F5F7]">
                <tr>
                  <th className="text-left px-3 py-2 text-[#6B7A99] font-medium">Tâche</th>
                  <th className="text-right px-3 py-2 text-[#6B7A99] font-medium">Interne</th>
                  <th className="text-right px-3 py-2 text-[#6B7A99] font-medium">Externe</th>
                  <th className="text-right px-3 py-2 text-[#6B7A99] font-medium">Choix</th>
                  <th className="text-right px-3 py-2 text-[#1A7F5A] font-medium">Économie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F5F7]">
                {[...plan.tasks, ...plan.excluded].map(t => {
                  const mb2 = MODE_BADGE[t.mode] ?? MODE_BADGE.externe
                  return (
                    <tr key={t.id} className="hover:bg-[#FAFBFC]">
                      <td className="px-3 py-1.5 text-[#3D4F6B]">{t.name}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-[#6B7A99]">
                        {t.mode === 'absorbe' ? <span className="text-[#1A7F5A]">0 $</span> : FMT(t.costInt)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-[#6B7A99]">{FMT(t.costExt)}</td>
                      <td className="px-3 py-1.5 text-right">
                        <span className={`px-1.5 py-0.5 rounded border text-[8px] font-medium ${mb2.cls}`}>{mb2.label}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {t.economie > 0 ? <span className="text-[#1A7F5A]">{FMT(t.economie)}</span> : <span className="text-[#6B7A99]">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="bg-[#F4F5F7] font-semibold">
                <tr>
                  <td className="px-3 py-2 text-[#0F1728]">TOTAL</td>
                  <td className="px-3 py-2 text-right font-mono text-[#6B7A99]">
                    {FMT([...plan.tasks, ...plan.excluded].reduce((s, t) => s + t.costInt, 0))}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-[#6B7A99]">
                    {FMT([...plan.tasks, ...plan.excluded].reduce((s, t) => s + t.costExt, 0))}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-[#0057D9]">
                    {FMT(plan.budgetUtilise)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-[#1A7F5A]">
                    {FMT(plan.economieVsToutExt)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded-lg p-3 mb-4 text-[10px] text-[#6B7A99] flex flex-wrap gap-4">
        <span>✓ Données séparées par organisation</span>
        <span>✓ Accès sécurisé par authentification</span>
        <span>✓ Export PDF par dossier client</span>
      </div>

      <FlowNav
        prev={{ href: '/ecarts', label: 'Analyse des écarts' }}
        next={{ href: '/couts', label: 'Simulation budget' }}
      />
      <MethodologieFooter />
    </div>
  )
}
