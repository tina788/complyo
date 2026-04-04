'use client'

// ════════════════════════════════════════════
// FicheCoût — Panneau explicatif détaillé du coût d'une tâche
// Formule, composantes, sources, overhead
// ════════════════════════════════════════════

import { useState } from 'react'
import type { CostedTask } from '@/lib/calcul'
import { RATES } from '@/lib/loi25'

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

const FMT2 = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 })

// Sources par rôle
const ROLE_SOURCE: Record<string, { salaire: number; sourceLabel: string }> = {
  'Juriste':           { salaire: 110000, sourceLabel: 'Glassdoor QC 2025 · Hays Canada' },
  'Consultant':        { salaire:  95000, sourceLabel: 'Hays Canada 2025 · Robert Half' },
  'Consultant Senior': { salaire: 130000, sourceLabel: 'Hays Canada 2025 · Robert Half' },
  'Analyste TI':       { salaire:  85000, sourceLabel: 'Glassdoor QC · PayScale QC 2025' },
  'Sécurité TI':       { salaire: 105000, sourceLabel: 'Glassdoor QC · Toptal 2025' },
  'Compliance':        { salaire:  95000, sourceLabel: 'Glassdoor QC · Robert Half 2025' },
  'Direction':         { salaire: 150000, sourceLabel: 'PayScale QC · Glassdoor 2025' },
  'TI':                { salaire:  85000, sourceLabel: 'Glassdoor QC · Toptal 2025' },
  'RH':                { salaire:  75000, sourceLabel: 'Robert Half QC 2025' },
  'Auditeur':          { salaire: 110000, sourceLabel: 'Hays Canada 2025 · ISACA' },
}

const OVERHEAD = 1.3
const JOURS_OUVRABLES = 220

interface Props {
  task: CostedTask
  fac?: { sf: number; cf: number; mf: number }
  onClose?: () => void
}

