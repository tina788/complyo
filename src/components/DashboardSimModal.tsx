'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Sliders, X, Check, AlertTriangle, TrendingDown, Save } from 'lucide-react'
import { TASKS } from '@/lib/loi25'
import { buildOptimalPlan } from '@/lib/calcul'
import { computeScore, getFactors } from '@/lib/scores'
import type { OptimalPlan } from '@/lib/calcul'

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

interface Props {
  initBudget: number
}

interface SimMetrics {
  plan: OptimalPlan
  legalCovered: number
  legalTotal: number
  savings: number
  budgetUtilise: number
  budgetRestant: number
  nbTaches: number
}

function getMessageSimulation(budget: number, covered: number, total: number, savings: number) {
  const pct = total > 0 ? Math.round((covered / total) * 100) : 0
  if (covered === total) {
    return {
      type: 'success' as const,
      text: `Budget suffisant — ${covered}/${total} obligations légales couvertes. Économies estimées : ${FMT(savings)} vs 100 % externalisé.`,
    }
  }
  if (pct >= 70) {
    return {
      type: 'warning' as const,
      text: `Ce budget couvre ${pct} % des obligations légales (${covered}/${total}). ${total - covered} obligation(s) à risque non couvertes.`,
    }
  }
  return {
    type: 'danger' as const,
    text: `Budget insuffisant — seulement ${covered}/${total} obligations couvertes (${pct} %). Exposition légale élevée selon Art. 93 Loi 25.`,
  }
}

const PALIERS = [25000, 50000, 75000, 100000, 150000, 200000]

