'use client'

import { useState, useEffect, useCallback } from 'react'
import { TASKS } from '@/lib/loi25'
import { buildOptimalPlan } from '@/lib/calcul'
import { computeScore, getFactors } from '@/lib/scores'

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

interface Props {
  initBudget: number
}

export function DashboardBudgetSimulator({ initBudget }: Props) {
  const [budget, setBudget] = useState(initBudget)
  const [metrics, setMetrics] = useState<{
    absorbe: number; interne: number; externe: number; total: number
    legalCovered: number; legalTotal: number; nbTaches: number; savings: number
  } | null>(null)

  const compute = useCallback(async (b: number) => {
    try {
      const [orgRes, diagRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
      ])
      const org = orgRes?.org ?? {}
      const reponses = diagRes?.diagnostic?.reponses ?? Array(10).fill(null)
      const { mf } = computeScore(reponses)
      const fac = getFactors(org?.employes ?? '', org?.itComplexite ?? 'modere', org?.transferts ?? 'non', mf)
      const skills = {
        juriste: org?.hasJuriste ?? false, ti: org?.hasTI ?? false,
        rh: org?.hasRH ?? false, compliance: org?.hasCompliance ?? false, direction: org?.hasDirection ?? false,
      }
      const plan = buildOptimalPlan(TASKS, fac, b, org?.delaiMois ?? 12, org?.employesDispos ?? 3, org?.employes ?? '11-50', skills, null)
      const absorbe = plan.tasks.filter(t => t.mode === 'absorbe').reduce((s, t) => s + t.valorisation, 0)
      const interne = plan.tasks.filter(t => t.mode.includes('interne')).reduce((s, t) => s + t.cost, 0)
      const externe = plan.tasks.filter(t => t.mode.includes('externe')).reduce((s, t) => s + t.cost, 0)
      setMetrics({
        absorbe, interne, externe, total: plan.budgetUtilise,
        legalCovered: plan.legalCovered, legalTotal: plan.legalTotal,
        nbTaches: plan.tasks.length, savings: plan.savings,
      })
    } catch { /* ignore */ }
  }, [])

  useEffect(() => { compute(budget) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (b: number) => {
    setBudget(b)
    compute(b)
  }

  const paliers = [10000, 25000, 50000, 100000, 150000, 200000]

  return (
    <div>
      {/* Slider */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Simulation budget</span>
          <span className="text-[14px] font-mono font-semibold text-[#0057D9]">{FMT(budget)}</span>
        </div>
        <input
          type="range"
          min={0} max={250000} step={5000}
          value={budget}
          onChange={e => handleChange(Number(e.target.value))}
          className="w-full accent-[#0057D9] mb-2"
        />
        <div className="flex gap-1 flex-wrap">
          {paliers.map(v => (
            <button
              key={v}
              onClick={() => handleChange(v)}
              className={`text-[9px] px-2 py-1 rounded border transition-colors ${
                budget === v ? 'bg-[#0057D9] text-white border-[#0057D9]' : 'border-[#E4E8EF] text-[#6B7A99] hover:border-[#0057D9] hover:text-[#0057D9]'
              }`}
            >
              {v >= 1000 ? `${v / 1000}k$` : `${v}$`}
            </button>
          ))}
        </div>
      </div>

      {/* Décomposition coût */}
      {metrics && (
        <>
          <div className="grid grid-cols-4 gap-2 mb-4">
            {[
              { label: 'Absorbé', val: metrics.absorbe, color: '#1A7F5A', bg: '#F0FDF4', border: '#BBF7D0', note: 'Valorisation interne' },
              { label: 'Interne', val: metrics.interne, color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', note: 'Coût ressources int.' },
              { label: 'Externe', val: metrics.externe, color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE', note: 'Consult. & prestataires' },
              { label: 'Total net', val: metrics.total, color: '#0F1728', bg: '#F9FAFB', border: '#E4E8EF', note: `Éco. ${FMT(metrics.savings)} vs ext.` },
            ].map(k => (
              <div key={k.label} className="rounded-lg p-3 border text-center" style={{ background: k.bg, borderColor: k.border }}>
                <div className="text-[9px] font-semibold uppercase tracking-wide mb-1" style={{ color: k.color }}>{k.label}</div>
                <div className="text-[13px] font-mono font-bold" style={{ color: k.color }}>{FMT(k.val)}</div>
                <div className="text-[8px] mt-0.5" style={{ color: '#6B7A99' }}>{k.note}</div>
              </div>
            ))}
          </div>

          {/* Barre obligations couvertes */}
          <div className="bg-[#F9FAFB] border border-[#E4E8EF] rounded-lg p-3">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] text-[#6B7A99]">Obligations légales couvertes à ce budget</span>
              <span className="text-[11px] font-mono font-semibold text-[#0F1728]">
                {metrics.legalCovered} / {metrics.legalTotal}
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#E4E8EF] rounded-full overflow-hidden mb-1">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round((metrics.legalCovered / metrics.legalTotal) * 100)}%`,
                  background: metrics.legalCovered === metrics.legalTotal ? '#1A7F5A' : metrics.legalCovered > metrics.legalTotal * 0.7 ? '#B45309' : '#B91C1C',
                }}
              />
            </div>
            <div className="flex justify-between text-[9px]">
              <span className="text-[#1A7F5A] font-medium">{metrics.legalCovered} couvertes · {metrics.nbTaches} tâches au total</span>
              <span className="text-[#B91C1C] font-medium">{metrics.legalTotal - metrics.legalCovered} non couvertes</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