export function FicheCoût({ task: t, fac, onClose }: Props) {
  const r = RATES[t.role] ?? { e: 600, i: 450 }
  const rs = ROLE_SOURCE[t.role]

  const salaireAnnuel = rs?.salaire ?? Math.round((r.i / OVERHEAD) * JOURS_OUVRABLES)
  const tarifIntBase  = Math.round(salaireAnnuel / JOURS_OUVRABLES)
  const tarifIntAvecOverhead = Math.round(tarifIntBase * OVERHEAD)

  const benchmarkJ = t.avg
  const sfLabel    = fac ? `×${fac.sf.toFixed(1)}` : '×1.0'
  const cfLabel    = fac ? `×${fac.cf.toFixed(1)}` : '×1.0'
  const mfLabel    = fac ? `×${fac.mf.toFixed(1)}` : '×1.0'

  const modeLabel: Record<string, string> = {
    absorbe:             'Absorbé',
    interne:             'Interne',
    interne_optimise:    'Interne (optimisé)',
    externe:             'Externe',
    externe_obligatoire: 'Externe (obligatoire)',
  }

  return (
    <div className="bg-white rounded-lg border border-[#E4E8EF] shadow-lg text-[11px] w-full max-w-lg">
      {/* Header */}
      <div className="flex items-start justify-between px-4 py-3 border-b border-[#E4E8EF] bg-[#F8F9FC]">
        <div>
          <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-0.5">
            Détail du coût
          </div>
          <div className="text-[13px] font-medium text-[#0F1728]">{t.name}</div>
          <div className="text-[10px] text-[#6B7A99] mt-0.5">{t.phase} · {t.articleLoi25}</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-[#6B7A99] hover:text-[#0F1728] text-[16px] ml-3">×</button>
        )}
      </div>

      <div className="p-4 space-y-4">

        {/* ÉTAPE 1 — Durée ajustée */}
        <section>
          <div className="text-[9px] font-semibold text-[#0057D9] uppercase tracking-wide mb-2">
            Étape 1 — Durée ajustée
          </div>
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-3 space-y-1">
            <Row label="Durée benchmark" value={`${benchmarkJ} jours`} />
            <Row label="× Facteur taille org." value={sfLabel} />
            <Row label="× Facteur IT" value={cfLabel} />
            <Row label="× Facteur maturité" value={mfLabel} />
            <div className="border-t border-[#E4E8EF] pt-1 mt-1">
              <Row label="= Durée ajustée" value={`${t.dur} jours`} bold />
            </div>
          </div>
          <div className="text-[9px] text-[#6B7A99] mt-1">
            Source : PMI PMBOK · DigiTrust · ISMS.online
          </div>
        </section>

        {/* ÉTAPE 2 — Tarif journalier */}
        <section>
          <div className="text-[9px] font-semibold text-[#0057D9] uppercase tracking-wide mb-2">
            Étape 2 — Tarif journalier
          </div>
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-3 space-y-1.5">
            <Row label="Rôle" value={t.role} />
            <div className="pt-1.5 border-t border-[#E4E8EF]">
              <div className="text-[9px] text-[#3D4F6B] font-medium mb-1">Option A — Externe</div>
              <Row label="Tarif marché Québec" value={`${FMT2(r.e)} /j`} />
              <div className="text-[9px] text-[#6B7A99]">Source : Hays Canada 2025 · Robert Half</div>
            </div>
            <div className="pt-1.5 border-t border-[#E4E8EF]">
              <div className="text-[9px] text-[#3D4F6B] font-medium mb-1">Option B — Interne</div>
              <Row label="Salaire annuel estimé" value={FMT(salaireAnnuel)} />
              <Row label="÷ 220 jours ouvrables" value={`= ${FMT2(tarifIntBase)} /j`} />
              <Row label={`× Overhead ${OVERHEAD}`} value={`= ${FMT2(tarifIntAvecOverhead)} /j`} />
              <div className="text-[9px] text-[#6B7A99]">
                Source : {rs?.sourceLabel ?? 'Glassdoor QC · Toptal'}
              </div>
            </div>
          </div>
        </section>

        {/* ÉTAPE 3 — Coût total */}
        <section>
          <div className="text-[9px] font-semibold text-[#0057D9] uppercase tracking-wide mb-2">
            Étape 3 — Coût total
          </div>
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-3 space-y-1">
            <Row label="Mode choisi" value={`${modeLabel[t.mode] ?? t.mode} ✓`} />
            <Row label="Raison" value={t.reason} />
            <div className="border-t border-[#E4E8EF] pt-1 mt-1 space-y-0.5">
              {t.mode === 'absorbe' ? (
                <Row label="Coût additionnel" value="0 $ (absorbé)" highlight="green" bold />
              ) : (
                <>
                  <div className="text-[9px] text-[#6B7A99]">
                    {t.dur}j × {FMT2(t.useExt ? r.e : tarifIntAvecOverhead)} /j × {t.res} ressource{t.res > 1 ? 's' : ''}
                  </div>
                  <Row label="= Coût retenu" value={FMT(t.cost)} bold highlight={t.mode.startsWith('interne') ? 'blue' : 'amber'} />
                  {t.coutAlternatif !== null && t.coutAlternatif !== undefined && (
                    <Row label={`Si ${t.useExt ? 'interne' : 'externe'}`} value={FMT(t.coutAlternatif ?? 0)} />
                  )}
                  {t.economie > 0 && (
                    <Row label="Économie" value={FMT(t.economie)} highlight="green" />
                  )}
                </>
              )}
            </div>
            {t.mode === 'absorbe' && (
              <div className="text-[9px] text-[#6B7A99] mt-1">
                Mobilisation interne : {t.dur}j × {FMT2(r.i)} /j = {FMT(t.costInt)}
                (le salaire est déjà dans la masse salariale)
              </div>
            )}
          </div>
        </section>

        {/* ÉTAPE 4 — Les 220 jours ouvrables */}
        <section>
          <button
            className="w-full text-left text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide flex items-center justify-between"
            onClick={() => {}} // accordion handled by parent if needed — kept simple
          >
            <span>Étape 4 — Pourquoi 220 jours ouvrables ?</span>
          </button>
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-3 mt-1.5 space-y-0.5">
            <Row label="365 jours calendrier" value="" />
            <Row label="− 104 week-ends (52 × 2)" value="" />
            <Row label="−   8 jours fériés Québec" value="" />
            <Row label="−  10 jours de vacances" value="" />
            <Row label="−   5 absences/maladie" value="" />
            <Row label="−   8 réunions/admin" value="" />
            <div className="border-t border-[#E4E8EF] pt-1 mt-1">
              <Row label="= 220 jours productifs" value="" bold />
            </div>
            <div className="text-[9px] text-[#6B7A99]">Source : Toptal · Avaza · Robert Half</div>
          </div>
        </section>

        {/* ÉTAPE 5 — L'overhead ×1.3 */}
        <section>
          <div className="text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">
            Étape 5 — L&apos;overhead ×1.3
          </div>
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-3 space-y-0.5">
            <Row label="Salaire brut" value="100 %" />
            <Row label="+ Charges patronales" value="+15 %" />
            <Row label="+ Avantages sociaux" value="+8 %" />
            <Row label="+ Espace / équipement" value="+5 %" />
            <Row label="+ Outils / licences" value="+2 %" />
            <div className="border-t border-[#E4E8EF] pt-1 mt-1">
              <Row label="= Coût réel employé" value="130 % → ×1.3" bold />
            </div>
            <div className="text-[9px] text-[#6B7A99]">Source : Toptal · Avaza</div>
          </div>
        </section>

        {/* Références */}
        <div className="text-[9px] text-[#6B7A99] border-t border-[#E4E8EF] pt-3 space-y-0.5">
          {t.articleLoi25 && <div>Référence légale : <span className="font-medium text-[#0F1728]">{t.articleLoi25} Loi 25</span></div>}
          {t.isoControl   && <div>Contrôle ISO : <span className="font-medium text-[#0F1728]">{t.isoControl}</span></div>}
          {t.nistControl  && <div>NIST CSF : <span className="font-medium text-[#0F1728]">{t.nistControl}</span></div>}
          <div className="mt-1 italic">Marge d&apos;incertitude : ±20 % · Information indicative — non un devis</div>
        </div>
      </div>
    </div>
  )
}

