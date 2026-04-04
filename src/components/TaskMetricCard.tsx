'use client'

import { DollarSign, Clock, Target, User } from 'lucide-react'
import type { CostedTask, ScheduledTask } from '@/lib/calcul'
import type { NiveauType } from '@/lib/loi25'
import { FicheCoûtModal } from '@/components/FicheCoût'

const WD_PER_MONTH = 22

type Priority = 'critique' | 'important' | 'optionnel'

export function getPriorite(niveau: NiveauType): Priority {
  if (niveau === 'legal') return 'critique'
  if (niveau === 'cai') return 'important'
  return 'optionnel'
}

const PRIORITE_CFG: Record<Priority, {
  label: string; bg: string; color: string; border: string; dot: string; leftBorder: string
}> = {
  critique:  { label: 'Critique',  bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', dot: '#EF4444', leftBorder: '#EF4444' },
  important: { label: 'Important', bg: '#FFFBEB', color: '#92400E', border: '#FDE68A', dot: '#F59E0B', leftBorder: '#F59E0B' },
  optionnel: { label: 'Optionnel', bg: '#F9FAFB', color: '#6B7A99', border: '#E4E8EF', dot: '#9CA3AF', leftBorder: '#9CA3AF' },
}

const NIVEAU_SOURCE: Record<NiveauType, string> = {
  legal: 'Obligation légale Art. 93',
  cai:   'Bonne pratique CAI',
  iso:   'Cadre ISO/NIST',
  rec:   'Recommandation',
}

const FMT = (n: number) => n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

export function PrioriteBadge({ priorite, large = false }: { priorite: Priority; large?: boolean }) {
  const cfg = PRIORITE_CFG[priorite]
  return (
    <span style={{
      background: cfg.bg, color: cfg.color,
      border: `1px solid ${cfg.border}`,
      fontSize: large ? 11 : 10, fontWeight: 600,
      padding: large ? '3px 10px' : '2px 7px',
      borderRadius: 12, display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.dot, flexShrink: 0 }} />
      {cfg.label}
    </span>
  )
}

export function TaskMetricCard({
  t, done = false, onToggle, assigning = false,
}: {
  t: ScheduledTask | CostedTask
  done?: boolean
  onToggle?: () => void
  assigning?: boolean
}) {
  const priorite   = getPriorite(t.niveau)
  const cfg        = PRIORITE_CFG[priorite]
  const dur        = Math.round(t.dur) || 1
  const facteur    = t.avg > 0 ? (t.dur / t.avg).toFixed(1) : '1.0'
  const isScheduled = 'start' in t
  const moisDebut  = isScheduled ? Math.floor((t as ScheduledTask).start / WD_PER_MONTH) + 1 : null
  const moisFin    = isScheduled ? Math.ceil((t as ScheduledTask).end   / WD_PER_MONTH) || moisDebut : null

  const isFree     = t.costZero || t.mode === 'absorbe'
  const modeLabel  = t.mode === 'absorbe' ? 'Absorbé en interne'
    : (t.mode === 'interne' || t.mode === 'interne_optimise') ? 'Interne'
    : 'Externe'
  const modeAlt    = t.mode === 'absorbe' ? null
    : (t.mode === 'interne' || t.mode === 'interne_optimise') ? `Externe — ${FMT(t.costExt)}`
    : `Interne — ${FMT(t.costInt)}`

  return (
    <div
      className={`bg-white border border-[#E4E8EF] rounded-[10px] p-4 mb-2.5 transition-shadow hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)] ${done ? 'opacity-60' : ''}`}
      style={{ borderLeft: `4px solid ${cfg.leftBorder}` }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-1">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          {onToggle && (
            <button
              onClick={onToggle}
              disabled={assigning}
              className={`mt-0.5 w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${
                done ? 'bg-[#1A7F5A] border-[#1A7F5A]' : 'border-[#D1D5DB] hover:border-[#1A7F5A]'
              }`}
            >
              {done && <span className="text-white text-[7px]">✓</span>}
            </button>
          )}
          <span className={`text-[13px] font-semibold leading-snug ${done ? 'line-through text-[#6B7A99]' : 'text-[#0F1728]'}`}>
            {t.name}
          </span>
        </div>
        <PrioriteBadge priorite={priorite} />
      </div>

      <span className="text-[10px] text-[#6B7A99] mb-3 block">{t.articleLoi25}</span>

      {/* 3-bloc metrics */}
      <div
        className="border border-[#E4E8EF] rounded-lg bg-[#F9FAFB] overflow-hidden mb-3"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr 1px 1fr' }}
      >
        {/* Coût */}
        <div className="flex gap-2 items-start p-3">
          <DollarSign size={13} className="text-[#1A7F5A] flex-shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Coût</span>
            <span className={`text-[15px] font-bold font-mono ${isFree ? 'text-[#1A7F5A]' : 'text-[#0F1728]'}`}>
              {isFree ? '0 $' : FMT(t.cost)}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {isFree ? (
                <span className="text-[10px] text-[#1A7F5A] bg-[#EEFAF4] px-1.5 py-0.5 rounded font-medium">
                  Absorbé en interne
                </span>
              ) : (
                <>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                    t.mode === 'interne' || t.mode === 'interne_optimise'
                      ? 'text-[#1E3A5F] bg-[#EEF2F7]'
                      : 'text-[#6D28D9] bg-[#F5F3FF]'
                  }`}>
                    {modeLabel}
                  </span>
                  {modeAlt && (
                    <span className="text-[10px] text-[#9CA3AF] line-through">{modeAlt}</span>
                  )}
                </>
              )}
            </div>
            {t.economie > 0 && (
              <span className="text-[10px] text-[#1A7F5A] font-medium">
                Économie : {FMT(t.economie)}
              </span>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="bg-[#E4E8EF]" />

        {/* Temps */}
        <div className="flex gap-2 items-start p-3">
          <Clock size={13} className="text-[#1E3A5F] flex-shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Durée</span>
            <span className="text-[15px] font-bold font-mono text-[#0F1728]">
              {dur}j
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-[#6B7A99] bg-[#F4F5F7] px-1.5 py-0.5 rounded">
                Base : {t.avg}j
              </span>
              <span className="text-[10px] text-[#9CA3AF]">× {facteur}</span>
            </div>
            {moisDebut !== null && (
              <span className="text-[10px] text-[#1E3A5F] font-medium">
                Mois {moisDebut}{moisFin !== moisDebut ? ` – ${moisFin}` : ''}
              </span>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="bg-[#E4E8EF]" />

        {/* Priorité */}
        <div className="flex gap-2 items-start p-3">
          <Target size={13} style={{ color: '#92400E', flexShrink: 0, marginTop: 2 }} />
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Priorité</span>
            <PrioriteBadge priorite={priorite} large />
            <span className="text-[10px] text-[#6B7A99]">
              {priorite === 'critique' ? "Risque d'amende immédiat"
                : priorite === 'important' ? 'Obligation légale à planifier'
                : 'Bonne pratique recommandée'}
            </span>
            <span className="text-[10px] font-medium" style={{ color: '#92400E' }}>
              {NIVEAU_SOURCE[t.niveau]}
            </span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] text-[#6B7A99]">
          <User size={11} />
          {t.role}
        </span>
        <div className="flex items-center gap-2">
          <FicheCoûtModal task={t as CostedTask} />
          {onToggle && (
            <button
              onClick={onToggle}
              disabled={assigning}
              className="text-[11px] text-[#1E3A5F] border border-[#1E3A5F] px-3 py-1 rounded font-medium hover:bg-[#1E3A5F] hover:text-white transition-all disabled:opacity-50"
            >
              {done ? 'Terminé ✓' : 'Assigner →'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