export function DashboardSimModal({ initBudget }: Props) {
  const router = useRouter()
  const [showSim, setShowSim] = useState(false)
  const [simBudget, setSimBudget] = useState(initBudget)
  const [metrics, setMetrics] = useState<SimMetrics | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const computeSim = useCallback(async (budget: number) => {
    setLoading(true)
    try {
      const [orgRes, diagRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
      ])
      const org = orgRes?.org ?? {}
      const reponses = diagRes?.diagnostic?.reponses ?? Array(10).fill(null)
      const { mf } = computeScore(reponses)
      const fac = getFactors(
        org?.employes ?? '',
        org?.itComplexite ?? 'modere',
        org?.transferts ?? 'non',
        mf,
      )
      const skills = {
        juriste: org?.hasJuriste ?? false,
        ti: org?.hasTI ?? false,
        rh: org?.hasRH ?? false,
        compliance: org?.hasCompliance ?? false,
        direction: org?.hasDirection ?? false,
      }
      const plan = buildOptimalPlan(
        TASKS, fac, budget,
        org?.delaiMois ?? 12,
        org?.employesDispos ?? 3,
        org?.employes ?? '11-50',
        skills,
        null,
      )
      setMetrics({
        plan,
        legalCovered: plan.legalCovered,
        legalTotal: plan.legalTotal,
        savings: plan.savings,
        budgetUtilise: plan.budgetUtilise,
        budgetRestant: plan.budgetRestant,
        nbTaches: plan.tasks.length,
      })
    } finally {
      setLoading(false)
    }
  }, [])

  const handleOpen = useCallback(() => {
    setShowSim(true)
    setSimBudget(initBudget)
    setSaved(false)
    computeSim(initBudget)
  }, [initBudget, computeSim])

  const handleBudgetChange = useCallback((b: number) => {
    setSimBudget(b)
    setSaved(false)
    computeSim(b)
  }, [computeSim])

  const updateBudget = useCallback(async () => {
    setSaving(true)
    try {
      await fetch('/api/organisation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget: simBudget }),
      })
      setSaved(true)
      setTimeout(() => {
        setShowSim(false)
        router.refresh()
      }, 800)
    } finally {
      setSaving(false)
    }
  }, [simBudget, router])

  const msg = metrics
    ? getMessageSimulation(simBudget, metrics.legalCovered, metrics.legalTotal, metrics.savings)
    : null

  const msgColors = {
    success: { bg: '#F0FDF4', border: '#BBF7D0', text: '#1A7F5A', icon: Check },
    warning: { bg: '#FFF7ED', border: '#FED7AA', text: '#B45309', icon: AlertTriangle },
    danger:  { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C', icon: AlertTriangle },
  }

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={handleOpen}
        className="flex items-center gap-1.5 text-[10px] font-semibold px-3 py-1.5 rounded transition-opacity hover:opacity-80"
        style={{ background: '#1A7F5A18', color: '#34D399', border: '1px solid #1A7F5A30' }}
      >
        <Sliders size={11} />
        Simuler le budget
      </button>

      {/* Modal overlay */}
      {showSim && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15,23,40,0.7)', backdropFilter: 'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) setShowSim(false) }}
        >
          <div
            className="w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
            style={{ background: '#FAFBFC', border: '1px solid #E4E8EF' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E8EF]">
              <div className="flex items-center gap-2">
                <Sliders size={16} className="text-[#0057D9]" />
                <span className="text-[14px] font-semibold text-[#0F1728]">Simulation de budget</span>
              </div>
              <button
                onClick={() => setShowSim(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#E4E8EF] transition-colors"
              >
                <X size={14} className="text-[#6B7A99]" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {/* Slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-semibold text-[#6B7A99] uppercase tracking-wide">
                    Budget alloué à la conformité
                  </span>
                  <span className="text-[18px] font-mono font-bold text-[#0057D9]">{FMT(simBudget)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300000}
                  step={5000}
                  value={simBudget}
                  onChange={e => handleBudgetChange(Number(e.target.value))}
                  className="w-full accent-[#0057D9] mb-3"
                />
                {/* Palier shortcuts */}
                <div className="flex gap-1.5 flex-wrap">
                  {PALIERS.map(v => (
                    <button
                      key={v}
                      onClick={() => handleBudgetChange(v)}
                      className={`text-[9px] px-2.5 py-1 rounded-full border transition-colors ${
                        simBudget === v
                          ? 'bg-[#0057D9] text-white border-[#0057D9]'
                          : 'border-[#E4E8EF] text-[#6B7A99] hover:border-[#0057D9] hover:text-[#0057D9]'
                      }`}
                    >
                      {v >= 1000 ? `${v / 1000}k$` : `${v}$`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Budget 3-row table */}
              {metrics && !loading && (
                <div className="rounded-xl border border-[#E4E8EF] overflow-hidden">
                  {[
                    {
                      label: 'Budget disponible',
                      val: FMT(simBudget),
                      color: '#0F1728',
                      note: 'Enveloppe allouée à la conformité',
                    },
                    {
                      label: 'Budget optimal (obligations légales)',
                      val: FMT(metrics.budgetUtilise),
                      color: metrics.budgetUtilise <= simBudget ? '#1A7F5A' : '#B91C1C',
                      note: `${metrics.nbTaches} tâches planifiées · ${FMT(metrics.savings)} éco. vs externe`,
                    },
                    {
                      label: 'Budget restant',
                      val: FMT(Math.max(0, simBudget - metrics.budgetUtilise)),
                      color: simBudget >= metrics.budgetUtilise ? '#1A7F5A' : '#B91C1C',
                      note: simBudget >= metrics.budgetUtilise ? 'Disponible pour Phase 2' : 'Déficit — augmenter le budget',
                    },
                  ].map((row, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between px-4 py-3 ${i < 2 ? 'border-b border-[#E4E8EF]' : ''}`}
                      style={{ background: i === 0 ? '#FAFBFC' : 'white' }}
                    >
                      <div>
                        <div className="text-[11px] font-medium text-[#0F1728]">{row.label}</div>
                        <div className="text-[9px] text-[#9CA3AF] mt-0.5">{row.note}</div>
                      </div>
                      <div className="text-[14px] font-mono font-bold" style={{ color: row.color }}>
                        {row.val}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Loading state */}
              {loading && (
                <div className="rounded-xl border border-[#E4E8EF] p-6 text-center">
                  <div className="text-[11px] text-[#9CA3AF] animate-pulse">Calcul en cours…</div>
                </div>
              )}

              {/* Message */}
              {msg && !loading && (() => {
                const c = msgColors[msg.type]
                const Icon = c.icon
                return (
                  <div
                    className="flex items-start gap-2.5 rounded-xl px-4 py-3 border"
                    style={{ background: c.bg, borderColor: c.border }}
                  >
                    <Icon size={13} className="flex-shrink-0 mt-0.5" style={{ color: c.text }} />
                    <p className="text-[11px] leading-relaxed" style={{ color: c.text }}>{msg.text}</p>
                  </div>
                )
              })()}

              {/* Obligations bar */}
              {metrics && !loading && (
                <div>
                  <div className="flex justify-between text-[10px] mb-1.5">
                    <span className="text-[#6B7A99]">Obligations légales couvertes</span>
                    <span className="font-mono font-semibold text-[#0F1728]">
                      {metrics.legalCovered} / {metrics.legalTotal}
                    </span>
                  </div>
                  <div className="h-3 bg-[#E4E8EF] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${metrics.legalTotal > 0 ? Math.round((metrics.legalCovered / metrics.legalTotal) * 100) : 0}%`,
                        background:
                          metrics.legalCovered === metrics.legalTotal ? '#1A7F5A'
                          : metrics.legalCovered > metrics.legalTotal * 0.7 ? '#B45309'
                          : '#B91C1C',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-[#E4E8EF] bg-[#FAFBFC]">
              <span className="text-[9px] text-[#9CA3AF]">
                Estimation ±20 % · Données au 1er avril 2026 · Non un avis juridique
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSim(false)}
                  className="text-[11px] px-3 py-1.5 rounded-lg border border-[#E4E8EF] text-[#6B7A99] hover:bg-[#E4E8EF] transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={updateBudget}
                  disabled={saving || saved}
                  className="flex items-center gap-1.5 text-[11px] font-semibold px-4 py-1.5 rounded-lg transition-colors disabled:opacity-60"
                  style={{ background: saved ? '#1A7F5A' : '#0057D9', color: 'white' }}
                >
                  {saved ? <><Check size={12} /> Enregistré</> : saving ? 'Enregistrement…' : <><Save size={12} /> Appliquer ce budget</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