// ── Composant FicheCoûtModal — ouvre la fiche dans un overlay ─────────────────

export function FicheCoûtModal({ task, fac }: { task: CostedTask; fac?: { sf: number; cf: number; mf: number } }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={e => { e.stopPropagation(); setOpen(true) }}
        className="text-[8px] text-[#0057D9] hover:underline underline-offset-2 whitespace-nowrap"
        title={`Voir la formule : ${task.name}`}
      >
        Formule
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15,23,40,0.35)' }}
          onClick={() => setOpen(false)}
        >
          <div onClick={e => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg shadow-2xl">
            <FicheCoût task={task} fac={fac} onClose={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  )
}

// ── Tooltip coût — survol d'un montant ────────────────────────────────────────

export function CostTooltip({ task, children }: { task: CostedTask; children: React.ReactNode }) {
  const [show, setShow] = useState(false)
  const r = RATES[task.role] ?? { e: 600, i: 450 }
  const rs = ROLE_SOURCE[task.role]
  const salaire = rs?.salaire ?? Math.round((r.i / OVERHEAD) * JOURS_OUVRABLES)
  const tarifInt = Math.round((salaire / JOURS_OUVRABLES) * OVERHEAD)

  let tip = ''
  if (task.mode === 'absorbe') {
    tip = `Tâche absorbée — dans les attributions habituelles\nCoût additionnel : 0 $\nMobilisation interne : ${task.dur}j × ${FMT2(r.i)}/j = ${FMT(task.costInt)}\n(salaire déjà dans la masse salariale)`
  } else if (task.mode === 'interne' || task.mode === 'interne_optimise') {
    tip = `${task.role} interne\n${task.dur}j × ${FMT2(tarifInt)}/j × ${task.res} ressource\nSalaire : ${FMT(salaire)} ÷ 220j × 1.3 = ${FMT2(tarifInt)}/j\nSource : ${rs?.sourceLabel ?? 'Glassdoor QC'}`
  } else {
    tip = `${task.role} externe\n${task.dur}j × ${FMT2(r.e)}/j × ${task.res} ressource\nSource tarif : Hays Canada 2025`
  }

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 w-56 bg-[#0F1728] text-white text-[8px] rounded px-2.5 py-2 whitespace-pre-line pointer-events-none shadow-lg">
          {tip}
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#0F1728]" />
        </span>
      )}
    </span>
  )
}

// ── Row helper ────────────────────────────────────────────────────────────────

function Row({
  label, value, bold = false, highlight,
}: {
  label: string; value: string; bold?: boolean; highlight?: 'green' | 'blue' | 'amber'
}) {
  const vc = highlight === 'green' ? 'text-[#1A7F5A]'
    : highlight === 'blue'  ? 'text-[#0057D9]'
    : highlight === 'amber' ? 'text-[#B45309]'
    : 'text-[#3D4F6B]'
  return (
    <div className="flex items-start justify-between gap-2">
      <span className={`text-[#6B7A99] shrink-0 ${bold ? 'font-semibold text-[#0F1728]' : ''}`}>{label}</span>
      {value && <span className={`text-right ${vc} ${bold ? 'font-semibold' : 'font-mono'}`}>{value}</span>}
    </div>
  )
}
