import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Brain, Calendar, Scale, AlertTriangle, Info,
  TrendingUp, GitBranch, Users, Zap, CheckCircle,
} from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { computeScore, getFactors } from '@/lib/scores'
import { WD } from '@/lib/loi25'
import { buildOptimalPlan } from '@/lib/calcul'
import { DashboardBudgetSimulator } from '@/components/DashboardBudgetSimulator'
import { DashboardSimModal } from '@/components/DashboardSimModal'
import { ExportPDFButton } from '@/components/ExportPDFButton'
import { FrameworkSelector } from '@/components/FrameworkSelector'
import { getTasksForFramework, getFrameworkStats, FRAMEWORK_LABELS } from '@/lib/iso27001-controls'
import type { FrameworkType } from '@/lib/iso27001-controls'

// ── Helpers ───────────────────────────────────────────────────────────────────

const FMT = (n: number) =>
  n.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

function getBenchmarkSecteur(secteur: string | null | undefined) {
  const map: Record<string, { label: string; score: number }> = {
    sante:        { label: 'Santé',                   score: 58 },
    finance:      { label: 'Services financiers',     score: 71 },
    education:    { label: 'Éducation',               score: 62 },
    commerce:     { label: 'Commerce',                score: 38 },
    tech:         { label: 'Technologies / SaaS',     score: 65 },
    rh:           { label: 'Services RH',             score: 52 },
    juridique:    { label: 'Juridique',               score: 70 },
    gouvernement: { label: 'Organisation publique',   score: 55 },
    industrie:    { label: 'Industrie / Manufacture', score: 41 },
    autre:        { label: 'Autre',                   score: 45 },
  }
  return map[secteur ?? ''] ?? { label: 'Secteur moyen QC', score: 50 }
}

