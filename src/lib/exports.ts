// ════════════════════════════════════════════
// Export CSV et PDF
// ════════════════════════════════════════════

import type { OptimalPlan } from './calcul'
import { NIVEAU_LBL } from './loi25'

export function exportPlanCSV(plan: OptimalPlan): string {
  const headers = ['#','Tâche','Phase','Rôle','Durée (j)','Coût ext. ($)','Coût int. ($)','Coût plan ($)','Mode','Légal','Niveau']
  const rows = plan.tasks.map(t => [
    t.id,
    `"${t.name}"`,
    t.phase,
    t.role,
    t.dur,
    t.costExt,
    t.costInt,
    t.cost,
    t.useExt ? 'Externe' : t.costZero ? 'Absorbé' : 'Internalisé',
    t.legal ? 'Oui' : 'Non',
    NIVEAU_LBL[t.niveau] ?? t.niveau,
  ])
  return [headers, ...rows].map(r => r.join(',')).join('\n')
}

export function exportSuiviCSV(
  taches: Array<{ id: number; name: string; niveau: string }>,
  data: Record<number, { statut: string; responsable: string; echeance: string; note: string }>
): string {
  const headers = ['#','Tâche','Niveau','Statut','Responsable','Échéance','Note']
  const rows = taches.map(t => {
    const d = data[t.id] ?? {}
    return [t.id, `"${t.name}"`, t.niveau, d.statut ?? 'A_FAIRE', d.responsable ?? '', d.echeance ?? '', d.note ?? '']
  })
  return [headers, ...rows].map(r => r.join(',')).join('\n')
}

export function exportIncidentsCSV(
  incidents: Array<Record<string, unknown>>
): string {
  const headers = ['Date','Nature','Personnes','Risque','Mesures','CAI notifiée','Date notif.','Statut']
  const rows = incidents.map(d => [
    d.date, `"${d.nature}"`, d.personnes, d.risque,
    `"${d.mesures}"`, d.cai ? 'Oui' : 'Non', d.dateCai, d.statut
  ])
  return [headers, ...rows].map(r => r.join(',')).join('\n')
}

export function exportEfvpCSV(
  efvps: Array<Record<string, unknown>>
): string {
  const headers = ['Projet','Début','Fin','Risques','Mesures','Résidu','Approbation PRP','Statut']
  const rows = efvps.map(d => [
    `"${d.projet}"`, d.debut, d.fin,
    `"${d.risques}"`, `"${d.mesures}"`, d.residu, d.prp ? 'Oui' : 'Non', d.statut
  ])
  return [headers, ...rows].map(r => r.join(',')).join('\n')
}

export function downloadCSV(content: string, filename: string): void {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
