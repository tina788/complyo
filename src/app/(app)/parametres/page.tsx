'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface OrgProfile {
  nom?: string
  secteur?: string
  employes?: string
  itComplexite?: string
  transferts?: string
  caAnnuel?: number
  budget?: number
  delaiMois?: number
  employesDispos?: number
  hasJuriste?: boolean
  hasTI?: boolean
  hasRH?: boolean
  hasCompliance?: boolean
  hasDirection?: boolean
}

const SECTEURS = [
  { value: 'sante', label: 'Santé' },
  { value: 'finance', label: 'Services financiers' },
  { value: 'education', label: 'Éducation' },
  { value: 'commerce', label: 'Commerce' },
  { value: 'tech', label: 'Technologies / SaaS' },
  { value: 'rh', label: 'Services RH' },
  { value: 'juridique', label: 'Juridique' },
  { value: 'gouvernement', label: 'Organisation publique' },
  { value: 'industrie', label: 'Industrie / Manufacture' },
  { value: 'autre', label: 'Autre' },
]

const EMPLOYES_OPTIONS = ['1-10', '11-50', '51-250', '251-1000', '1001-5000', '5000+']
const IT_OPTIONS = [
  { value: 'simple', label: 'Simple — 1–3 systèmes' },
  { value: 'modere', label: 'Modéré — quelques systèmes cloud' },
  { value: 'complexe', label: 'Complexe — multi-systèmes intégrés' },
  { value: 'critique', label: 'Critique — infrastructure grande échelle' },
]
const TRANSFERTS_OPTIONS = [
  { value: 'non', label: 'Non — données au Québec uniquement' },
  { value: 'canada', label: 'Canada — autres provinces' },
  { value: 'usa', label: 'USA / services cloud américains' },
  { value: 'international', label: 'International — hors Canada' },
]

