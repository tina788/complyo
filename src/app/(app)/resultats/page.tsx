'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { computeScore, DOMAIN_DEFS } from '@/lib/scores'
import { TASKS, MUST_EXT, PHASES, NIVEAU_LBL } from '@/lib/loi25'
import { tCost } from '@/lib/calcul'
import { getFactors } from '@/lib/scores'
import type { DiagAnswers } from '@/lib/scores'
import type { RawTask } from '@/lib/loi25'
import MethodologieFooter from '@/components/MethodologieFooter'
import { FlowGuidanceBanner, FlowNav } from '@/components/FlowGuide'
import { ExportPDFButton } from '@/components/ExportPDFButton'

// Task → Diagnostic question index mapping (0-indexed)
const TASK_Q_MAP: Record<number, number> = {
  1:0, 2:0,
  4:1, 15:1, 29:1,
  5:2, 6:2, 7:2, 8:2,
  14:3, 16:3,
  33:4,
  26:5, 27:5, 28:5,
  9:6, 31:6,
  20:7, 21:7,
  23:8, 24:8, 25:8,
  34:9, 35:9,
}

// Articles violés par question (for juridique risk)
const Q_ARTICLES = [
  'Art. 3.1 — Responsable PRP',
  'Art. 13 — Politique de confidentialité',
  'Art. 73.1 — Inventaire RP',
  'Art. 8 — Consentement',
  'Art. 4 — Formation',
  'Art. 3.5 — Registre des incidents',
  'Art. 18.3 — Contrats fournisseurs',
  'Art. 63.1 — ÉFVP',
  'Art. 4 — Mesures de sécurité',
  'ISO 27001 — Audit interne',
]
const Q_IS_LEGAL = [true, true, true, true, false, true, true, true, true, false]

const FMT = (n: number) => n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

type Priority = 'critique' | 'important' | 'optionnel'

function classifyTask(t: RawTask, answers: DiagAnswers): Priority {
  const qIdx = TASK_Q_MAP[t.id] ?? null
  const ans = qIdx !== null ? answers[qIdx] : null
  if (MUST_EXT.has(t.id) && ans !== 10) return 'critique'
  if (t.legal && (ans === 0 || ans === null)) return 'critique'
  if (t.legal && ans === 5) return 'important'
  if (t.niveau === 'cai' && (ans === 0 || ans === null)) return 'important'
  return 'optionnel'
}