// ─────────────────────────────────────────────────────────────────────────────

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ framework?: string }>
}) {
  const { userId, orgId } = await auth()
  if (!userId) redirect('/sign-in')

  const params = await searchParams
  const framework = (['loi25', 'iso27001', 'les_deux'].includes(params.framework ?? '')
    ? params.framework
    : 'loi25') as FrameworkType
  const tasks = getTasksForFramework(framework)
  const frameworkStats = {
    loi25:    getFrameworkStats('loi25'),
    iso27001: getFrameworkStats('iso27001'),
    les_deux: getFrameworkStats('les_deux'),
  }

  let org = null
  let lastDiag = null
  let tachesComplete = 0
  let incidentsOuverts = 0
  let hasGapAnalysis = false

  const effectiveOrgId = orgId ?? userId
  if (effectiveOrgId) {
    try {
      org = await prisma.organisation.findUnique({
        where: { clerkOrgId: effectiveOrgId },
        include: {
          diagnostics: { orderBy: { createdAt: 'desc' }, take: 1 },
          taches: true,
          incidents: true,
        },
      })
      if (org) {
        lastDiag = org.diagnostics[0] ?? null
        tachesComplete = org.taches.filter(t => t.statut === 'COMPLETE').length
        incidentsOuverts = org.incidents.filter(i => i.statut === 'ouvert').length
        const gap = await prisma.gapAnalyse.findFirst({ where: { orgId: org.id }, select: { id: true } })
        hasGapAnalysis = !!gap
      }
    } catch { /* DB not connected */ }
  }

  const sr = lastDiag ? computeScore(lastDiag.reponses as (0 | 5 | 10 | null)[]) : null
  const benchmark = getBenchmarkSecteur(org?.secteur)

  // ── Build plan ──────────────────────────────────────────────────────────────
  let plan = null
  if (org && sr) {
    try {
      const fac = getFactors(org.employes ?? '', org.itComplexite ?? 'modere', org.transferts ?? 'non', sr.mf)
      const skills = {
        juriste: org.hasJuriste ?? false, ti: org.hasTI ?? false,
        rh: org.hasRH ?? false, compliance: org.hasCompliance ?? false, direction: org.hasDirection ?? false,
      }
      plan = buildOptimalPlan(tasks, fac, org.budget ?? 100000, org.delaiMois ?? 12, org.employesDispos ?? 3, org.employes ?? '11-50', skills, null)
    } catch { /* ignore */ }
  }

  // ── Hero metrics ────────────────────────────────────────────────────────────
  const critTasks = plan?.tasks.filter(t => t.niveau === 'legal' && t.legal) ?? []
  const nbCritiques = critTasks.length
  const budgetRecommande = critTasks.reduce((s, t) => s + t.cost, 0)
  const maxMoisFin = critTasks.length > 0 ? Math.max(...critTasks.map(t => Math.ceil(t.end / WD))) : 0
  const semainesCritiques = Math.ceil(maxMoisFin * 4.3)
  const nbNonRespectees = sr ? sr.nonConformes : 0

  // ── Score badge ─────────────────────────────────────────────────────────────
  const scoreBadge = !sr ? null
    : sr.score < 40 ? { label: 'Non conforme', color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' }
    : sr.score < 70 ? { label: 'À risque',     color: '#B45309', bg: '#FFF7ED', border: '#FED7AA' }
    :                 { label: 'Conforme',      color: '#1A7F5A', bg: '#F0FDF4', border: '#BBF7D0' }

  const scoreStroke = sr
    ? sr.levelColor === 'green' ? '#1A7F5A' : sr.levelColor === 'amber' ? '#B45309' : '#B91C1C'
    : '#E4E8EF'

  // ── Risk table ──────────────────────────────────────────────────────────────
  const prob = !sr ? 40 : sr.score < 40 ? 72 : sr.score < 70 ? 38 : 12
  const riskRows = [
    {
      risque: 'Enquête CAI',
      now: `${prob}%`,
      j30: `${Math.min(99, prob + 12)}%`,
      sansAction: `${Math.min(99, prob + 35)}%`,
      trend: true,
      level: prob > 50 ? 'high' : prob > 25 ? 'med' : 'low',
    },
    {
      risque: 'Amende Art. 93',
      now: sr && sr.score < 40 ? 'Élevée' : sr && sr.score < 70 ? 'Modérée' : 'Faible',
      j30: sr && sr.score < 40 ? 'Élevée' : 'Modérée',
      sansAction: 'Élevée (25 M$)',
      trend: sr ? sr.score < 70 : true,
      level: sr && sr.score < 40 ? 'high' : 'med',
    },
    {
      risque: 'Obligations couvertes',
      now: `${plan ? plan.legalCovered : 0} / ${plan ? plan.legalTotal : tasks.filter(t => t.legal).length}`,
      j30: `${plan ? plan.legalCovered : 0} / ${plan ? plan.legalTotal : tasks.filter(t => t.legal).length}`,
      sansAction: `${tachesComplete} / ${tasks.filter(t => t.legal).length}`,
      trend: false,
      level: tachesComplete < 5 ? 'high' : 'low',
    },
    {
      risque: 'Délai mise en conformité',
      now: semainesCritiques > 0 ? `${semainesCritiques} sem.` : `${maxMoisFin || '?'} mois`,
      j30: `+4 sem.`,
      sansAction: 'Indéfini',
      trend: true,
      level: 'med',
    },
  ]

  // ── Resources ───────────────────────────────────────────────────────────────
  const capacity = (org?.delaiMois ?? 12) * WD
  const roleGroups: { label: string; roles: string[]; available: boolean }[] = [
    { label: 'Juridique',      roles: ['Juriste', 'Conseiller'],           available: org?.hasJuriste ?? false },
    { label: 'Équipe TI',      roles: ['TI', 'Analyste TI', 'Sécurité'],   available: org?.hasTI ?? false },
    { label: 'Compliance',     roles: ['Compliance', 'Consultant'],         available: org?.hasCompliance ?? false },
    { label: 'Direction',      roles: ['Direction'],                        available: org?.hasDirection ?? false },
    { label: 'RH / Formation', roles: ['RH', 'Formateur'],                 available: org?.hasRH ?? false },
  ]
  const resources = roleGroups.map(g => {
    const days = plan?.tasks
      .filter(t => g.roles.some(r => t.role.includes(r)))
      .reduce((s, t) => s + t.dur, 0) ?? 0
    const load = capacity > 0 ? Math.min(100, Math.round((days / capacity) * 100)) : 0
    return { ...g, days, load }
  })

  // ── Top 5 smart ─────────────────────────────────────────────────────────────
  const top5 = (plan?.tasks ?? [])
    .filter(t => t.legal)
    .sort((a, b) => (a.dep ?? 0) - (b.dep ?? 0))
    .slice(0, 5)

  const legalTotal = tasks.filter(t => t.legal).length
  const legalPct = legalTotal > 0 ? Math.round((Math.min(tachesComplete, legalTotal) / legalTotal) * 100) : 0

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">

      {/* Page header with framework selector */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <h1 className="text-[13px] font-semibold text-[#0F1728]">Tableau de bord</h1>
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full border"
              style={{
                color: FRAMEWORK_LABELS[framework].color,
                background: FRAMEWORK_LABELS[framework].bg,
                borderColor: FRAMEWORK_LABELS[framework].border,
              }}
            >
              {FRAMEWORK_LABELS[framework].short} · {frameworkStats[framework].total} tâches
            </span>
          </div>
          <p className="text-[10px] text-[#6B7A99]">Pilotage décisionnel — conformité {FRAMEWORK_LABELS[framework].label}</p>
        </div>
        <div className="flex items-center gap-2">
          <FrameworkSelector current={framework} stats={frameworkStats} />
          <ExportPDFButton variant="outline" label="Rapport PDF" />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          1. BLOC DÉCISION
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#0F1728' }}>
        <div className="grid grid-cols-3 divide-x divide-white/10">

          {/* Recommandation automatique */}
          <div className="p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#EF444420' }}>
                <Brain size={15} style={{ color: '#EF4444' }} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#9CA3AF' }}>
                Recommandation automatique
              </span>
            </div>
            <div>
              <div className="text-[32px] font-mono font-bold leading-none" style={{ color: nbCritiques > 0 ? '#EF4444' : '#34D399' }}>
                {plan ? nbCritiques : '—'}
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: '#9CA3AF' }}>
                {plan ? `obligation${nbCritiques !== 1 ? 's' : ''} légale${nbCritiques !== 1 ? 's' : ''} dans le plan` : 'Complétez le diagnostic'}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: '#4B5563' }}>
                Art. 3 · 12 · 23 Loi 25 — sanctions immédiates
              </div>
            </div>
            <Link href="/plan"
              className="self-start text-[10px] font-semibold px-3 py-1.5 rounded transition-opacity hover:opacity-80"
              style={{ background: '#EF444418', color: '#EF4444', border: '1px solid #EF444430' }}
            >
              Voir le plan d&apos;action →
            </Link>
          </div>

          {/* Budget recommandé */}
          <div className="p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#1A7F5A20' }}>
                <Scale size={15} style={{ color: '#34D399' }} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#9CA3AF' }}>
                Budget recommandé
              </span>
            </div>
            <div>
              <div className="text-[32px] font-mono font-bold leading-none" style={{ color: '#34D399' }}>
                {plan ? FMT(budgetRecommande) : '—'}
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: '#9CA3AF' }}>
                pour couvrir toutes les obligations légales
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: '#4B5563' }}>
                sur {org?.budget ? FMT(org.budget) : '?'} de budget disponible
              </div>
            </div>
            <DashboardSimModal initBudget={org?.budget ?? 100000} />
          </div>

          {/* Délai critique */}
          <div className="p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#0057D920' }}>
                <Calendar size={15} style={{ color: '#60A5FA' }} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#9CA3AF' }}>
                Délai cible
              </span>
            </div>
            <div>
              <div className="text-[32px] font-mono font-bold leading-none" style={{ color: '#60A5FA' }}>
                {semainesCritiques > 0 ? `${semainesCritiques} sem.` : '—'}
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: '#9CA3AF' }}>
                pour couvrir les obligations légales
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: '#4B5563' }}>
                ~{maxMoisFin || '?'} mois · chemin optimisé
              </div>
            </div>
            <Link href="/couts?tab=gantt"
              className="self-start text-[10px] font-semibold px-3 py-1.5 rounded transition-opacity hover:opacity-80"
              style={{ background: '#0057D918', color: '#60A5FA', border: '1px solid #0057D930' }}
            >
              Voir le Gantt interactif →
            </Link>
          </div>
        </div>

        {/* Alerte Loi 25 */}
        {nbNonRespectees > 0 && (
          <div className="mx-4 mb-4 rounded-lg px-4 py-3 flex items-center gap-3"
            style={{ background: '#B91C1C15', border: '1px solid #B91C1C35' }}
          >
            <AlertTriangle size={14} className="flex-shrink-0" style={{ color: '#EF4444' }} />
            <span className="text-[11px] font-semibold" style={{ color: '#FCA5A5' }}>
              {nbNonRespectees} obligation{nbNonRespectees !== 1 ? 's' : ''} non respectée{nbNonRespectees !== 1 ? 's' : ''} identifiée{nbNonRespectees !== 1 ? 's' : ''}
            </span>
            <span className="text-[10px]" style={{ color: '#9CA3AF' }}>
              sur {sr?.answered ?? 0}/10 critères évalués · Art. 93 — amende jusqu&apos;à 25 M$ ou 4% CA
            </span>
            <Link href="/ecarts" className="ml-auto text-[9px] font-bold px-2.5 py-1 rounded"
              style={{ background: '#EF444425', color: '#FCA5A5' }}>
              Voir les écarts →
            </Link>
          </div>
        )}
        {!lastDiag && (
          <div className="mx-4 mb-4 rounded-lg px-4 py-3 flex items-center gap-3"
            style={{ background: '#1E3A5F40', border: '1px solid #1E3A5F60' }}
          >
            <Info size={13} className="flex-shrink-0" style={{ color: '#60A5FA' }} />
            <span className="text-[11px]" style={{ color: '#9CA3AF' }}>
              Complétez le diagnostic pour voir vos métriques personnalisées
            </span>
            <Link href="/diagnostic" className="ml-auto text-[10px] font-bold px-3 py-1 rounded"
              style={{ background: '#0057D9', color: 'white' }}>
              Démarrer →
            </Link>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. SCORE BUSINESS
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Score anneau + traduction */}
        <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
          <div className="flex items-start gap-4">
            {/* SVG ring */}
            <div className="relative flex-shrink-0">
              <svg width="90" height="90" viewBox="0 0 90 90">
                <circle cx="45" cy="45" r="38" fill="none" stroke="#E4E8EF" strokeWidth="7" />
                <circle
                  cx="45" cy="45" r="38"
                  fill="none"
                  stroke={scoreStroke}
                  strokeWidth="7"
                  strokeDasharray={`${((sr?.score ?? 0) / 100) * 238.8} 238.8`}
                  strokeLinecap="round"
                  transform="rotate(-90 45 45)"
                />
                <text x="45" y="49" textAnchor="middle" fontSize="18" fontWeight="700" fill={scoreStroke}>
                  {sr?.score ?? '—'}
                </text>
              </svg>
            </div>
            <div className="flex-1">
              {scoreBadge && (
                <span className="text-[9px] font-bold px-2.5 py-1 rounded-full border mb-2 inline-block uppercase tracking-wide"
                  style={{ background: scoreBadge.bg, color: scoreBadge.color, borderColor: scoreBadge.border }}>
                  {scoreBadge.label}
                </span>
              )}
              <div className="text-[13px] font-semibold text-[#0F1728] mt-1">
                {!sr ? 'Diagnostic non complété'
                  : sr.score < 40 ? 'Conformité insuffisante — exposition légale élevée'
                  : sr.score < 70 ? 'Conformité partielle — risque modéré'
                  : 'Programme structuré — risque faible'}
              </div>
              <p className="text-[11px] text-[#6B7A99] mt-1 leading-relaxed">
                {!sr ? 'Lancez le diagnostic pour obtenir votre score de maturité Loi 25.'
                  : sr.score < 40 ? `Votre organisation est en infraction sur ${sr.nonConformes} critères en vigueur depuis 2022.`
                  : sr.score < 70 ? `Des lacunes identifiées dans ${sr.nonConformes} critères. Un plan structuré est recommandé.`
                  : `${sr.conformes}/10 critères conformes. Maintenir le cap et planifier l'audit annuel.`}
              </p>
              {sr && (
                <div className="flex gap-3 mt-2 text-[9px] text-[#6B7A99]">
                  <span className="text-[#1A7F5A] font-semibold">{sr.conformes} ✓ Conformes</span>
                  <span className="text-[#B45309] font-semibold">{sr.partiels} ◑ Partiels</span>
                  <span className="text-[#B91C1C] font-semibold">{sr.nonConformes} ✗ Non-conformes</span>
                </div>
              )}
            </div>
          </div>

          {/* Domain mini-bars */}
          {sr && (
            <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-[#E4E8EF]">
              {Object.values(sr.domaines).map(d => {
                const c = d.score >= 70 ? '#1A7F5A' : d.score >= 40 ? '#B45309' : '#B91C1C'
                return (
                  <div key={d.label}>
                    <div className="flex justify-between text-[9px] mb-0.5">
                      <span className="text-[#6B7A99]">{d.label}</span>
                      <span className="font-mono font-semibold" style={{ color: c }}>{d.answered > 0 ? `${d.score}%` : '—'}</span>
                    </div>
                    <div className="h-1.5 bg-[#E4E8EF] rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${d.score}%`, background: c }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Benchmark sectoriel */}
        <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-4">
            Benchmark sectoriel — {benchmark.label}
          </div>

          {/* Bar 1 — votre score */}
          <div className="mb-3">
            <div className="flex justify-between items-center text-[10px] mb-1">
              <span className="text-[#3D4F6B] font-medium">Votre score</span>
              <span className="font-mono font-bold" style={{ color: scoreStroke }}>{sr?.score ?? '—'}/100</span>
            </div>
            <div className="h-3 bg-[#E4E8EF] rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all"
                style={{ width: `${sr?.score ?? 0}%`, background: scoreStroke }} />
            </div>
          </div>

          {/* Bar 2 — moyenne secteur */}
          <div className="mb-4">
            <div className="flex justify-between items-center text-[10px] mb-1">
              <span className="text-[#6B7A99]">Moyenne {benchmark.label}</span>
              <span className="font-mono text-[#6B7A99]">{benchmark.score}/100</span>
            </div>
            <div className="h-3 bg-[#E4E8EF] rounded-full overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${benchmark.score}%`, background: '#1E3A5F60' }} />
            </div>
          </div>

          {/* Delta */}
          {sr && (
            <div className="text-[11px] px-3 py-2 rounded-lg"
              style={{
                background: sr.score >= benchmark.score ? '#F0FDF4' : '#FFF7ED',
                color: sr.score >= benchmark.score ? '#1A7F5A' : '#B45309',
              }}>
              {sr.score >= benchmark.score
                ? `✓ Vous dépassez la moyenne de votre secteur de ${sr.score - benchmark.score} points`
                : `Vous êtes ${benchmark.score - sr.score} points sous la moyenne de votre secteur`}
            </div>
          )}

          {/* Obligations bar */}
          <div className="mt-4 pt-4 border-t border-[#E4E8EF]">
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-[#6B7A99]">Obligations légales couvertes</span>
              <span className="font-mono font-medium text-[#0F1728]">
                {Math.min(tachesComplete, legalTotal)}/{legalTotal} ({legalPct}%)
              </span>
            </div>
            <div className="h-2 bg-[#E4E8EF] rounded-full overflow-hidden">
              <div className="h-full rounded-full"
                style={{ width: `${legalPct}%`, background: legalPct >= 70 ? '#1A7F5A' : legalPct >= 40 ? '#B45309' : '#B91C1C' }} />
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. RISQUES PRÉDICTIFS
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Risques prédictifs</div>
            <div className="text-[11px] text-[#6B7A99] mt-0.5">Évolution estimée si aucune action n&apos;est engagée</div>
          </div>
        </div>

        {/* Risk table */}
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-[#E4E8EF]">
                {['Risque', 'Maintenant', '30 jours', 'Sans action'].map(h => (
                  <th key={h} className="text-left py-2 px-3 text-[9px] font-semibold text-[#6B7A99] uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {riskRows.map((row, i) => {
                const levelColor = row.level === 'high' ? '#B91C1C' : row.level === 'med' ? '#B45309' : '#1A7F5A'
                const levelBg = row.level === 'high' ? '#FEF2F2' : row.level === 'med' ? '#FFF7ED' : '#F0FDF4'
                return (
                  <tr key={i} className="border-b border-[#E4E8EF] hover:bg-[#FAFBFC]">
                    <td className="py-2.5 px-3 font-medium text-[#0F1728]">{row.risque}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-full font-semibold"
                        style={{ background: levelBg, color: levelColor }}>
                        {row.now}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        {row.trend && <TrendingUp size={10} style={{ color: '#B45309' }} />}
                        <span className="font-mono text-[10px] text-[#B45309]">{row.j30}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        {row.trend && <TrendingUp size={10} style={{ color: '#B91C1C' }} />}
                        <span className="font-mono text-[10px] font-semibold text-[#B91C1C]">{row.sansAction}</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <p className="text-[9px] text-[#9CA3AF] mb-5">
          * Estimations indicatives basées sur le profil organisationnel — non un avis juridique. Source : décisions CAI 2022–2024.
        </p>

        {/* 4-step timeline */}
        <div className="relative">
          <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-3">Feuille de route recommandée</div>
          <div className="flex items-start gap-0">
            {[
              { label: 'Immédiat',   desc: 'Nommer PRP · Registre incidents',            color: '#B91C1C', bg: '#FEF2F2' },
              { label: '0–90 jours', desc: 'Politique confidentialité · Cartographie',   color: '#B45309', bg: '#FFF7ED' },
              { label: '3–6 mois',   desc: 'EFVP · Consentement · Droits des personnes', color: '#0057D9', bg: '#EFF6FF' },
              { label: 'Long terme', desc: 'Audit annuel · ISO 27001 · Formation',        color: '#1A7F5A', bg: '#F0FDF4' },
            ].map((step, i, arr) => (
              <div key={i} className="flex items-start flex-1">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                      style={{ background: step.color }}>
                      {i + 1}
                    </div>
                    {i < arr.length - 1 && (
                      <div className="flex-1 h-px" style={{ background: '#E4E8EF' }} />
                    )}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: step.color }}>{step.label}</div>
                  <div className="text-[10px] text-[#3D4F6B] leading-relaxed">{step.desc}</div>
                </div>
                {i < arr.length - 1 && <div className="w-4 flex-shrink-0" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. COÛT EXPLICABLE + SLIDER
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Coût explicable</div>
            <div className="text-[11px] text-[#6B7A99] mt-0.5">
              Décomposition · Tarifs marché QC 2025 · Estimation ±20%
            </div>
          </div>
          <Link href="/couts" className="text-[10px] text-[#0057D9] hover:underline">
            Voir le détail →
          </Link>
        </div>
        <DashboardBudgetSimulator initBudget={org?.budget ?? 100000} />
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          5. RESSOURCES
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Charge des équipes</div>
            <div className="text-[11px] text-[#6B7A99] mt-0.5">
              Sur {org?.delaiMois ?? 12} mois · {org?.employesDispos ?? 3} employés disponibles
            </div>
          </div>
          <Link href="/parametres" className="text-[10px] text-[#6B7A99] hover:text-[#0057D9]">
            Modifier les ressources →
          </Link>
        </div>
        <div className="space-y-3">
          {resources.map(r => {
            const color = r.load > 70 ? '#B91C1C' : r.load > 40 ? '#B45309' : '#1A7F5A'
            const bg = r.load > 70 ? '#FEF2F2' : r.load > 40 ? '#FFF7ED' : '#F0FDF4'
            const border = r.load > 70 ? '#FECACA' : r.load > 40 ? '#FED7AA' : '#BBF7D0'
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0"
                      style={{ background: color }}>
                      <Users size={11} />
                    </div>
                    <span className="text-[11px] font-medium text-[#0F1728]">{r.label}</span>
                    {!r.available && (
                      <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#F4F5F7] text-[#6B7A99] border border-[#E4E8EF]">
                        Ressource externe
                      </span>
                    )}
                    {r.available && (
                      <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#F0FDF4] text-[#1A7F5A] border border-[#BBF7D0]">
                        Interne disponible
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.load > 70 && (
                      <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full border"
                        style={{ background: bg, color, borderColor: border }}>
                        ⚠ Surchargé
                      </span>
                    )}
                    <span className="text-[10px] font-mono font-semibold" style={{ color }}>
                      {r.load}%
                    </span>
                    <span className="text-[9px] text-[#9CA3AF]">({r.days}j)</span>
                  </div>
                </div>
                <div className="h-2 bg-[#E4E8EF] rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all"
                    style={{ width: `${r.load}%`, background: color }} />
                </div>
              </div>
            )
          })}
        </div>
        {resources.some(r => r.load > 70) && (
          <div className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <AlertTriangle size={13} className="flex-shrink-0 mt-0.5 text-[#B91C1C]" />
            <p className="text-[10px] text-[#B91C1C]">
              Une ou plusieurs équipes dépassent 70% de capacité. Envisagez d&apos;augmenter le délai,
              le budget, ou d&apos;externaliser certaines tâches.
            </p>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          6. TOP 5 SMART
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#E4E8EF] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Top 5 actions prioritaires</div>
            <div className="text-[11px] text-[#6B7A99] mt-0.5">Obligations légales selon buildOptimalPlan — triées par dépendances</div>
          </div>
          <Link href="/plan" className="text-[10px] text-[#0057D9] hover:underline">
            Voir toutes les tâches →
          </Link>
        </div>
        <div className="space-y-2">
          {top5.length === 0 ? (
            <div className="text-[12px] text-[#6B7A99] py-4 text-center">
              Complétez le diagnostic pour voir vos actions prioritaires
            </div>
          ) : top5.map((t, i) => {
            const depTask = t.dep ? tasks.find(x => x.id === t.dep) : null
            const impact = t.cost > 0 ? FMT(t.cost) : 'Absorbé — 0 $'
            return (
              <div key={t.id} className="flex items-start gap-3 p-3 rounded-lg border border-[#E4E8EF] hover:border-[#0057D9] transition-colors">
                {/* Rank */}
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                  style={{ background: i === 0 ? '#B91C1C' : i < 3 ? '#B45309' : '#1E3A5F' }}>
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2 flex-wrap">
                    <span className="text-[12px] font-semibold text-[#0F1728]">{t.name}</span>
                    {/* Impact badge */}
                    <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] flex-shrink-0">
                      {impact}
                    </span>
                    {/* Dependency badge */}
                    {depTask && (
                      <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF7ED] text-[#B45309] border border-[#FED7AA] flex items-center gap-1 flex-shrink-0">
                        <GitBranch size={8} />
                        Après T{depTask.id}
                      </span>
                    )}
                    {/* Parallel badge */}
                    {t.estParallele && (
                      <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FEF3C7] flex items-center gap-1 flex-shrink-0">
                        <Zap size={8} />
                        Parallèle
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#6B7A99] mt-0.5">
                    {t.articleLoi25} · {t.phase} · {t.role} · {t.dur}j
                  </div>
                  {t.costZero && (
                    <div className="flex items-center gap-1 mt-0.5 text-[9px] text-[#1A7F5A]">
                      <CheckCircle size={9} />
                      Absorbable par une ressource interne existante
                    </div>
                  )}
                </div>
                <div className="flex-shrink-0 text-right">
                  <div className={`text-[11px] font-mono font-bold ${t.costZero ? 'text-[#1A7F5A]' : 'text-[#0F1728]'}`}>
                    {t.costZero ? '0 $' : FMT(t.cost)}
                  </div>
                  <div className="text-[8px] text-[#9CA3AF] mt-0.5 capitalize">{t.mode}</div>
                </div>
              </div>
            )
          })}
        </div>
        {top5.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#E4E8EF] flex justify-between items-center">
            <span className="text-[10px] text-[#6B7A99]">
              Total Top 5 : {FMT(top5.reduce((s, t) => s + t.cost, 0))}
            </span>
            <Link href="/plan"
              className="text-[10px] font-medium px-3 py-1.5 rounded bg-[#1E3A5F] text-white hover:bg-[#162D4A] transition-colors">
              Voir le plan complet →
            </Link>
          </div>
        )}
      </div>

      {/* Footer legal */}
      <div className="text-[10px] text-[#9CA3AF] border-t border-[#E4E8EF] pt-4 leading-relaxed">
        ℹ Information à titre informatif uniquement — non un avis juridique · Loi 25 QC · ISO 27001 · PMI PMBOK ·
        Estimation ±20% · Sources au 1er avril 2026 · Consultez un conseiller juridique spécialisé.
      </div>
    </div>
  )
}
