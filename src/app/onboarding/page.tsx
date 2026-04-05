'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useOrganization, useOrganizationList } from '@clerk/nextjs'

const SECTEURS = [
  'Santé', 'Éducation', 'Services financiers / Assurances',
  'Commerce de détail', 'Services professionnels', 'Technologies / SaaS',
  'Gouvernement / Municipal', 'Organisme sans but lucratif', 'Autre',
]
const TAILLES = [
  { value: '1-10', label: '1–10 employés' },
  { value: '11-50', label: '11–50 employés' },
  { value: '51-250', label: '51–250 employés' },
  { value: '251-1000', label: '251–1 000 employés' },
  { value: '1001+', label: '1 001+ employés' },
]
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

export default function OnboardingPage() {
  const router = useRouter()
  const { organization } = useOrganization()
  const { createOrganization, setActive } = useOrganizationList()
  // If already in a Clerk org, skip step 1
  const [step, setStep] = useState<1 | 2>(organization ? 2 : 1)
  const [orgName, setOrgName] = useState(organization?.name ?? '')
  const [creatingOrg, setCreatingOrg] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Sync once Clerk resolves the active org
  useEffect(() => {
    if (organization) {
      setStep(2)
      setOrgName(prev => prev || organization.name)
    }
  }, [organization])

  const [profile, setProfile] = useState({
    secteur: '',
    employes: '',
    itComplexite: 'modere',
    transferts: 'non',
    caAnnuel: 2000000,
    budget: 100000,
    delaiMois: 12,
    employesDispos: 3,
    hasJuriste: false,
    hasTI: false,
    hasRH: false,
    hasCompliance: false,
    hasDirection: false,
  })

  const setP = (k: string, v: unknown) => setProfile(f => ({ ...f, [k]: v }))

  // Step 1 — create Clerk org
  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!orgName.trim()) return
    setCreatingOrg(true)
    setError(null)
    try {
      if (!createOrganization) {
        setError('Organisations non activées dans Clerk — contactez l\'administrateur.')
        return
      }
      const org = await createOrganization({ name: orgName.trim() })
      await setActive!({ organization: org.id })
      setStep(2)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    } finally {
      setCreatingOrg(false)
    }
  }

  // Step 2 — save profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/organisation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom: orgName || undefined, ...profile }),
      })
      if (!res.ok) {
        const { error } = await res.json()
        setError(error || 'Erreur serveur')
        return
      }
      router.push('/dashboard')
    } catch {
      setError('Erreur réseau')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFBFC] flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="mb-8">
          <div className="text-[11px] font-semibold text-[#0057D9] uppercase tracking-widest mb-1">
            Étape {step} / 2
          </div>
          <h1 className="text-2xl font-light text-[#0F1728]">
            {step === 1 ? 'Créer votre organisation' : 'Profil organisationnel'}
          </h1>
          <p className="text-[13px] text-[#6B7A99] mt-1">
            {step === 1
              ? 'Nommez votre organisation pour accéder à la plateforme de conformité Loi 25.'
              : 'Ces informations alimentent les calculs de coûts, délais et plan optimisé.'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex gap-2 mb-6">
          {([1, 2] as const).map(s => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? 'bg-[#0057D9]' : 'bg-[#E4E8EF]'}`} />
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <form onSubmit={handleCreateOrg} className="bg-white border border-[#E4E8EF] rounded-lg p-6 space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">
                Nom de l&apos;organisation <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                required
                autoFocus
                type="text"
                value={orgName}
                onChange={e => setOrgName(e.target.value)}
                placeholder="Ex. : Distributions Beaumont inc."
                className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9]"
              />
            </div>

            {error && (
              <div className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingOrg || !orgName.trim()}
              className="w-full bg-[#0057D9] hover:bg-[#0046B5] disabled:opacity-50 text-white text-[12px] font-medium py-2.5 rounded transition-colors"
            >
              {creatingOrg ? 'Création en cours...' : 'Créer l\'organisation →'}
            </button>

            <p className="text-[10px] text-[#6B7A99] text-center">
              Vous pourrez inviter des membres depuis Paramètres &gt; Membres après la configuration.
            </p>
          </form>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <form onSubmit={handleSaveProfile} className="bg-white border border-[#E4E8EF] rounded-lg p-6 space-y-4">
            {/* Secteur */}
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Secteur d&apos;activité</label>
              <select
                value={profile.secteur}
                onChange={e => setP('secteur', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9] bg-white"
              >
                <option value="">Sélectionner...</option>
                {SECTEURS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* Taille */}
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Taille de l&apos;organisation</label>
              <select
                value={profile.employes}
                onChange={e => setP('employes', e.target.value)}
                className="w-full border border-[#E4E8EF] rounded px-3 py-2 text-[12px] focus:outline-none focus:border-[#0057D9] bg-white"
              >
                <option value="">Sélectionner...</option>
                {TAILLES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>

            {/* IT + Transferts */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Complexité IT</label>
                <select
                  value={profile.itComplexite}
                  onChange={e => setP('itComplexite', e.target.value)}
                  className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9] bg-white"
                >
                  {IT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Transferts hors QC</label>
                <select
                  value={profile.transferts}
                  onChange={e => setP('transferts', e.target.value)}
                  className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9] bg-white"
                >
                  {TRANSFERTS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            {/* Budget + Délai */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Budget conformité ($)</label>
                <input
                  type="number" min={0} step={5000}
                  value={profile.budget}
                  onChange={e => setP('budget', Number(e.target.value))}
                  className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">Délai cible (mois)</label>
                <input
                  type="number" min={1} max={36}
                  value={profile.delaiMois}
                  onChange={e => setP('delaiMois', Number(e.target.value))}
                  className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]"
                />
              </div>
            </div>

            {/* Employés dispos */}
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-1">
                Employés disponibles pour la conformité
              </label>
              <input
                type="number" min={0} max={50}
                value={profile.employesDispos}
                onChange={e => setP('employesDispos', Number(e.target.value))}
                className="w-full border border-[#E4E8EF] rounded px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#0057D9]"
              />
            </div>

            {/* Ressources internes */}
            <div>
              <label className="block text-[11px] font-semibold text-[#3D4F6B] mb-2">Ressources internes disponibles</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'hasJuriste', label: 'Conseiller juridique' },
                  { key: 'hasTI', label: 'Équipe TI / IT' },
                  { key: 'hasRH', label: 'Ressources humaines' },
                  { key: 'hasCompliance', label: 'Agent de conformité' },
                  { key: 'hasDirection', label: 'Direction impliquée' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 text-[11px] text-[#3D4F6B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profile[key as keyof typeof profile] as boolean}
                      onChange={e => setP(key, e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#0057D9]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <div className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 text-[12px] text-[#6B7A99] border border-[#E4E8EF] rounded hover:bg-[#F4F5F7] transition-colors"
              >
                ← Retour
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-[#0057D9] hover:bg-[#0046B5] disabled:opacity-50 text-white text-[12px] font-medium py-2.5 rounded transition-colors"
              >
                {saving ? 'Enregistrement...' : 'Démarrer la conformité →'}
              </button>
            </div>
          </form>
        )}

        <p className="text-[10px] text-[#6B7A99] text-center mt-4">
          Ces informations servent uniquement au calcul du plan de conformité Loi 25. Non un avis juridique.
        </p>
      </div>
    </div>
  )
}