function domainStyle(score: number) {
  if (score >= 70) return { bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]', text: 'text-[#1A7F5A]', bar: '#1A7F5A', label: 'Bien' }
  if (score >= 40) return { bg: 'bg-[#FFF7ED]', border: 'border-[#FED7AA]', text: 'text-[#B45309]', bar: '#B45309', label: 'À améliorer' }
  return { bg: 'bg-[#FEF2F2]', border: 'border-[#FECACA]', text: 'text-[#B91C1C]', bar: '#B91C1C', label: 'Critique' }
}

function phaseColor(phase: string, answers: DiagAnswers) {
  const phaseTasks = TASKS.filter(t => t.phase === phase && t.legal)
  if (phaseTasks.length === 0) return { bg: 'bg-[#F0FDF4]', text: 'text-[#1A7F5A]', label: 'N/A' }
  const covered = phaseTasks.filter(t => {
    const q = TASK_Q_MAP[t.id] ?? null
    return q !== null && answers[q] === 10
  }).length
  const partial = phaseTasks.filter(t => {
    const q = TASK_Q_MAP[t.id] ?? null
    return q !== null && answers[q] === 5
  }).length
  const ratio = (covered + partial * 0.5) / phaseTasks.length
  if (ratio >= 0.7) return { bg: 'bg-[#F0FDF4]', text: 'text-[#1A7F5A]', label: 'Bon' }
  if (ratio >= 0.4) return { bg: 'bg-[#FFF7ED]', text: 'text-[#B45309]', label: 'Partiel' }
  return { bg: 'bg-[#FEF2F2]', text: 'text-[#B91C1C]', label: 'Écart' }
}

const PRIORITY_STYLE = {
  critique: { border: 'border-[#FECACA]', bg: 'bg-[#FEF2F2]', badge: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]', dot: 'bg-[#B91C1C]', label: 'Critique' },
  important: { border: 'border-[#FED7AA]', bg: 'bg-[#FFF7ED]', badge: 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]', dot: 'bg-[#B45309]', label: 'Important' },
  optionnel: { border: 'border-[#E4E8EF]', bg: 'bg-[#F4F5F7]', badge: 'bg-[#F4F5F7] text-[#6B7A99] border-[#E4E8EF]', dot: 'bg-[#6B7A99]', label: 'Optionnel' },
}

export default function ResultatsPage() {
  const [answers, setAnswers] = useState<DiagAnswers>(Array(10).fill(null))
  const [orgData, setOrgData] = useState<Record<string, unknown>>({})
  const [loading, setLoading] = useState(true)
  const [noDiag, setNoDiag] = useState(false)

  const load = useCallback(async () => {
    try {
      const [diagRes, orgRes] = await Promise.all([
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
      ])
      if (diagRes?.diagnostic?.reponses) {
        setAnswers(diagRes.diagnostic.reponses as DiagAnswers)
      } else {
        setNoDiag(true)
      }
      if (orgRes?.org) setOrgData(orgRes.org)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const sr = computeScore(answers)

  // Factors for cost estimates
  const fac = getFactors(
    (orgData.employes as string) ?? '11-50',
    (orgData.itComplexite as string) ?? 'modere',
    (orgData.transferts as string) ?? 'non',
    sr.mf
  )
  const skills = {
    juriste: (orgData.hasJuriste as boolean) ?? false,
    ti: (orgData.hasTI as boolean) ?? false,
    rh: (orgData.hasRH as boolean) ?? false,
    compliance: (orgData.hasCompliance as boolean) ?? false,
    direction: (orgData.hasDirection as boolean) ?? false,
  }
  const empSize = (orgData.employes as string) ?? '11-50'

  // Classify all tasks
  const classified = TASKS.map(t => ({
    t,
    priority: classifyTask(t, answers),
    costed: tCost(t, fac, 'interne', empSize, skills),
  }))

  const byPriority = {
    critique: classified.filter(x => x.priority === 'critique'),
    important: classified.filter(x => x.priority === 'important'),
    optionnel: classified.filter(x => x.priority === 'optionnel'),
  }

  // Budget summary
  const budget = (orgData.budget as number) ?? 100000
  const caAnnuel = (orgData.caAnnuel as number) ?? 2000000
  const totalExt = classified.reduce((a, x) => a + x.costed.costExt, 0)
  const critiqueCost = byPriority.critique.reduce((a, x) => a + x.costed.cost, 0)
  const economies = Math.max(0, totalExt - classified.reduce((a, x) => a + x.costed.cost, 0))

  // Budget-fit computation (greedy by priority)
  const absorbed = classified.filter(x => x.costed.costZero)
  const paid = classified.filter(x => !x.costed.costZero)
  const paidSorted = [...paid].sort((a, b) => {
    const order = { critique: 0, important: 1, optionnel: 2 }
    return order[a.priority] - order[b.priority]
  })
  let _remaining = budget
  const inBudget: typeof paid = []
  const outBudget: typeof paid = []
  for (const item of paidSorted) {
    if (_remaining >= item.costed.cost) {
      inBudget.push(item)
      _remaining -= item.costed.cost
    } else {
      outBudget.push(item)
    }
  }
  const budgetUsed = budget - _remaining
  const budgetRestant = _remaining

  // Juridique risk
  const violatedLegal = answers
    .map((a, i) => ({ a, i }))
    .filter(({ a, i }) => Q_IS_LEGAL[i] && (a === 0 || a === null))
  const juridicalLevel = violatedLegal.length === 0 ? 'Faible'
    : violatedLegal.length <= 2 ? 'Modérée' : 'Critique'

  // Financial risk
  const maxFine = Math.min(25000000, caAnnuel * 0.04)
  const probableFine = Math.min(maxFine, caAnnuel * 0.01)

  // Reputation: based on sector + score
  const secteur = (orgData.secteur as string) ?? ''
  const highRiskSectors = ['sante', 'finance', 'education', 'gouvernement']
  const sectorRisk = highRiskSectors.includes(secteur) ? 'Élevé' : 'Modéré'
  const reputLevel = sr.score < 40 && highRiskSectors.includes(secteur) ? 'Critique'
    : sr.score < 40 ? 'Élevé' : sectorRisk

  const domains = [
    { key: 'gouvernance', d: sr.domaines.gouvernance },
    { key: 'donnees',     d: sr.domaines.donnees },
    { key: 'securite',    d: sr.domaines.securite },
  ]

  // Weakest domain
  const weakest = domains.reduce((a, b) => b.d.score < a.d.score ? b : a)

  if (loading) return (
    <div className="max-w-4xl mx-auto pt-8 text-[12px] text-[#6B7A99] animate-pulse">Chargement des résultats...</div>
  )

  if (noDiag) return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white border border-[#E4E8EF] rounded-lg p-8 text-center">
        <div className="text-[13px] text-[#0F1728] font-medium mb-2">Aucun diagnostic enregistré</div>
        <p className="text-[12px] text-[#6B7A99] mb-4">
          Complétez d&apos;abord le diagnostic de maturité pour voir vos résultats.
        </p>
        <Link href="/diagnostic"
          className="inline-block px-5 py-2 bg-[#0057D9] text-white text-[12px] rounded hover:bg-[#0046B5] transition-colors">
          Aller au diagnostic →
        </Link>
      </div>
    </div>
  )

  const scoreColor = sr.levelColor === 'green' ? '#1A7F5A' : sr.levelColor === 'amber' ? '#B45309' : '#B91C1C'
  const maturiteLabel = sr.niveau === 'AVANCÉ' ? 'Avancé' : sr.niveau === 'PARTIEL' ? 'Intermédiaire' : 'Débutant'
  const maturiteDesc = sr.niveau === 'AVANCÉ'
    ? 'Programme structuré. Maintenez et améliorez.'
    : sr.niveau === 'PARTIEL'
    ? 'Bases présentes. Des lacunes importantes subsistent.'
    : 'Conformité insuffisante. Action immédiate requise.'

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <FlowGuidanceBanner
        step={2}
        titre="Score & Résultats"
        sousTitre="Score de conformité et niveaux de risque"
        temps="1 min de lecture"
        detail="Consultez votre score puis continuez vers l'analyse des écarts pour identifier les actions prioritaires."
      />

      {/* Hero score */}
      {sr.answered > 0 && (
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-6 flex flex-col sm:flex-row items-center gap-6">
          {/* Conic gradient score circle */}
          <div
            className="relative flex-shrink-0"
            style={{
              width: 120, height: 120,
              borderRadius: '50%',
              background: `conic-gradient(${scoreColor} ${sr.score * 3.6}deg, #E4E8EF 0deg)`,
            }}
          >
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-full"
              style={{ margin: 12, background: 'white' }}
            >
              <span className="text-[28px] font-bold font-mono" style={{ color: scoreColor }}>{sr.score}</span>
              <span className="text-[10px] text-[#6B7A99]">/ 100</span>
            </div>
          </div>
          {/* Maturité */}
          <div className="flex-1">
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">Niveau de maturité</div>
            <div className="text-[20px] font-semibold mb-1" style={{ color: scoreColor }}>{maturiteLabel}</div>
            <p className="text-[12px] text-[#3D4F6B] mb-2">{maturiteDesc}</p>
            <span className="text-[10px] text-[#6B7A99]">
              Facteur PMI PMBOK : ×{sr.mfacteur} — durées {sr.mfacteur < 1 ? 'réduites' : sr.mfacteur > 1 ? 'allongées' : 'standards'}
            </span>
          </div>
          {/* Domain mini scores */}
          <div className="flex flex-col gap-2 text-right">
            {[sr.domaines.gouvernance, sr.domaines.donnees, sr.domaines.securite].map(d => {
              const c = d.score >= 70 ? '#1A7F5A' : d.score >= 40 ? '#B45309' : '#B91C1C'
              return (
                <div key={d.label}>
                  <span className="text-[9px] text-[#6B7A99] mr-2">{d.label}</span>
                  <span className="text-[13px] font-bold font-mono" style={{ color: c }}>
                    {d.answered > 0 ? `${d.score}%` : '—'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0F1728]">Résultats de l&apos;audit de conformité</h1>
          <p className="text-[12px] text-[#6B7A99] mt-1">{sr.answered}/10 critères évalués</p>
        </div>
        <ExportPDFButton variant="outline" label="Rapport PDF" />
      </div>

      {/* ══════════════════════════════════════
          BLOC 1 — OÙ EST-CE QUE JE SUIS ?
      ══════════════════════════════════════ */}
      <div>
        <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-widest mb-3">
          01 — Où est-ce que je suis ?
        </div>

        {/* Score global */}
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-6 mb-3">
          <div className="text-center mb-4">
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">
              Score global de conformité
            </div>
            {(() => {
              const c = domainStyle(sr.score)
              return (
                <>
                  <div className={`text-6xl font-mono font-bold mb-1 ${c.text}`}>
                    {sr.score}
                    <span className="text-2xl font-normal text-[#6B7A99]">%</span>
                  </div>
                  <span className={`inline-block px-3 py-1 rounded text-[11px] font-semibold border ${c.bg} ${c.text} ${c.border}`}>
                    {sr.level === 'Élevé' ? 'ÉLEVÉ' : sr.level === 'Modéré' ? 'PARTIEL' : 'FAIBLE'}
                  </span>
                </>
              )
            })()}
          </div>
          <div className="h-2.5 bg-[#F4F5F7] rounded-full overflow-hidden mb-2 max-w-lg mx-auto">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${sr.score}%`, background: sr.score >= 70 ? '#1A7F5A' : sr.score >= 40 ? '#B45309' : '#B91C1C' }}
            />
          </div>
          <div className="text-center text-[10px] text-[#6B7A99]">
            {answers.filter(a => a === 10).length} conformes ·{' '}
            {answers.filter(a => a === 5).length} partiels ·{' '}
            {answers.filter(a => a === 0 || a === null).length} manquants
            {sr.answered > 0 && ` · Facteur maturité PMI PMBOK ×${sr.mf}`}
          </div>
        </div>

        {/* Domain cards */}
        <div className="grid grid-cols-3 gap-3 mb-3">
          {domains.map(({ key, d }) => {
            const s = domainStyle(d.score)
            const qCount = d.answered
            const total = d.total
            return (
              <Link key={key} href="/diagnostic" className={`block rounded-lg border p-4 ${s.bg} ${s.border} hover:opacity-90 transition-opacity cursor-pointer`}>
                <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">{d.label}</div>
                <div className={`text-3xl font-mono font-bold mb-2 ${s.text}`}>
                  {d.answered > 0 ? `${d.score}%` : '—'}
                </div>
                <div className="h-1.5 bg-white/60 rounded-full overflow-hidden mb-2">
                  <div className="h-full rounded-full" style={{ width: `${d.score}%`, background: s.bar }} />
                </div>
                <div className="flex justify-between text-[9px]">
                  <span className="text-[#6B7A99]">{qCount}/{total} évalués</span>
                  <span className={`font-semibold ${s.text}`}>{d.answered > 0 ? s.label : 'Non évalué'}</span>
                </div>
              </Link>
            )
          })}
        </div>

        {/* Phase heatmap */}
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-4">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">
            Cartographie des risques par phase
          </div>
          <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
            {PHASES.map(phase => {
              const pc = phaseColor(phase, answers)
              return (
                <div key={phase} className={`rounded p-2 text-center ${pc.bg}`}>
                  <div className={`text-[9px] font-semibold uppercase tracking-wide ${pc.text}`}>{pc.label}</div>
                  <div className="text-[9px] text-[#3D4F6B] mt-0.5 leading-tight">{phase}</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════
          BLOC 2 — QU'EST-CE QUE JE RISQUE ?
      ══════════════════════════════════════ */}
      <div>
        <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-widest mb-3">
          02 — Qu&apos;est-ce que je risque ?
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Juridique */}
          <div className={`bg-white border rounded-lg p-5 ${violatedLegal.length === 0 ? 'border-[#BBF7D0]' : violatedLegal.length <= 2 ? 'border-[#FED7AA]' : 'border-[#FECACA]'}`}>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">Risque juridique</div>
            <div className={`text-xl font-semibold mb-3 ${violatedLegal.length === 0 ? 'text-[#1A7F5A]' : violatedLegal.length <= 2 ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}>
              Exposition {juridicalLevel}
            </div>
            {violatedLegal.length === 0 ? (
              <p className="text-[11px] text-[#1A7F5A]">Toutes les obligations légales identifiées sont respectées.</p>
            ) : (
              <>
                <p className="text-[11px] text-[#3D4F6B] mb-2">
                  {violatedLegal.length} obligation{violatedLegal.length > 1 ? 's' : ''} légale{violatedLegal.length > 1 ? 's' : ''} non respectée{violatedLegal.length > 1 ? 's' : ''} :
                </p>
                <ul className="space-y-0.5">
                  {violatedLegal.slice(0, 5).map(({ i }) => (
                    <li key={i} className="text-[10px] text-[#B91C1C] flex gap-1">
                      <span className="flex-shrink-0">—</span>
                      <span>{Q_ARTICLES[i]}</span>
                    </li>
                  ))}
                  {violatedLegal.length > 5 && (
                    <li className="text-[10px] text-[#6B7A99]">+ {violatedLegal.length - 5} autre{violatedLegal.length - 5 > 1 ? 's' : ''}</li>
                  )}
                </ul>
              </>
            )}
            <div className="mt-3 text-[9px] text-[#6B7A99]">Art. 93 Loi 25 — sanctions possibles</div>
          </div>

          {/* Financier */}
          <div className="bg-white border border-[#FECACA] rounded-lg p-5">
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">Risque financier</div>
            <div className="text-xl font-semibold text-[#B91C1C] mb-3">jusqu&apos;à {FMT(maxFine)}</div>
            <div className="space-y-1.5 text-[11px] text-[#3D4F6B]">
              <div className="flex justify-between">
                <span>Amende maximale Art. 93</span>
                <span className="font-mono font-medium text-[#B91C1C]">{FMT(maxFine)}</span>
              </div>
              <div className="flex justify-between">
                <span>Fourchette probable</span>
                <span className="font-mono font-medium">{FMT(probableFine)} – {FMT(maxFine * 0.5)}</span>
              </div>
              <div className="flex justify-between border-t border-[#F4F5F7] pt-1.5 mt-1">
                <span>Coût de remédiation estimé</span>
                <span className="font-mono font-medium text-[#1A7F5A]">{FMT(budgetUsed)}</span>
              </div>
            </div>
            <div className="mt-3 text-[9px] text-[#6B7A99]">
              min(25 M$, CA × 4%) · Basé sur chiffre d&apos;affaires : {FMT(caAnnuel)}
            </div>
          </div>

          {/* Réputationnel */}
          <div className={`bg-white border rounded-lg p-5 ${reputLevel === 'Critique' ? 'border-[#FECACA]' : reputLevel === 'Élevé' ? 'border-[#FED7AA]' : 'border-[#E4E8EF]'}`}>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1">Risque réputationnel</div>
            <div className={`text-xl font-semibold mb-3 ${reputLevel === 'Critique' ? 'text-[#B91C1C]' : reputLevel === 'Élevé' ? 'text-[#B45309]' : 'text-[#3D4F6B]'}`}>
              {reputLevel}
            </div>
            <div className="text-[11px] text-[#3D4F6B] space-y-1.5">
              {secteur && (
                <p>Secteur {secteur === 'sante' ? 'santé' : secteur === 'finance' ? 'financier' : secteur} — {highRiskSectors.includes(secteur) ? 'données sensibles, exposition publique élevée' : 'exposition standard'}</p>
              )}
              <p>
                {sr.score < 40
                  ? 'Score faible : risque élevé de divulgation publique en cas d\'incident'
                  : sr.score < 70
                  ? 'Des lacunes persistent qui pourraient être publiées sur le registre public de la CAI'
                  : 'Bonne conformité — risque réputationnel limité'}
              </p>
            </div>
            <div className="mt-3 text-[9px] text-[#6B7A99]">
              Art. 3.5 — Incidents à risque sérieux rendus publics
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════
          BLOC 3 — QUE DOIS-JE FAIRE ?
      ══════════════════════════════════════ */}
      <div>
        <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-widest mb-2">
          03 — Qu&apos;est-ce que je dois faire ?
        </div>

        {/* Weakest domain banner */}
        {sr.answered > 0 && weakest.d.score < 70 && (
          <div className={`mb-3 flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] ${domainStyle(weakest.d.score).bg} ${domainStyle(weakest.d.score).border}`}>
            <span className="font-semibold" style={{ color: domainStyle(weakest.d.score).bar }}>
              Domaine prioritaire : {weakest.d.label} ({weakest.d.score}%)
            </span>
            <span className="text-[#6B7A99]">— les tâches de ce domaine sont à traiter en premier.</span>
          </div>
        )}

        {/* Kanban */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {(['critique', 'important', 'optionnel'] as const).map(prio => {
            const ps = PRIORITY_STYLE[prio]
            const items = byPriority[prio]
            const subtitle = prio === 'critique' ? 'Faire maintenant' : prio === 'important' ? 'Faire dans 90 jours' : 'Selon budget'
            const desc = prio === 'critique' ? 'Obligations légales — risque d\'amende'
              : prio === 'important' ? 'Écarts significatifs — bonnes pratiques CAI'
              : 'Renforcement recommandé — cadre ISO/NIST'
            return (
              <div key={prio} className="flex flex-col">
                <div className={`rounded-t-lg border-x border-t px-3 py-2.5 ${prio === 'critique' ? 'bg-[#FEF2F2] border-[#FECACA]' : prio === 'important' ? 'bg-[#FFF7ED] border-[#FED7AA]' : 'bg-[#F4F5F7] border-[#E4E8EF]'}`}>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className={`w-2 h-2 rounded-full ${ps.dot}`} />
                    <span className="text-[11px] font-semibold text-[#0F1728]">{ps.label}</span>
                    <span className="ml-auto text-[10px] text-[#6B7A99]">{items.length} tâches</span>
                  </div>
                  <div className="text-[9px] text-[#6B7A99]">{subtitle}</div>
                  <div className="text-[9px] text-[#6B7A99] italic mt-0.5">{desc}</div>
                </div>
                <div className="flex-1 border border-[#E4E8EF] rounded-b-lg p-2.5 space-y-2 bg-[#FAFBFC]" style={{ minHeight: '160px' }}>
                  {items.length === 0 ? (
                    <div className="text-[10px] text-[#1A7F5A] text-center py-6">Aucun écart dans cette catégorie</div>
                  ) : (
                    items.map(({ t, costed }) => (
                      <div key={t.id} className={`bg-white border rounded p-2.5 ${ps.border}`}>
                        <div className="text-[11px] font-medium text-[#0F1728] mb-1 leading-snug">{t.name}</div>
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          <span className={`px-1 py-0.5 border rounded text-[8px] ${ps.badge}`}>
                            {ps.label}
                          </span>
                          <span className="px-1 py-0.5 border border-[#E4E8EF] rounded text-[8px] text-[#6B7A99] bg-[#F8F9FC]">
                            {NIVEAU_LBL[t.niveau]}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[9px] text-[#6B7A99]">
                          <span>{Math.round(costed.dur) || 1}j · {t.role}</span>
                          <span className="font-mono font-semibold text-[#0F1728]">
                            {costed.costZero ? <span className="text-[#1A7F5A]">0 $</span> : FMT(costed.cost)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Budget summary — positive framing */}
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-5 mb-4">
          <div className="text-[11px] font-semibold text-[#0F1728] mb-1">
            Votre plan de conformité — {FMT(budget)}
          </div>
          <div className="text-[11px] text-[#6B7A99] mb-4">
            Avec votre budget, vous pouvez couvrir :
          </div>
          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-3">
              <span className="w-5 h-5 rounded bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center text-[#1A7F5A] text-[9px] font-bold flex-shrink-0">✓</span>
              <span className="text-[12px] text-[#3D4F6B]">
                <span className="font-semibold text-[#0F1728]">{absorbed.length} tâches à 0 $</span>{' '}— ressources internes existantes
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-5 h-5 rounded bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0057D9] text-[9px] font-bold flex-shrink-0">✓</span>
              <span className="text-[12px] text-[#3D4F6B]">
                <span className="font-semibold text-[#0F1728]">{inBudget.length} tâches payantes</span>{' '}dans votre budget
              </span>
            </div>
          </div>
          <div className="border-t border-[#E4E8EF] pt-3 space-y-1.5 mb-3">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#6B7A99]">Total obligations couvertes</span>
              <span className="font-semibold text-[#0F1728]">{absorbed.length + inBudget.length} / {classified.length}</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-[#6B7A99]">Coût réel</span>
              <span className="font-mono font-semibold text-[#0F1728]">{FMT(budgetUsed)} / {FMT(budget)}</span>
            </div>
            {budgetRestant > 0 && (
              <div className="flex justify-between text-[11px]">
                <span className="text-[#6B7A99]">Budget restant</span>
                <span className="font-mono font-semibold text-[#1A7F5A]">{FMT(budgetRestant)}</span>
              </div>
            )}
            {outBudget.length > 0 && (
              <div className="flex justify-between text-[11px]">
                <span className="text-[#6B7A99]">À planifier en Phase 2</span>
                <span className="font-mono text-[#B45309]">{outBudget.length} tâches · {FMT(outBudget.reduce((s, x) => s + x.costed.cost, 0))}</span>
              </div>
            )}
          </div>
          {/* Budget bar */}
          <div className="h-1.5 bg-[#F4F5F7] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, budget > 0 ? (budgetUsed / budget) * 100 : 0)}%`, background: budgetRestant > 0 ? '#0057D9' : '#1A7F5A' }}
            />
          </div>
        </div>

        {/* CTA */}
        <div className="flex gap-3">
          <Link href="/plan"
            className="flex-1 text-center px-4 py-3 bg-[#0057D9] text-white text-[12px] font-medium rounded hover:bg-[#0046B5] transition-colors">
            Générer le plan d&apos;action détaillé →
          </Link>
          <Link href="/ecarts"
            className="flex-1 text-center px-4 py-3 border border-[#0057D9] text-[#0057D9] text-[12px] rounded hover:bg-[#EFF6FF] transition-colors">
            Analyse des écarts →
          </Link>
        </div>
      </div>

      {/* Multi-clients */}
      <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded-lg p-3 text-[10px] text-[#6B7A99] flex flex-wrap gap-4">
        <span>&#10003; Données séparées par organisation</span>
        <span>&#10003; Accès sécurisé par authentification</span>
        <span>&#10003; Export PDF par dossier client</span>
      </div>

      <FlowNav
        prev={{ href: '/diagnostic', label: 'Diagnostic' }}
        next={{ href: '/ecarts', label: 'Analyse des écarts' }}
      />
      <MethodologieFooter />
    </div>
  )
}