function OrgTab() {
  const router = useRouter()
  const [profile, setProfile] = useState<OrgProfile>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [redirecting, setRedirecting] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/organisation')
      if (res.ok) {
        const { org } = await res.json()
        if (org) setProfile(org)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const set = (k: keyof OrgProfile, v: unknown) => {
    setProfile(prev => ({ ...prev, [k]: v }))
    setSaved(false)
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/organisation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      })
      if (res.ok) {
        setSaved(true)
        setRedirecting(true)
        setTimeout(() => router.push('/ecarts'), 2000)
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="text-[12px] text-[#6B7A99] animate-pulse py-4">Chargement...</div>

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Nom de l&apos;organisation</label>
          <input
            type="text"
            value={profile.nom ?? ''}
            onChange={e => set('nom', e.target.value)}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] outline-none focus:border-[#0057D9]"
            placeholder="Mon Organisation inc."
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Secteur d&apos;activité</label>
          <select
            value={profile.secteur ?? ''}
            onChange={e => set('secteur', e.target.value)}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] bg-white outline-none focus:border-[#0057D9]"
          >
            <option value="">— Sélectionner —</option>
            {SECTEURS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Nombre d&apos;employés</label>
          <select
            value={profile.employes ?? ''}
            onChange={e => set('employes', e.target.value)}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] bg-white outline-none focus:border-[#0057D9]"
          >
            <option value="">— Sélectionner —</option>
            {EMPLOYES_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Complexité des systèmes IT</label>
          <select
            value={profile.itComplexite ?? 'modere'}
            onChange={e => set('itComplexite', e.target.value)}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] bg-white outline-none focus:border-[#0057D9]"
          >
            {IT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Transferts hors Québec</label>
          <select
            value={profile.transferts ?? 'non'}
            onChange={e => set('transferts', e.target.value)}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] bg-white outline-none focus:border-[#0057D9]"
          >
            {TRANSFERTS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">
            Budget conformité ($)
            <span className="ml-2 font-normal normal-case text-[#0057D9]">
              {profile.employes === '1-10' || profile.employes === '11-50' ? '— recommandé : 10 000 $ – 30 000 $'
               : profile.employes === '51-250' ? '— recommandé : 30 000 $ – 100 000 $'
               : profile.employes ? '— recommandé : 100 000 $ – 300 000 $'
               : ''}
            </span>
          </label>
          <div className="flex gap-2 items-center">
            <input
              type="range"
              min={0}
              max={profile.employes === '51-250' ? 150000 : profile.employes && !['1-10','11-50'].includes(profile.employes) ? 500000 : 50000}
              step={profile.employes === '51-250' ? 5000 : profile.employes && !['1-10','11-50'].includes(profile.employes) ? 10000 : 1000}
              value={Math.min(profile.budget ?? 100000, profile.employes === '51-250' ? 150000 : profile.employes && !['1-10','11-50'].includes(profile.employes) ? 500000 : 50000)}
              onChange={e => set('budget', parseInt(e.target.value))}
              className="flex-1 accent-[#0057D9]"
            />
            <input
              type="number"
              value={profile.budget ?? 100000}
              onChange={e => set('budget', parseInt(e.target.value) || 0)}
              step={5000}
              className="w-28 border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] outline-none focus:border-[#0057D9] text-right font-mono"
            />
          </div>
          <p className="text-[10px] text-[#6B7A99] mt-1">Budget alloué spécifiquement à la conformité Loi 25 cette année — hors salaires habituels.</p>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">Délai maximum (mois)</label>
          <input
            type="number"
            value={profile.delaiMois ?? 12}
            onChange={e => set('delaiMois', parseInt(e.target.value))}
            min={3} max={36}
            className="w-full border border-[#E4E8EF] rounded-md px-3 py-2 text-[12px] text-[#0F1728] outline-none focus:border-[#0057D9]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-1.5">
            Employés internes disponibles : <span className="text-[#0057D9]">{profile.employesDispos ?? 3}</span>
          </label>
          <input
            type="range"
            min={1} max={20}
            value={profile.employesDispos ?? 3}
            onChange={e => set('employesDispos', parseInt(e.target.value))}
            className="w-full"
          />
        </div>
      </div>

      {/* Mode utilisation */}
      <div>
        <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-2">Mode d&apos;utilisation</label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: 'solo', label: 'Usage personnel', desc: 'Une organisation · Mon programme de conformité' },
            { value: 'cabinet', label: 'Mode cabinet', desc: 'Plusieurs clients · Vue multi-organisations', badge: 'Pro' },
          ].map(m => (
            <label
              key={m.value}
              className="flex items-start gap-3 p-3 rounded-md border border-[#E4E8EF] cursor-pointer hover:border-[#0057D9] transition-colors"
            >
              <input
                type="radio"
                name="mode"
                value={m.value}
                className="mt-0.5 accent-[#0057D9]"
                defaultChecked={m.value === 'solo'}
              />
              <div>
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#0F1728]">
                  {m.label}
                  {m.badge && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-[#7C3AED]/10 text-[#7C3AED] border border-[#DDD6FE]">
                      {m.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-[#6B7A99]">{m.desc}</span>
              </div>
            </label>
          ))}
        </div>
        <p className="text-[10px] text-[#6B7A99] mt-2">Le mode cabinet permet de gérer plusieurs dossiers clients depuis un tableau de bord unifié.</p>
      </div>

      {/* Compétences internes */}
      <div>
        <label className="block text-[10px] font-semibold text-[#6B7A99] uppercase tracking-wide mb-2">Compétences internes disponibles</label>
        <div className="space-y-2">
          {[
            { key: 'hasJuriste', label: 'Juriste / conseiller juridique' },
            { key: 'hasTI', label: 'Équipe TI interne' },
            { key: 'hasRH', label: 'Responsable RH interne' },
            { key: 'hasCompliance', label: 'Responsable conformité' },
            { key: 'hasDirection', label: 'Direction générale disponible' },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2.5 text-[12px] text-[#3D4F6B] cursor-pointer">
              <input
                type="checkbox"
                checked={!!(profile[key as keyof OrgProfile])}
                onChange={e => set(key as keyof OrgProfile, e.target.checked)}
                className="accent-[#0057D9] w-3.5 h-3.5"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Button
          onClick={save}
          disabled={saving || redirecting}
          className="bg-[#0057D9] hover:bg-[#0046B5] text-white text-[12px] h-9"
        >
          {saving ? 'Enregistrement...' : redirecting ? 'Analyse en cours...' : saved ? '✓ Enregistré' : 'Sauvegarder'}
        </Button>
        {redirecting && (
          <span className="text-[11px] text-[#1E3A5F] animate-pulse">
            Génération de votre analyse Loi 25 → redirection vers l&apos;étape 2...
          </span>
        )}
        {saved && !redirecting && (
          <span className="text-[11px] text-[#1A7F5A]">
            Profil mis à jour — les calculs du plan reflètent ces paramètres.
          </span>
        )}
      </div>
    </div>
  )
}

export default function ParametresPage() {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Paramètres</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">Profil organisation · Membres · Calculs personnalisés</p>
      </div>

      <Tabs defaultValue="organisation">
        <TabsList className="mb-4 bg-[#F4F5F7] border border-[#E4E8EF]">
          <TabsTrigger value="organisation" className="text-[12px]">Organisation</TabsTrigger>
          <TabsTrigger value="membres" className="text-[12px]">Membres</TabsTrigger>
        </TabsList>
        <TabsContent value="organisation">
          <Card className="border-[#E4E8EF]">
            <CardHeader className="pb-3">
              <CardTitle className="text-[11px] font-semibold text-[#6B7A99] uppercase tracking-wide">
                Profil de l&apos;organisation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrgTab />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="membres">
          <Card className="border-[#E4E8EF]">
            <CardHeader className="pb-3">
              <CardTitle className="text-[11px] font-semibold text-[#6B7A99] uppercase tracking-wide">
                Membres &amp; Rôles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[12px] text-[#6B7A99] mb-4">
                La gestion des membres est effectuée via Clerk Organizations.
                Les membres invités par votre organisation ont automatiquement accès à la plateforme.
              </p>
              <Link href="/parametres/membres">
                <button className="text-[12px] text-[#0057D9] hover:underline">
                  Gérer les membres dans Clerk →
                </button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="mt-6 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4">
        Les paramètres du profil alimentent directement le calcul du plan d&apos;action et les estimations de coût.
      </div>
    </div>
  )
}
