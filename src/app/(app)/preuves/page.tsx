'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { TASKS } from '@/lib/loi25'

type Statut = 'A_FAIRE' | 'EN_COURS' | 'COMPLETE' | 'NON_APPLICABLE'

interface TacheStatut {
  tacheId: number
  statut: Statut
  responsable?: string
  dateEcheance?: string
  note?: string
  preuve?: string
}

const STATUT_LABELS: Record<Statut, { label: string; cls: string }> = {
  A_FAIRE: { label: 'À faire', cls: 'bg-[#F4F5F7] text-[#6B7A99] border-[#E4E8EF]' },
  EN_COURS: { label: 'En cours', cls: 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' },
  COMPLETE: { label: 'Complété', cls: 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]' },
  NON_APPLICABLE: { label: 'N/A', cls: 'bg-[#F4F5F7] text-[#6B7A99] border-[#E4E8EF]' },
}

const NIVEAU_LABELS: Record<string, string> = {
  legal: 'Obligation légale',
  cai: 'Bonne pratique CAI',
  iso: 'Cadre ISO/NIST',
  rec: 'Recommandation',
}

const PREUVES: Record<number, string> = {
  1:'Lettre de désignation + publication site web',2:'Politique confidentialité publiée',3:'Inventaire des RP',
  4:'Registre consentements',5:'Attestations formation',6:'Registre incidents (5 ans)',
  7:'Clauses contrats fournisseurs',8:'Rapport EFVP signé',9:'Registre demandes d\'accès',
  10:'Rapport pentest annuel',11:'Rapport audit sécurité',12:'Registre des risques',
  13:'Plan d\'action daté',14:'Procédure destruction',15:'Chartes employés signées',
  16:'Procédure consentement',17:'Politique conservation',18:'Politique minimisation',
  19:'Registre profilages',20:'Contrat transfert hors QC',21:'Rapport EFVP indépendant',
  22:'Registre tests sécurité',23:'Évaluation risques tiers',24:'Procédure portabilité',
  25:'Registre bases légales',26:'Documentation sécurité technique',27:'PCA/PRA',
  28:'Journalisation accès',29:'Cycle de vie données',30:'Révision politiques annuelle',
  31:'DPA sous-traitants',32:'Formation PRP spécialisée',33:'Tableau de bord conformité',
  34:'Rapport audit interne',35:'Plan amélioration continue'
}

function TrackerTab() {
  const [statuts, setStatuts] = useState<Record<number, TacheStatut>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<number | null>(null)

  const loadTaches = useCallback(async () => {
    try {
      const res = await fetch('/api/taches')
      if (res.ok) {
        const { taches } = await res.json()
        const map: Record<number, TacheStatut> = {}
        taches.forEach((t: TacheStatut) => { map[t.tacheId] = t })
        setStatuts(map)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadTaches() }, [loadTaches])

  const update = async (tacheId: number, field: keyof TacheStatut, value: string) => {
    const current = statuts[tacheId] ?? { tacheId, statut: 'A_FAIRE' }
    const updated = { ...current, [field]: value }
    setStatuts(prev => ({ ...prev, [tacheId]: updated }))
    setSaving(tacheId)
    try {
      await fetch('/api/taches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      })
    } finally {
      setSaving(null)
    }
  }

  const exportCSV = () => {
    const rows = [['#', 'Tâche', 'Niveau', 'Statut', 'Responsable', 'Échéance', 'Preuve attendue', 'Note']]
    TASKS.forEach(t => {
      const s = statuts[t.id] ?? {}
      rows.push([String(t.id), t.name, NIVEAU_LABELS[t.niveau] ?? t.niveau, s.statut ?? 'A_FAIRE', s.responsable ?? '', s.dateEcheance ?? '', PREUVES[t.id] ?? '', s.note ?? ''])
    })
    const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'suivi-obligations-loi25.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const completed = Object.values(statuts).filter(s => s.statut === 'COMPLETE').length

  if (loading) return <div className="text-[12px] text-[#6B7A99] animate-pulse py-4">Chargement...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="text-[12px] text-[#6B7A99]">
          {completed}/35 obligations complétées
        </div>
        <Button variant="outline" onClick={exportCSV} className="text-[11px] h-8 border-[#E4E8EF]">
          Exporter CSV
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="border-b border-[#E4E8EF]">
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide w-8">#</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Obligation</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide w-28">Statut</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide w-28">Responsable</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide w-28">Échéance</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">Preuve attendue</th>
              <th className="text-left py-2 px-2 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide w-24">Note</th>
            </tr>
          </thead>
          <tbody>
            {TASKS.map(t => {
              const s = statuts[t.id] ?? { tacheId: t.id, statut: 'A_FAIRE' as Statut }
              const sl = STATUT_LABELS[s.statut ?? 'A_FAIRE']
              return (
                <tr key={t.id} className="border-b border-[#E4E8EF] hover:bg-[#FAFBFC]">
                  <td className="py-2 px-2 font-mono text-[#6B7A99]">{t.id}</td>
                  <td className="py-2 px-2">
                    <div className="font-medium text-[#0F1728]">{t.name}</div>
                    <div className="text-[9px] text-[#6B7A99]">{NIVEAU_LABELS[t.niveau]}</div>
                  </td>
                  <td className="py-2 px-2">
                    <select
                      value={s.statut ?? 'A_FAIRE'}
                      onChange={e => update(t.id, 'statut', e.target.value)}
                      className="text-[10px] border border-[#E4E8EF] rounded px-1.5 py-1 bg-white text-[#0F1728] w-full"
                    >
                      {(Object.keys(STATUT_LABELS) as Statut[]).map(k => (
                        <option key={k} value={k}>{STATUT_LABELS[k].label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      defaultValue={s.responsable ?? ''}
                      onBlur={e => update(t.id, 'responsable', e.target.value)}
                      placeholder="Nom / courriel"
                      className="text-[10px] border border-[#E4E8EF] rounded px-1.5 py-1 bg-white text-[#0F1728] w-full outline-none focus:border-[#0057D9]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="date"
                      defaultValue={s.dateEcheance ?? ''}
                      onBlur={e => update(t.id, 'dateEcheance', e.target.value)}
                      className="text-[10px] border border-[#E4E8EF] rounded px-1.5 py-1 bg-white text-[#0F1728] w-full outline-none focus:border-[#0057D9]"
                    />
                  </td>
                  <td className="py-2 px-2 text-[10px] text-[#6B7A99] max-w-[160px]">{PREUVES[t.id] ?? '—'}</td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      defaultValue={s.note ?? ''}
                      onBlur={e => update(t.id, 'note', e.target.value)}
                      placeholder="Note..."
                      className="text-[10px] border border-[#E4E8EF] rounded px-1.5 py-1 bg-white text-[#0F1728] w-full outline-none focus:border-[#0057D9]"
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 text-[10px] text-[#6B7A99]">
        Sauvegarde automatique en base de données · Exportez régulièrement en CSV pour archivage.
      </div>
    </div>
  )
}

interface Incident {
  id: string
  dateDecouverte: string
  nature: string[]
  nbPersonnes?: number
  niveauRisque: string
  caiNotifiee: boolean
  statut: string
}

function IncidentsTab() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/incidents')
      if (res.ok) {
        const data = await res.json()
        setIncidents(data.incidents ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const exportCSV = () => {
    const rows = [['Date découverte', 'Nature', 'Personnes touchées', 'Niveau risque', 'CAI notifiée', 'Statut']]
    incidents.forEach(inc => {
      rows.push([
        inc.dateDecouverte ? new Date(inc.dateDecouverte).toLocaleDateString('fr-CA') : '',
        inc.nature?.join(', ') ?? '',
        String(inc.nbPersonnes ?? 0),
        inc.niveauRisque,
        inc.caiNotifiee ? 'Oui' : 'Non',
        inc.statut,
      ])
    })
    const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a')
    a.href = url; a.download = 'registre-incidents-loi25.csv'; a.click(); URL.revokeObjectURL(url)
  }

  if (loading) return <div className="text-[12px] text-[#6B7A99] animate-pulse py-4">Chargement...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <a href="/incidents" className="text-[12px] text-[#0057D9] hover:underline">
          + Déclarer un incident →
        </a>
        <Button variant="outline" onClick={exportCSV} className="text-[11px] h-8 border-[#E4E8EF]">
          Exporter CSV
        </Button>
      </div>
      {incidents.length === 0 ? (
        <div className="text-center py-8 text-[12px] text-[#6B7A99]">Aucun incident enregistré.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-[#E4E8EF]">
                {['Date', 'Nature', 'Personnes touchées', 'Risque', 'CAI notifiée', 'Statut'].map(h => (
                  <th key={h} className="text-left py-2 px-3 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {incidents.map(inc => (
                <tr key={inc.id} className="border-b border-[#E4E8EF] hover:bg-[#FAFBFC]">
                  <td className="py-2 px-3">{inc.dateDecouverte ? new Date(inc.dateDecouverte).toLocaleDateString('fr-CA') : '—'}</td>
                  <td className="py-2 px-3">{inc.nature?.join(', ') || '—'}</td>
                  <td className="py-2 px-3 font-mono">{inc.nbPersonnes ?? '?'}</td>
                  <td className="py-2 px-3">
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] ${inc.niveauRisque === 'eleve' ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' : inc.niveauRisque === 'moyen' ? 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' : 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]'}`}>
                      {inc.niveauRisque === 'eleve' ? 'Élevé' : inc.niveauRisque === 'moyen' ? 'Moyen' : 'Faible'}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] ${inc.caiNotifiee ? 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]' : 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]'}`}>
                      {inc.caiNotifiee ? 'Oui' : 'Non'}
                    </span>
                  </td>
                  <td className="py-2 px-3">{inc.statut}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[11px] text-[#B91C1C]">
        <strong>Art. 3.5 Loi 25</strong> — Ce registre doit être conservé 5 ans et présenté à la CAI sur demande.
      </div>
    </div>
  )
}

interface EFVP {
  id: string
  projet: string
  dateDebut: string
  residuRisque: string
  approbationPRP: boolean
  statut: string
}

function EFVPTab() {
  const [efvps, setEfvps] = useState<EFVP[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/efvp')
      if (res.ok) {
        const data = await res.json()
        setEfvps(data.efvps ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <div className="text-[12px] text-[#6B7A99] animate-pulse py-4">Chargement...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <a href="/incidents" className="text-[12px] text-[#0057D9] hover:underline">
          + Créer une EFVP →
        </a>
      </div>
      {efvps.length === 0 ? (
        <div className="text-center py-8 text-[12px] text-[#6B7A99]">Aucune EFVP enregistrée.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-[#E4E8EF]">
                {['Projet', 'Date début', 'Résidu de risque', 'Approbation PRP', 'Statut'].map(h => (
                  <th key={h} className="text-left py-2 px-3 text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {efvps.map(e => (
                <tr key={e.id} className="border-b border-[#E4E8EF] hover:bg-[#FAFBFC]">
                  <td className="py-2 px-3 font-medium text-[#0F1728]">{e.projet}</td>
                  <td className="py-2 px-3">{e.dateDebut ? new Date(e.dateDebut).toLocaleDateString('fr-CA') : '—'}</td>
                  <td className="py-2 px-3">
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] ${e.residuRisque === 'eleve' ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' : e.residuRisque === 'moyen' ? 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' : 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]'}`}>
                      {e.residuRisque === 'eleve' ? 'Élevé' : e.residuRisque === 'moyen' ? 'Moyen' : 'Faible'}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] ${e.approbationPRP ? 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]' : 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]'}`}>
                      {e.approbationPRP ? 'Approuvé' : 'En attente'}
                    </span>
                  </td>
                  <td className="py-2 px-3">{e.statut}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[11px] text-[#B91C1C]">
        <strong>Art. 63.1 Loi 25</strong> — Une EFVP doit être réalisée avant toute mise en service d&apos;un système impliquant des renseignements personnels à risque élevé.
      </div>
    </div>
  )
}

export default function PreuvesPage() {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Preuves & Registre</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">
          Suivi des 35 obligations · Registre des incidents · Registre des EFVP
        </p>
      </div>

      <Tabs defaultValue="suivi">
        <TabsList className="mb-4 bg-[#F4F5F7] border border-[#E4E8EF]">
          <TabsTrigger value="suivi" className="text-[12px]">Suivi des obligations</TabsTrigger>
          <TabsTrigger value="incidents" className="text-[12px]">Registre des incidents</TabsTrigger>
          <TabsTrigger value="efvp" className="text-[12px]">Registre des EFVP</TabsTrigger>
        </TabsList>
        <TabsContent value="suivi">
          <TrackerTab />
        </TabsContent>
        <TabsContent value="incidents">
          <IncidentsTab />
        </TabsContent>
        <TabsContent value="efvp">
          <EFVPTab />
        </TabsContent>
      </Tabs>

      <div className="mt-6 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4 leading-relaxed">
        ℹ Registres à titre de suivi interne — non un avis juridique · Sources au 1er avril 2026
      </div>
    </div>
  )
}
