'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { exporterRapportComplet } from '@/lib/exportPDF'
import { computeScore, getFactors } from '@/lib/scores'
import { TASKS, WD } from '@/lib/loi25'
import { buildOptimalPlan } from '@/lib/calcul'
import { planifier, getMaxParallel } from '@/lib/planificateur'

interface Props {
  className?: string
  label?: string
  variant?: 'dark' | 'outline'
}

export function ExportPDFButton({ className = '', label = 'Télécharger le rapport PDF', variant = 'dark' }: Props) {
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      const [orgRes, diagRes, gapRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
        fetch('/api/gap-analysis').then(r => r.json()).catch(() => ({})),
      ])

      const org = orgRes?.org ?? {}
      const diagnostic = diagRes?.diagnostic ?? null
      const reponses = diagnostic?.reponses ?? Array(10).fill(null)

      const sr = computeScore(reponses)
      const fac = getFactors(
        org?.employes ?? '',
        org?.itComplexite ?? 'modere',
        org?.transferts ?? 'non',
        sr.mf,
      )
      const skills = {
        juriste:    org?.hasJuriste    ?? false,
        ti:         org?.hasTI         ?? false,
        rh:         org?.hasRH         ?? false,
        compliance: org?.hasCompliance ?? false,
        direction:  org?.hasDirection  ?? false,
      }

      const plan = buildOptimalPlan(
        TASKS, fac,
        org?.budget ?? 100000,
        org?.delaiMois ?? 12,
        org?.employesDispos ?? 3,
        org?.employes ?? '11-50',
        skills,
        null,
      )

      // Build planification stats for Gantt page
      const planTasks = plan.tasks.map(t => ({
        id: t.id, name: t.name, dur: Math.max(1, t.dur), dep: t.dep,
      }))
      const maxP = getMaxParallel(plan.empSize)
      const planResult = planifier(planTasks, maxP)
      const { planning } = planResult

      // Enrich tasks with CPM data for Gantt
      const cpmById = new Map(planning.map(p => [p.id, p]))
      const enriched = plan.tasks.map(t => {
        const cpm = cpmById.get(t.id)
        return {
          ...t,
          titre: t.name,
          cout: t.cost,
          duree: t.dur,
          priorite: t.niveau === 'legal' ? 'critique' : t.niveau === 'cai' ? 'important' : 'optionnel',
          moisDebut: cpm?.moisDebut ?? Math.max(1, Math.ceil(t.start / WD)),
          moisFin: cpm?.moisFin ?? Math.ceil(t.end / WD),
        }
      })

      const planifData = {
        dureeSansParallele: planResult.dureeSansParallele,
        dureeAvecParallele: planResult.dureeTotal,
        gainJours: planResult.gainJours,
        gainMois: planResult.gainMois,
        moisTotal: planResult.moisTotal,
      }

      const orgData = {
        nom: org?.nom ?? 'Organisation',
        secteur: org?.secteur,
        employes: org?.employes,
        itComplexite: org?.itComplexite,
        budget: org?.budget,
        delaiMois: org?.delaiMois,
      }

      const diagData = {
        score: sr.score,
        mf: sr.mf,
        mfacteur: sr.mf,
        reponses,
        domaines: sr.domaines,
        conformes: sr.conformes,
        partiels: sr.partiels,
        nonConformes: sr.nonConformes,
      }

      const planData = {
        ...plan,
        incluses: enriched,
        exclues: plan.excluded.map(t => ({
          ...t,
          titre: t.name,
          cout: t.cost,
          duree: t.dur,
          priorite: t.niveau === 'legal' ? 'critique' : t.niveau === 'cai' ? 'important' : 'optionnel',
        })),
        nbAbsorbes: plan.nbAbsorbed,
        economiesTotal: plan.savings,
      }

      await exporterRapportComplet(
        orgData,
        diagData,
        planData,
        planifData,
        gapRes?.gapAnalyse?.contenu ?? null,
      )
    } catch (e) {
      console.error('PDF export failed', e)
      alert('Erreur lors de la génération du PDF. Vérifiez la console pour plus de détails.')
    } finally {
      setLoading(false)
    }
  }

  const darkStyle = {
    background: '#1E3A5F',
    color: 'white',
    border: 'none',
  }
  const outlineStyle = {
    background: 'transparent',
    color: '#1E3A5F',
    border: '1px solid #1E3A5F',
  }

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className={`flex items-center gap-2 text-[11px] font-semibold px-4 py-2 rounded-lg transition-opacity hover:opacity-80 disabled:opacity-50 ${className}`}
      style={variant === 'outline' ? outlineStyle : darkStyle}
    >
      <Download size={13} />
      {loading ? 'Génération…' : label}
    </button>
  )
}
