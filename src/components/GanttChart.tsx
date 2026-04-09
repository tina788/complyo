'use client'

import { useState, useMemo, useRef } from 'react'
import { GitBranch, Zap, AlertTriangle, Scale, Download, X, Check } from 'lucide-react'
import type { OptimalPlan, ScheduledTask } from '@/lib/calcul'
import { planifier, optimiserDuree, getMaxParallel } from '@/lib/planificateur'
import { RATES, WD } from '@/lib/loi25'

// ── Formatters ────────────────────────────────────────────────────────────────

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

const FMT_K = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} M$`
  : n >= 1000 ? `${Math.round(n / 1000)} k$`
  : `${n} $`

// ── Priority helpers ──────────────────────────────────────────────────────────

type PrioriteType = 'critique' | 'important' | 'optionnel'

function getPriorite(niveau: string): PrioriteType {
  if (niveau === 'legal') return 'critique'
  if (niveau === 'cai') return 'important'
  return 'optionnel'
}

const PRIO_CFG: Record<PrioriteType, { label: string; barre: string; fond: string; text: string; border: string }> = {
  critique:  { label: 'Critique',  barre: '#EF4444', fond: '#FEF2F2', text: '#991B1B', border: '#FECACA' },
  important: { label: 'Important', barre: '#F59E0B', fond: '#FFFBEB', text: '#92400E', border: '#FEF3C7' },
  optionnel: { label: 'Optionnel', barre: '#6B7A99', fond: '#F4F5F7', text: '#4A5568', border: '#E4E8EF' },
}

// ── Phase colors ──────────────────────────────────────────────────────────────

const PHASE_COLOR: Record<string, string> = {
  'Gouvernance':    '#3B82F6',
  'Cartographie':   '#10B981',
  'Gap Analysis':   '#F59E0B',
  'Implémentation': '#8B5CF6',
  'Sécurité':       '#EF4444',
  'Documentation':  '#6366F1',
  'Formation':      '#14B8A6',
  'Incidents':      '#F97316',
}

// ── Enriched task type ────────────────────────────────────────────────────────

type EnrichedTask = ScheduledTask & {
  moisDebut: number
  moisFin: number
  estCritique: boolean
  parallelAvec: number[]
  margeJours: number
  priorite: PrioriteType
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface GanttChartProps {
  plan: OptimalPlan
  budget: number
  orgNom?: string
  onBudgetChange: (b: number) => void
}

// ─────────────────────────────────────────────────────────────────────────────

export function GanttChart({ plan, budget, orgNom, onBudgetChange }: GanttChartProps) {
  const [zoom, setZoom] = useState<'semaine' | 'mois'>('mois')
  const [showCritique, setShowCritique] = useState(true)
  const [showImportant, setShowImportant] = useState(true)
  const [showOptionnel, setShowOptionnel] = useState(true)
  const [selectedTask, setSelectedTask] = useState<EnrichedTask | null>(null)
  const ganttRef = useRef<HTMLDivElement>(null)

  const today = new Date()
  const monthLabel = (i: number) => {
    const d = new Date(today)
    d.setMonth(d.getMonth() + i)
    return d.toLocaleDateString('fr-CA', { month: 'short', year: '2-digit' })
  }

  // ── Enrich tasks with CPM data ──────────────────────────────────────────────

  const enrichedTasks = useMemo((): EnrichedTask[] => {
    const planTasks = plan.tasks.map(t => ({
      id: t.id, name: t.name, dur: Math.max(1, t.dur), dep: t.dep,
    }))
    const maxP = getMaxParallel(plan.empSize)
    const { planning } = planifier(planTasks, maxP)
    const cpmById = new Map(planning.map(p => [p.id, p]))

    return plan.tasks.map(t => {
      const cpm = cpmById.get(t.id)
      const priorite = getPriorite(t.niveau)
      return {
        ...t,
        moisDebut:    cpm?.moisDebut    ?? Math.max(1, Math.ceil(t.start / WD)),
        moisFin:      cpm?.moisFin      ?? (Math.ceil(t.end / WD) || 1),
        estCritique:  cpm?.estCritique  ?? false,
        parallelAvec: cpm?.parallelAvec ?? [],
        margeJours:   cpm?.margeJours   ?? 0,
        priorite,
      }
    })
  }, [plan.tasks, plan.empSize])

  // ── Duration scenarios ────────────────────────────────────────────────────

  const durationScenarios = useMemo(() => {
    const planTasks = plan.tasks.map(t => ({
      id: t.id, name: t.name, dur: Math.max(1, t.dur), dep: t.dep,
    }))
    return optimiserDuree(planTasks, plan.empSize)
  }, [plan.tasks, plan.empSize])

  const scenarios = useMemo(() => ({
    rapide: {
      label: 'Rapide',
      icon: '⚡',
      description: 'Max parallélisme · Coût élevé',
      moisTotal: durationScenarios.accelere.moisTotal,
      cout: Math.round(plan.budgetUtilise * 1.2),
      maxParallel: durationScenarios.accelere.maxParallel,
      budgetTarget: Math.round(plan.budget * 1.3),
    },
    optimal: {
      label: 'Optimal',
      icon: '✓',
      description: 'Équilibre coût / durée',
      moisTotal: durationScenarios.recommande.moisTotal,
      cout: plan.budgetUtilise,
      maxParallel: durationScenarios.recommande.maxParallel,
      budgetTarget: plan.budget,
    },
    eco: {
      label: 'Économique',
      icon: '💰',
      description: 'Budget réduit · Durée allongée',
      moisTotal: durationScenarios.economique.moisTotal,
      cout: Math.round(plan.budgetUtilise * 0.75),
      maxParallel: durationScenarios.economique.maxParallel,
      budgetTarget: Math.round(plan.budget * 0.6),
    },
  }), [durationScenarios, plan.budgetUtilise, plan.budget])

  // ── Filtered tasks ────────────────────────────────────────────────────────

  const visibleTasks = useMemo(() =>
    enrichedTasks.filter(t => {
      if (!showCritique && t.priorite === 'critique') return false
      if (!showImportant && t.priorite === 'important') return false
      if (!showOptionnel && t.priorite === 'optionnel') return false
      return true
    }),
  [enrichedTasks, showCritique, showImportant, showOptionnel])

  // ── Month columns ────────────────────────────────────────────────────────

  const moisTotal = Math.max(plan.ganttStats.moisTotal, 1)
  const moisLabels = Array.from({ length: moisTotal }, (_, i) => i)

  // ── Cost per month ────────────────────────────────────────────────────────

  const coutParMois = useMemo(() => {
    const arr = Array(moisTotal).fill(0)
    plan.tasks.forEach(t => {
      for (let m = 0; m < moisTotal; m++) {
        const ms = m * WD, me = (m + 1) * WD
        const ov = Math.max(0, Math.min(t.end, me) - Math.max(t.start, ms))
        if (ov > 0 && t.dur > 0) arr[m] += t.cost * (ov / t.dur)
      }
    })
    return arr.map(v => Math.round(v))
  }, [plan.tasks, moisTotal])

  const budgetMensuel = budget / moisTotal
  const criticalCount = enrichedTasks.filter(t => t.estCritique).length
  const parallelGroups = enrichedTasks.filter(t => t.parallelAvec.length > 0)
    .reduce((acc, t) => {
      const key = [t.id, ...t.parallelAvec].sort().join(',')
      acc.add(key)
      return acc
    }, new Set<string>()).size

  // ── PDF export ────────────────────────────────────────────────────────────

  async function exportGanttPDF() {
    if (!ganttRef.current) return
    try {
      const { jsPDF } = await import('jspdf')
      const { default: html2canvas } = await import('html2canvas')

      const doc = new jsPDF('l', 'mm', 'a4')

      // Cover page
      doc.setFillColor(15, 23, 40)
      doc.rect(0, 0, 297, 210, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(22)
      doc.text('COMPLYO — PLAN DE CONFORMITÉ', 148, 75, { align: 'center' })
      doc.setFontSize(13)
      doc.text(orgNom ?? 'Programme de conformité', 148, 92, { align: 'center' })
      doc.setFontSize(10)
      doc.setTextColor(107, 122, 153)
      doc.text(
        `Généré le ${new Date().toLocaleDateString('fr-CA')} · ${plan.ganttStats.moisTotal} mois · ${FMT(plan.budgetUtilise)}`,
        148, 108, { align: 'center' }
      )
      doc.text('Méthodologie : Loi 25 QC · ISO 27001 · PMI PMBOK · Données au 1er avril 2026', 148, 120, { align: 'center' })

      // Gantt page
      doc.addPage()
      doc.setTextColor(15, 23, 40)
      doc.setFontSize(12)
      doc.text('Diagramme de Gantt — Planification optimisée', 14, 14)

      const canvas = await html2canvas(ganttRef.current, {
        scale: 1.2,
        useCORS: true,
        scrollY: 0,
      })
      const imgData = canvas.toDataURL('image/png')
      const ratio = canvas.height / canvas.width
      const w = 275
      const h = Math.min(w * ratio, 175)
      doc.addImage(imgData, 'PNG', 11, 20, w, h)

      doc.setFontSize(8)
      doc.setTextColor(107, 122, 153)
      doc.text('Estimation ±20% · Non un avis juridique · Sources au 1er avril 2026', 14, 205)

      doc.save(`Plan-Conformite-LOI25-${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (e) {
      console.error('PDF export failed', e)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="gantt-container space-y-4">

      {/* ── Controls ──────────────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E4E8EF] rounded-lg p-4">
        <div className="flex flex-wrap gap-4 items-start">

          {/* Budget slider */}
          <div className="flex-1 min-w-64">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Budget</label>
              <span className="text-[13px] font-mono font-semibold text-[#0057D9]">{FMT(budget)}</span>
            </div>
            <input
              type="range"
              min={5000} max={300000} step={5000}
              value={budget}
              onChange={e => onBudgetChange(Number(e.target.value))}
              className="w-full accent-[#0057D9] mb-2"
            />
            <div className="flex gap-1 flex-wrap">
              {[10000, 25000, 50000, 100000, 150000].map(v => (
                <button
                  key={v}
                  onClick={() => onBudgetChange(v)}
                  className={`text-[9px] px-2 py-1 rounded border transition-colors ${
                    budget === v
                      ? 'bg-[#0057D9] text-white border-[#0057D9]'
                      : 'border-[#E4E8EF] text-[#6B7A99] hover:border-[#0057D9] hover:text-[#0057D9]'
                  }`}
                >
                  {v >= 1000 ? `${v / 1000}k$` : `${v}$`}
                </button>
              ))}
            </div>
          </div>

          {/* Priority filters */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">Filtres</div>
            {([
              { key: 'critique',  label: 'Critique',  color: '#EF4444', state: showCritique,  toggle: () => setShowCritique(!showCritique) },
              { key: 'important', label: 'Important', color: '#F59E0B', state: showImportant, toggle: () => setShowImportant(!showImportant) },
              { key: 'optionnel', label: 'Optionnel', color: '#6B7A99', state: showOptionnel, toggle: () => setShowOptionnel(!showOptionnel) },
            ] as const).map(f => (
              <button
                key={f.key}
                onClick={f.toggle}
                className={`flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full border transition-all ${
                  f.state
                    ? 'text-white font-semibold'
                    : 'bg-white text-[#6B7A99] border-[#E4E8EF] opacity-60'
                }`}
                style={f.state ? { background: f.color, borderColor: f.color } : {}}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {f.label}
              </button>
            ))}
          </div>

          {/* Zoom */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">Zoom</div>
            {(['semaine', 'mois'] as const).map(z => (
              <button
                key={z}
                onClick={() => setZoom(z)}
                className={`text-[10px] px-3 py-1 rounded border transition-colors ${
                  zoom === z
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'border-[#E4E8EF] text-[#6B7A99] hover:border-[#1E3A5F]'
                }`}
              >
                {z === 'semaine' ? 'Semaines' : 'Mois'}
              </button>
            ))}
          </div>

          {/* Export */}
          <div className="flex flex-col justify-end pb-0.5">
            <button
              onClick={exportGanttPDF}
              className="flex items-center gap-2 px-4 py-2 bg-[#1E3A5F] text-white text-[11px] font-medium rounded hover:bg-[#162D4A] transition-colors"
            >
              <Download size={13} />
              Télécharger le plan
            </button>
          </div>
        </div>
      </div>

      {/* ── KPIs ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: 'Durée optimisée',
            val: `${plan.ganttStats.moisTotal} mois`,
            sub: `vs ${Math.floor(plan.ganttStats.dureeSansParallele / WD)} mois séquentiel`,
            color: 'text-[#1A7F5A]',
          },
          {
            label: 'Gain parallélisme',
            val: `${plan.ganttStats.gainMois} mois`,
            sub: 'économisés grâce aux tâches simultanées',
            color: 'text-[#0057D9]',
          },
          {
            label: 'Groupes parallèles',
            val: `${parallelGroups}`,
            sub: `${enrichedTasks.filter(t => t.parallelAvec.length > 0).length} tâches en simultané`,
            color: 'text-[#0F1728]',
          },
          {
            label: 'Chemin critique',
            val: `${criticalCount} tâches`,
            sub: 'Tout retard = retard projet',
            color: 'text-[#B91C1C]',
          },
        ].map(k => (
          <div key={k.label} className="bg-white border border-[#E4E8EF] rounded-lg p-3">
            <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">{k.label}</div>
            <div className={`text-xl font-mono font-semibold ${k.color}`}>{k.val}</div>
            <div className="text-[9px] text-[#6B7A99] mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Gantt table ──────────────────────────────────────────────────── */}
      <div ref={ganttRef} className="bg-white border border-[#E4E8EF] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="text-[11px] border-collapse w-full" style={{ minWidth: `${300 + moisTotal * 40}px` }}>
            <thead>
              <tr className="border-b border-[#E4E8EF] bg-[#F9FAFB]">
                <th className="text-left py-2 px-2 text-[9px] font-semibold text-[#6B7A99] uppercase w-8">#</th>
                <th className="text-left py-2 px-2 text-[9px] font-semibold text-[#6B7A99] uppercase w-52">Tâche</th>
                <th className="text-left py-2 px-2 text-[9px] font-semibold text-[#6B7A99] uppercase w-24">Responsable</th>
                <th className="text-right py-2 px-2 text-[9px] font-semibold text-[#6B7A99] uppercase w-14">Durée</th>
                <th className="text-right py-2 px-2 text-[9px] font-semibold text-[#6B7A99] uppercase w-20">Coût</th>
                {moisLabels.map(i => (
                  <th key={i} className="py-2 px-1 text-[8px] font-semibold text-[#6B7A99] text-center" style={{ minWidth: 38 }}>
                    {monthLabel(i)}
                  </th>
                ))}
              </tr>
              {/* Budget mensuel row */}
              <tr className="border-b border-[#E4E8EF] bg-[#FAFBFC]">
                <td colSpan={5} className="py-1 px-2 text-[8px] text-[#6B7A99]">Budget mensuel</td>
                {moisLabels.map(i => {
                  const over = coutParMois[i] > budgetMensuel * 1.05
                  return (
                    <td key={i} className="py-1 px-1">
                      <div
                        className="h-3 rounded text-center text-[7px] leading-3 font-mono"
                        style={{
                          background: over ? '#FEF2F2' : '#F0FDF4',
                          color: over ? '#B91C1C' : '#1A7F5A',
                          border: `1px solid ${over ? '#FECACA' : '#BBF7D0'}`,
                        }}
                        title={`M${i + 1}: ${FMT(coutParMois[i])}`}
                      >
                        {coutParMois[i] > 0 ? FMT_K(coutParMois[i]) : ''}
                      </div>
                    </td>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {visibleTasks.map(t => {
                const prio = PRIO_CFG[t.priorite]
                const phaseCol = PHASE_COLOR[t.phase] ?? '#6B7A99'

                return (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTask(selectedTask?.id === t.id ? null : t)}
                    className={`border-b border-[#E4E8EF] cursor-pointer transition-colors ${
                      selectedTask?.id === t.id ? 'bg-[#EFF6FF]' : 'hover:bg-[#FAFBFC]'
                    } ${t.estCritique ? 'border-l-2' : ''}`}
                    style={t.estCritique ? { borderLeftColor: '#B91C1C' } : {}}
                  >
                    {/* # */}
                    <td className="py-1.5 px-2">
                      <span className="font-mono text-[9px] text-[#6B7A99]">{t.id}</span>
                    </td>

                    {/* Task name + meta */}
                    <td className="py-1.5 px-2">
                      <div className="flex items-start gap-1.5">
                        <span
                          className="flex-shrink-0 w-1.5 h-1.5 rounded-full mt-1"
                          style={{ background: prio.barre }}
                        />
                        <div>
                          <div className="text-[11px] font-medium text-[#0F1728] leading-tight">{t.name}</div>
                          <div className="text-[9px] text-[#6B7A99] mt-0.5">{t.phase} · {t.articleLoi25}</div>
                          {t.dep !== null && (
                            <div className="flex items-center gap-1 text-[8px] text-[#6B7A99] mt-0.5">
                              <GitBranch size={8} />
                              <span>Après T{t.dep}</span>
                            </div>
                          )}
                          {t.parallelAvec.length > 0 && (
                            <div className="flex items-center gap-1 text-[8px] text-[#B45309] mt-0.5">
                              <Zap size={8} />
                              <span>Parallèle : {t.parallelAvec.slice(0, 2).map(id => `T${id}`).join(', ')}{t.parallelAvec.length > 2 ? ` +${t.parallelAvec.length - 2}` : ''}</span>
                            </div>
                          )}
                          {t.margeJours === 0 && (
                            <div className="flex items-center gap-1 text-[8px] text-[#B91C1C] mt-0.5">
                              <AlertTriangle size={8} />
                              <span>Chemin critique — marge 0j</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-1.5 px-2">
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[7px] font-bold text-white flex-shrink-0"
                          style={{ background: phaseCol }}
                        >
                          {t.role.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-[9px] text-[#3D4F6B] leading-tight">{t.role}</div>
                          <div
                            className="text-[7px] font-semibold px-1.5 py-0.5 rounded-full mt-0.5 inline-block"
                            style={{
                              background: t.mode === 'absorbe' ? '#F0FDF4' : t.mode.includes('interne') ? '#EFF6FF' : '#F5F3FF',
                              color: t.mode === 'absorbe' ? '#1A7F5A' : t.mode.includes('interne') ? '#1D4ED8' : '#7C3AED',
                            }}
                          >
                            {t.mode === 'absorbe' ? '0 $' : t.mode.includes('interne') ? 'Int.' : 'Ext.'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Duration */}
                    <td className="py-1.5 px-2 text-right">
                      <div className="text-[10px] font-mono text-[#0F1728]">{t.dur}j</div>
                      {t.margeJours > 0 && (
                        <div className="text-[8px] text-[#1A7F5A]">+{t.margeJours}j marge</div>
                      )}
                    </td>

                    {/* Cost */}
                    <td className="py-1.5 px-2 text-right">
                      <div className={`text-[10px] font-mono font-medium ${t.costZero ? 'text-[#1A7F5A]' : 'text-[#0F1728]'}`}>
                        {t.costZero ? '0 $' : FMT(t.cost)}
                      </div>
                    </td>

                    {/* Gantt bars */}
                    {moisLabels.map(i => {
                      const mois = i + 1
                      const inRange = t.moisDebut <= mois && t.moisFin >= mois
                      const isStart = t.moisDebut === mois
                      const isEnd = t.moisFin === mois

                      return (
                        <td key={i} className="py-1.5 px-0.5" style={{ height: 36 }}>
                          {inRange && (
                            <div
                              className="h-5 relative"
                              style={{
                                background: phaseCol + (t.mode === 'absorbe' ? '50' : 'CC'),
                                borderRadius: `${isStart ? 4 : 0}px ${isEnd ? 4 : 0}px ${isEnd ? 4 : 0}px ${isStart ? 4 : 0}px`,
                                borderLeft: isStart ? `3px solid ${prio.barre}` : undefined,
                                outline: t.estCritique ? '1px solid #B91C1C' : undefined,
                              }}
                              title={`${t.name} · M${t.moisDebut}–M${t.moisFin} · ${t.dur}j · ${t.costZero ? '0 $' : FMT(t.cost)} · ${t.mode}`}
                            />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Legend ───────────────────────────────────────────────────────── */}
      <div className="bg-[#F9FAFB] border border-[#E4E8EF] rounded-lg p-3">
        <div className="flex flex-wrap gap-6">
          {/* Priority */}
          <div>
            <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Priorité</div>
            <div className="flex gap-3">
              {Object.entries(PRIO_CFG).map(([key, cfg]) => (
                <span key={key} className="flex items-center gap-1 text-[9px] text-[#3D4F6B]">
                  <span className="w-2 h-2 rounded-full inline-block" style={{ background: cfg.barre }} />
                  {cfg.label}
                </span>
              ))}
            </div>
          </div>

          {/* Mode */}
          <div>
            <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Mode</div>
            <div className="flex gap-3">
              {[
                { label: 'Absorbé (0 $)', color: '#1A7F5A', opacity: '50' },
                { label: 'Interne', color: '#1D4ED8', opacity: 'CC' },
                { label: 'Externe', color: '#7C3AED', opacity: 'CC' },
              ].map(m => (
                <span key={m.label} className="flex items-center gap-1 text-[9px] text-[#3D4F6B]">
                  <span
                    className="w-6 h-2 rounded-sm inline-block"
                    style={{ background: m.color + m.opacity }}
                  />
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          {/* Phases */}
          <div>
            <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Phases</div>
            <div className="flex flex-wrap gap-3">
              {Object.entries(PHASE_COLOR).map(([phase, color]) => (
                <span key={phase} className="flex items-center gap-1 text-[9px] text-[#3D4F6B]">
                  <span className="w-4 h-2 rounded-sm inline-block" style={{ background: color + 'CC' }} />
                  {phase}
                </span>
              ))}
            </div>
          </div>

          {/* Indicators */}
          <div>
            <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Indicateurs</div>
            <div className="flex gap-3">
              <span className="flex items-center gap-1 text-[9px] text-[#B91C1C]">
                <AlertTriangle size={9} />
                Chemin critique
              </span>
              <span className="flex items-center gap-1 text-[9px] text-[#B45309]">
                <Zap size={9} />
                Parallèle
              </span>
              <span className="flex items-center gap-1 text-[9px] text-[#6B7A99]">
                <GitBranch size={9} />
                Prérequis
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Parallelism stats ─────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E4E8EF] rounded-lg p-4">
        <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">
          Indicateur de parallélisme
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="text-center">
            <div className="text-lg font-mono text-[#6B7A99]">{Math.floor(plan.ganttStats.dureeSansParallele / WD)} mois</div>
            <div className="text-[9px] text-[#6B7A99]">Sans parallélisme</div>
          </div>
          <div className="text-[#6B7A99] text-xl">→</div>
          <div className="text-center">
            <div className="text-lg font-mono text-[#1A7F5A] font-semibold">{plan.ganttStats.moisTotal} mois</div>
            <div className="text-[9px] text-[#6B7A99]">Durée optimisée</div>
          </div>
          <div className="flex-1 min-w-40">
            <div className="text-[11px] text-[#1A7F5A] font-medium">
              Gain : {plan.ganttStats.gainJours} jours ({plan.ganttStats.gainMois} mois) économisés grâce au parallélisme
            </div>
            <div className="text-[10px] text-[#6B7A99] mt-0.5">
              {parallelGroups} groupe{parallelGroups !== 1 ? 's' : ''} de tâches simultanées ·{' '}
              {criticalCount} tâche{criticalCount !== 1 ? 's' : ''} sur le chemin critique
            </div>
          </div>
        </div>
      </div>

      {/* ── Scenarios ────────────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E4E8EF] rounded-lg p-4">
        <div className="mb-3">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">
            Scénarios de conformité
          </div>
          <p className="text-[11px] text-[#6B7A99] mt-0.5">Comparez différentes approches selon votre budget et ressources</p>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-4">
          {([
            { key: 'rapide' as const, recommended: false },
            { key: 'optimal' as const, recommended: true },
            { key: 'eco' as const, recommended: false },
          ]).map(({ key, recommended }) => {
            const sc = scenarios[key]
            return (
              <div
                key={key}
                className={`rounded-lg p-3 border relative ${
                  recommended
                    ? 'border-[#0057D9] bg-[#EFF6FF]'
                    : 'border-[#E4E8EF] bg-[#FAFBFC]'
                }`}
              >
                {recommended && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[8px] font-bold px-2 py-0.5 rounded-full bg-[#0057D9] text-white">
                    Recommandé
                  </div>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">{sc.icon}</span>
                  <div>
                    <div className="text-[12px] font-semibold text-[#0F1728]">{sc.label}</div>
                    <div className="text-[9px] text-[#6B7A99]">{sc.description}</div>
                  </div>
                </div>
                <div className="space-y-1.5 mb-3">
                  {[
                    { label: 'Durée', val: `${sc.moisTotal} mois` },
                    { label: 'Coût estimé', val: FMT(sc.cout) },
                    { label: 'Employés max', val: `${sc.maxParallel}` },
                  ].map(m => (
                    <div key={m.label} className="flex justify-between text-[10px]">
                      <span className="text-[#6B7A99]">{m.label}</span>
                      <span className="font-mono font-medium text-[#0F1728]">{m.val}</span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => onBudgetChange(sc.budgetTarget)}
                  className={`w-full py-1.5 text-[10px] font-medium rounded transition-colors ${
                    recommended
                      ? 'bg-[#0057D9] text-white hover:bg-[#0046B5]'
                      : 'bg-[#1E3A5F] text-white hover:bg-[#162D4A]'
                  }`}
                >
                  Appliquer →
                </button>
              </div>
            )
          })}
        </div>

        {/* Ressource simulation */}
        <div className="bg-[#F9FAFB] border border-[#E4E8EF] rounded px-4 py-3 text-[11px] text-[#3D4F6B]">
          <strong className="text-[#0F1728]">Simulation : impact d'une ressource supplémentaire</strong>
          {' — '}Ajouter 1 employé supplémentaire réduirait la durée de{' '}
          <strong className="text-[#1A7F5A]">
            {Math.max(0, durationScenarios.recommande.moisTotal - durationScenarios.accelere.moisTotal)} mois
          </strong>{' '}
          pour un coût additionnel estimé de{' '}
          <strong className="text-[#0057D9]">
            {FMT(scenarios.rapide.cout - scenarios.optimal.cout)}
          </strong>
        </div>
      </div>

      {/* ── Task detail panel ─────────────────────────────────────────────── */}
      {selectedTask && (
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="text-[9px] font-semibold px-2 py-0.5 rounded-full border"
                  style={{
                    background: PRIO_CFG[selectedTask.priorite].fond,
                    color: PRIO_CFG[selectedTask.priorite].text,
                    borderColor: PRIO_CFG[selectedTask.priorite].border,
                  }}
                >
                  {PRIO_CFG[selectedTask.priorite].label}
                </span>
                {selectedTask.margeJours === 0 && (
                  <span className="text-[9px] text-[#B91C1C] font-semibold flex items-center gap-1">
                    <AlertTriangle size={9} />
                    Chemin critique
                  </span>
                )}
              </div>
              <h3 className="text-[14px] font-semibold text-[#0F1728]">{selectedTask.name}</h3>
              <p className="text-[10px] text-[#6B7A99] mt-0.5">{selectedTask.phase} · {selectedTask.role}</p>
            </div>
            <button
              onClick={() => setSelectedTask(null)}
              className="flex-shrink-0 text-[#6B7A99] hover:text-[#0F1728] p-1 rounded"
            >
              <X size={14} />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {/* Legal reference */}
            <div className="col-span-2 md:col-span-1">
              <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-2">Référence légale</div>
              <div className="text-[11px] font-semibold text-[#B91C1C] mb-0.5">{selectedTask.articleLoi25}</div>
              <p className="text-[10px] text-[#3D4F6B] mb-1">{selectedTask.articleDesc}</p>
              {selectedTask.isoControl && (
                <div className="text-[9px] text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded px-2 py-1">
                  ISO 27001 : {selectedTask.isoControl}
                </div>
              )}
            </div>

            {/* Cost calculation */}
            <div>
              <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-2">Calcul du coût</div>
              {(() => {
                const rates = RATES[selectedTask.role] ?? { e: 600, i: 450 }
                const tarif = selectedTask.mode.includes('extern') ? rates.e : rates.i
                return (
                  <div className="space-y-1 text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-[#6B7A99]">Durée base</span>
                      <span className="font-mono">{selectedTask.avg}j</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B7A99]">Durée ajustée</span>
                      <span className="font-mono">{selectedTask.dur}j</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B7A99]">Tarif/j ({selectedTask.mode.includes('extern') ? 'ext.' : 'int.'})</span>
                      <span className="font-mono">{FMT(tarif)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B7A99]">Ressources</span>
                      <span className="font-mono">×{selectedTask.res}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#E4E8EF] pt-1 font-semibold">
                      <span className="text-[#0F1728]">Total</span>
                      <span className={`font-mono ${selectedTask.costZero ? 'text-[#1A7F5A]' : 'text-[#0F1728]'}`}>
                        {selectedTask.costZero ? '0 $' : FMT(selectedTask.cost)}
                      </span>
                    </div>
                    {!selectedTask.costZero && selectedTask.coutAlternatif !== null && (
                      <div className="text-[9px] text-[#1A7F5A] mt-1">
                        Économie : {FMT(selectedTask.economie)} vs alternative
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>

            {/* Alerts + proof */}
            <div>
              {selectedTask.margeJours === 0 && (
                <div className="flex gap-2 p-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] mb-2">
                  <AlertTriangle size={12} className="flex-shrink-0 text-[#B91C1C] mt-0.5" />
                  <div>
                    <strong className="text-[10px] text-[#B91C1C]">Chemin critique</strong>
                    <p className="text-[9px] text-[#6B7A99]">Tout retard retarde l&apos;ensemble du projet.</p>
                  </div>
                </div>
              )}
              {selectedTask.priorite === 'critique' && (
                <div className="flex gap-2 p-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] mb-2">
                  <Scale size={12} className="flex-shrink-0 text-[#B91C1C] mt-0.5" />
                  <div>
                    <strong className="text-[10px] text-[#B91C1C]">Risque juridique immédiat</strong>
                    <p className="text-[9px] text-[#6B7A99]">Art. 93 Loi 25 — Amende jusqu&apos;à 25 000 000 $.</p>
                  </div>
                </div>
              )}
              {selectedTask.preuveAttendue && (
                <div>
                  <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">
                    Preuve attendue pour la CAI
                  </div>
                  <p className="text-[10px] text-[#3D4F6B]">{selectedTask.preuveAttendue}</p>
                </div>
              )}
            </div>
          </div>

          {/* Dependencies */}
          {selectedTask.dep !== null && (
            <div className="mt-3 pt-3 border-t border-[#E4E8EF]">
              <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Dépendance</div>
              <div className="flex items-center gap-2 text-[10px] text-[#3D4F6B]">
                <GitBranch size={11} className="text-[#6B7A99]" />
                <span>Tâche #{selectedTask.dep} doit être complétée en premier</span>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  )
}
