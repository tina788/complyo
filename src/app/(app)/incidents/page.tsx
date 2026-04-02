'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'

type Incident = {
  id: string
  dateDecouverte: string
  nature: string[]
  description: string
  niveauRisque: string
  caiNotifiee: boolean
  personnesAvisees: boolean
  statut: string
}

const NATURES = [
  'Accès non autorisé', 'Divulgation non autorisée', 'Perte de données',
  'Vol', 'Destruction accidentelle', 'Modification non autorisée',
]

const CATEGORIES = [
  'Nom / prénom', 'Adresse', 'Courriel', 'Téléphone',
  'NAS / NIA', 'Données financières', 'Données de santé',
  'Données biométriques', 'Données sensibles',
]

const NIVEAUX = [
  { value: 'faible', label: 'Faible', cls: 'bg-[#F0FDF4] text-[#1A7F5A] border-[#BBF7D0]' },
  { value: 'modere', label: 'Modéré', cls: 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' },
  { value: 'eleve', label: 'Élevé', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
]

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveOk, setSaveOk] = useState(false)

  const [form, setForm] = useState({
    dateDecouverte: new Date().toISOString().split('T')[0],
    dateIncident: '',
    nature: [] as string[],
    description: '',
    systemes: '',
    categoriesDonnees: [] as string[],
    nbPersonnes: '',
    profilPersonnes: '',
    niveauRisque: 'faible',
    prejudiceAprehende: '',
    mesuresImm: '',
    mesuresPrev: '',
    personnesAvisees: false,
    dateAvisPersonnes: '',
    caiNotifiee: false,
    dateCaiNotif: '',
    statut: 'ouvert',
  })

  const setF = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  const toggleArr = (k: 'nature' | 'categoriesDonnees', val: string) => {
    setForm(f => {
      const arr = f[k]
      return { ...f, [k]: arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val] }
    })
  }

  useEffect(() => {
    fetch('/api/incidents')
      .then(r => r.json())
      .then(({ incidents }) => setIncidents(incidents || []))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const body = { ...form, nbPersonnes: form.nbPersonnes ? Number(form.nbPersonnes) : null }
      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const { incident } = await res.json()
        setIncidents(prev => [incident, ...prev])
        setSaveOk(true)
        setShowForm(false)
        setTimeout(() => setSaveOk(false), 3000)
      }
    } finally {
      setSaving(false)
    }
  }

  const riskCls = (r: string) => NIVEAUX.find(n => n.value === r)?.cls || ''

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-light text-[#0F1728]">Notification d&apos;incident</h1>
          <p className="text-[12px] text-[#6B7A99] mt-1">
            Art. 3.5 Loi 25 — Registre des incidents de confidentialité
          </p>
        </div>
        <Button
          onClick={() => setShowForm(v => !v)}
          className="bg-[#0057D9] hover:bg-[#0046B5] text-white text-[12px] h-9"
        >
          {showForm ? '✕ Annuler' : '+ Nouveau incident'}
        </Button>
      </div>

      {saveOk && (
        <div className="mb-4 text-[12px] text-[#1A7F5A] bg-[#F0FDF4] border border-[#BBF7D0] rounded px-4 py-2">
          ✓ Incident enregistré dans le registre.
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E4E8EF] rounded-lg p-6 mb-6 space-y-5">
          <h2 className="text-[13px] font-semibold text-[#0F1728]">Déclaration d&apos;incident — Art. 3.5</h2>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">
                Date de découverte <span className="text-[#B91C1C]">*</span>
              </label>
              <input type="date" required value={form.dateDecouverte}
                onChange={e => setF('dateDecouverte', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Date de l&apos;incident (si connue)</label>
              <input type="date" value={form.dateIncident}
                onChange={e => setF('dateIncident', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
            </div>
          </div>

          {/* Nature */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-2">Nature de l&apos;incident</label>
            <div className="flex flex-wrap gap-2">
              {NATURES.map(n => (
                <button type="button" key={n}
                  onClick={() => toggleArr('nature', n)}
                  className={`px-2.5 py-1 text-[10px] border rounded transition-all ${
                    form.nature.includes(n) ? 'bg-[#0057D9] border-[#0057D9] text-white' : 'border-[#E4E8EF] text-[#6B7A99] hover:bg-[#F4F5F7]'
                  }`}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">
              Description <span className="text-[#B91C1C]">*</span>
            </label>
            <textarea required rows={3} value={form.description}
              onChange={e => setF('description', e.target.value)}
              placeholder="Décrire les circonstances de l'incident..."
              className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9] resize-y" />
          </div>

          {/* Systèmes */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Systèmes impliqués</label>
            <input type="text" value={form.systemes}
              onChange={e => setF('systemes', e.target.value)}
              placeholder="Ex. : CRM, serveur de fichiers, courriel..."
              className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
          </div>

          {/* Catégories données */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-2">Catégories de renseignements personnels</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(c => (
                <button type="button" key={c}
                  onClick={() => toggleArr('categoriesDonnees', c)}
                  className={`px-2.5 py-1 text-[10px] border rounded transition-all ${
                    form.categoriesDonnees.includes(c) ? 'bg-[#0057D9] border-[#0057D9] text-white' : 'border-[#E4E8EF] text-[#6B7A99] hover:bg-[#F4F5F7]'
                  }`}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Nb personnes + profil */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Nombre de personnes touchées</label>
              <input type="number" min={0} value={form.nbPersonnes}
                onChange={e => setF('nbPersonnes', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Profil des personnes</label>
              <input type="text" value={form.profilPersonnes}
                onChange={e => setF('profilPersonnes', e.target.value)}
                placeholder="Ex. : clients, employés..."
                className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
            </div>
          </div>

          {/* Niveau risque */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-2">Niveau de risque de préjudice</label>
            <div className="flex gap-2">
              {NIVEAUX.map(n => (
                <button type="button" key={n.value}
                  onClick={() => setF('niveauRisque', n.value)}
                  className={`flex-1 py-1.5 text-[11px] border rounded transition-all ${
                    form.niveauRisque === n.value ? n.cls + ' font-semibold' : 'border-[#E4E8EF] text-[#6B7A99] hover:bg-[#F4F5F7]'
                  }`}>
                  {n.label}
                </button>
              ))}
            </div>
          </div>

          {/* Préjudice */}
          <div>
            <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Préjudice appréhendé</label>
            <input type="text" value={form.prejudiceAprehende}
              onChange={e => setF('prejudiceAprehende', e.target.value)}
              placeholder="Ex. : vol d'identité, harcèlement..."
              className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
          </div>

          {/* Mesures */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Mesures immédiates prises</label>
              <textarea rows={2} value={form.mesuresImm}
                onChange={e => setF('mesuresImm', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9] resize-y" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Mesures préventives prévues</label>
              <textarea rows={2} value={form.mesuresPrev}
                onChange={e => setF('mesuresPrev', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9] resize-y" />
            </div>
          </div>

          {/* Notifications */}
          <div className="bg-[#F8F9FC] border border-[#E4E8EF] rounded p-4 space-y-3">
            <h3 className="text-[11px] font-semibold text-[#3D4F6B]">Obligations de notification — Art. 3.5</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-2 text-[11px] text-[#3D4F6B] mb-1 cursor-pointer">
                  <input type="checkbox" checked={form.personnesAvisees}
                    onChange={e => setF('personnesAvisees', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#0057D9]" />
                  Personnes concernées avisées
                </label>
                {form.personnesAvisees && (
                  <input type="date" value={form.dateAvisPersonnes}
                    onChange={e => setF('dateAvisPersonnes', e.target.value)}
                    className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
                )}
              </div>
              <div>
                <label className="flex items-center gap-2 text-[11px] text-[#3D4F6B] mb-1 cursor-pointer">
                  <input type="checkbox" checked={form.caiNotifiee}
                    onChange={e => setF('caiNotifiee', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#0057D9]" />
                  CAI notifiée (risque sérieux)
                </label>
                {form.caiNotifiee && (
                  <input type="date" value={form.dateCaiNotif}
                    onChange={e => setF('dateCaiNotif', e.target.value)}
                    className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]" />
                )}
              </div>
            </div>
          </div>

          <Button type="submit" disabled={saving}
            className="bg-[#0057D9] hover:bg-[#0046B5] text-white text-[12px] h-9 w-full">
            {saving ? 'Enregistrement...' : 'Enregistrer dans le registre'}
          </Button>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="text-[12px] text-[#6B7A99] animate-pulse">Chargement...</div>
      ) : incidents.length === 0 ? (
        <div className="bg-white border border-[#E4E8EF] rounded-lg p-8 text-center">
          <p className="text-[13px] text-[#6B7A99]">Aucun incident enregistré.</p>
          <p className="text-[11px] text-[#6B7A99] mt-1">
            Un registre vide indique soit l&apos;absence d&apos;incidents, soit un registre non tenu.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[#3D4F6B] mb-3">{incidents.length} incident(s) enregistré(s)</div>
          {incidents.map(inc => (
            <div key={inc.id} className="bg-white border border-[#E4E8EF] rounded-lg p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[12px] font-medium text-[#0F1728]">
                      {new Date(inc.dateDecouverte).toLocaleDateString('fr-CA')}
                    </span>
                    {inc.nature.slice(0, 2).map(n => (
                      <span key={n} className="text-[9px] bg-[#F4F5F7] text-[#6B7A99] px-1.5 py-0.5 rounded">{n}</span>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#3D4F6B] line-clamp-2">{inc.description}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className={`text-[9px] border rounded px-1.5 py-0.5 ${riskCls(inc.niveauRisque)}`}>
                      {NIVEAUX.find(n => n.value === inc.niveauRisque)?.label || inc.niveauRisque}
                    </span>
                    {inc.caiNotifiee && <span className="text-[9px] text-[#1A7F5A]">✓ CAI notifiée</span>}
                    {inc.personnesAvisees && <span className="text-[9px] text-[#1A7F5A]">✓ Personnes avisées</span>}
                    <span className={`text-[9px] font-medium ${inc.statut === 'ferme' ? 'text-[#6B7A99]' : 'text-[#B45309]'}`}>
                      {inc.statut === 'ferme' ? 'Fermé' : 'Ouvert'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4 leading-relaxed">
        Art. 3.5 — L&apos;entreprise doit aviser la CAI avec diligence pour tout incident présentant un risque sérieux de préjudice.
        Un registre doit être tenu. · Sources au 1er avril 2026 · Non un avis juridique.
      </div>
    </div>
  )
}
