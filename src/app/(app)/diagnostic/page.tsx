'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { computeScore } from '@/lib/scores'
import { useDiag } from '@/contexts/DiagContext'
import type { DiagAnswers } from '@/lib/scores'
import MethodologieFooter from '@/components/MethodologieFooter'
import { FlowGuidanceBanner, FlowNav } from '@/components/FlowGuide'
import { AlertTriangle, Clock } from 'lucide-react'

const DQS_ISO = [
  'ISO 27001 A.5.2',
  'ISO 27001 A.5.1',
  'ISO 27001 A.5.9',
  'ISO 27001 A.5.30',
  'ISO 27001 A.6.3',
  'ISO 27001 A.5.24',
  'ISO 27001 A.5.19',
  'ISO 27001 A.5.27',
  'ISO 27001 A.8.1',
  'ISO 27001 A.9.2',
]

const DQS: { label: string; art: string; desc: string; domain: string }[] = [
  { label: 'Responsable PRP désigné et publié', art: 'Art. 3.1 — Obligation légale', desc: "Un responsable de la protection des renseignements personnels est nommé et son nom/courriel sont publiés sur le site web de l'organisation.", domain: 'Gouvernance' },
  { label: 'Politique de confidentialité documentée', art: 'Art. 13 — Obligation légale', desc: "Une politique de confidentialité conforme est rédigée, approuvée par la direction et accessible aux employés et aux clients.", domain: 'Gouvernance' },
  { label: 'Inventaire des renseignements personnels', art: 'Art. 73.1 — Obligation légale', desc: "Un inventaire à jour des renseignements personnels collectés, de leur finalité, localisation, durée de conservation et des tiers qui y accèdent.", domain: 'Données' },
  { label: 'Processus de consentement conforme', art: 'Art. 8 — Obligation légale', desc: "Les formulaires de collecte informent la personne concernée de la finalité, l'utilisation prévue et les catégories de personnes ayant accès. Le consentement est manifeste, libre et éclairé.", domain: 'Données' },
  { label: 'Formation des employés sur la Loi 25', art: 'Art. 4 — Bonne pratique CAI', desc: "Les employés qui traitent des renseignements personnels ont reçu une formation sur leurs obligations et les pratiques de protection.", domain: 'Données' },
  { label: 'Registre des incidents de confidentialité', art: 'Art. 3.5 — Obligation légale', desc: "Un registre des incidents est tenu à jour. Les incidents à risque sérieux de préjudice sont signalés à la CAI avec diligence et aux personnes concernées.", domain: 'Sécurité' },
  { label: 'Contrats avec fournisseurs (DPA)', art: 'Art. 18.3 — Obligation légale', desc: "Tous les contrats avec des tiers traitant des renseignements personnels incluent des clauses de protection adéquates (Data Processing Agreement).", domain: 'Gouvernance' },
  { label: 'EFVP réalisées pour les projets à risque', art: 'Art. 63.1 — Obligation légale', desc: "Une Évaluation des Facteurs relatifs à la Vie Privée est réalisée avant la mise en service de tout nouveau système impliquant des RP à risque élevé.", domain: 'Données' },
  { label: 'Mesures de sécurité techniques documentées', art: 'Art. 4 — Obligation légale', desc: "Les mesures de sécurité (chiffrement, contrôle d'accès, journalisation, sauvegarde) sont documentées et proportionnelles à la sensibilité des données.", domain: 'Sécurité' },
  { label: 'Audits internes annuels', art: 'ISO 27001 Clause 9 — Cadre ISO', desc: "Des audits internes ou externes sont réalisés annuellement pour évaluer la conformité et l'efficacité des mesures de protection.", domain: 'Gouvernance' },
]

const DOMAIN_BADGE: Record<string, string> = {
  Gouvernance: 'bg-[#EFF6FF] text-[#0057D9] border border-[#BFDBFE]',
  Données:     'bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE]',
  Sécurité:    'bg-[#FFF7ED] text-[#B45309] border border-[#FED7AA]',
}

type AnswerVal = 0 | 5 | 10 | null

const NIVEAU_STYLE = {
  FAIBLE:  { bg: 'bg-[#FEF2F2]', text: 'text-[#B91C1C]', border: 'border-[#FECACA]', bar: '#B91C1C', badge: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]' },
  PARTIEL: { bg: 'bg-[#FFF7ED]', text: 'text-[#B45309]', border: 'border-[#FED7AA]', bar: '#B45309', badge: 'bg-[#FFF7ED] text-[#B45309] border border-[#FED7AA]' },
  AVANCÉ:  { bg: 'bg-[#F0FDF4]', text: 'text-[#1A7F5A]', border: 'border-[#BBF7D0]', bar: '#1A7F5A', badge: 'bg-[#F0FDF4] text-[#1A7F5A] border border-[#BBF7D0]' },
}

const DOMAIN_COLOR = (s: number) =>
  s >= 70 ? { bar: '#1A7F5A', text: 'text-[#1A7F5A]', label: 'Bien' }
  : s >= 40 ? { bar: '#B45309', text: 'text-[#B45309]', label: 'À améliorer' }
  : { bar: '#B91C1C', text: 'text-[#B91C1C]', label: 'Critique' }

export default function DiagnosticPage() {
  const router = useRouter()
  const [answers, setAnswers] = useState<AnswerVal[]>(Array(10).fill(null))
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [diagId, setDiagId] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)

  // Use a ref to call syncAnswers without making it a hook dependency
  const { syncAnswers } = useDiag()
  const syncRef = useRef(syncAnswers)
  syncRef.current = syncAnswers

  const sr = computeScore(answers as DiagAnswers)
  const style = NIVEAU_STYLE[sr.niveau]

  // loadDiagnostic has empty deps to prevent re-renders from triggering re-fetch
  const loadDiagnostic = useCallback(async () => {
    try {
      const res = await fetch('/api/diagnostic')
      if (res.ok) {
        const { diagnostic } = await res.json()
        if (diagnostic?.reponses && Array.isArray(diagnostic.reponses)) {
          setAnswers(diagnostic.reponses as AnswerVal[])
          syncRef.current(diagnostic.reponses as DiagAnswers)
          setDiagId(diagnostic.id)
          setLastSaved(new Date(diagnostic.createdAt).toLocaleString('fr-CA'))
        }
      } else {
        const data = await res.json().catch(() => ({}))
        setApiError(data.error || `Erreur ${res.status}`)
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Erreur réseau')
    } finally {
      setLoading(false)
    }
  }, []) // empty deps — stable, runs once on mount

  useEffect(() => { loadDiagnostic() }, [loadDiagnostic])

  const setAnswer = (i: number, v: AnswerVal) => {
    const next = [...answers] as AnswerVal[]
    next[i] = v
    setAnswers(next)
    syncRef.current(next as DiagAnswers)
    setSaved(false)
  }

  const saveDiagnostic = async () => {
    setSaving(true)
    setApiError(null)
    try {
      const { score, mfacteur } = computeScore(answers as DiagAnswers)
      const res = await fetch('/api/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reponses: answers, score, mfacteur }),
      })
      if (res.ok) {
        const { diagnostic } = await res.json()
        setDiagId(diagnostic.id)
        setLastSaved(new Date(diagnostic.createdAt).toLocaleString('fr-CA'))
        setSaved(true)
        setRedirecting(true)
        // Regenerate gap analysis with diagnostic answers, then redirect to /ecarts to show it
        setRedirecting(true)
        fetch('/api/gap-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reponses: answers,
            score,
            diagnosticId: diagnostic.id,
            mode: 'post-diagnostic',
          }),
        })
          .catch(() => null)
          .finally(() => router.push('/ecarts'))
      } else {
        const data = await res.json().catch(() => ({}))
        setApiError(data.error || `Erreur ${res.status}`)
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Erreur réseau')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto pt-8">
        <div className="text-[12px] text-[#6B7A99] animate-pulse">Chargement du diagnostic...</div>
      </div>
    )
  }

  const nbReponsees = answers.filter(a => a !== null).length

  return (
    <div className="max-w-3xl mx-auto">
      <FlowGuidanceBanner
        step={1}
        titre="Diagnostic"
        sousTitre="10 questions · 5 minutes"
        temps="5 min"
        detail="Répondez Oui / Partiel / Non selon votre situation réelle. Ces 10 critères mesurent votre niveau de maturité et alimentent toutes les analyses."
      />

      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-light text-[#0F1728]">Diagnostic de maturité</h1>
          <div className="flex items-center gap-2 text-[11px] text-[#6B7A99]">
            <Clock size={12} />
            Temps estimé : 5 min
          </div>
        </div>
        {lastSaved && (
          <p className="text-[10px] text-[#6B7A99] mt-0.5">Dernier enregistrement : {lastSaved}</p>
        )}
      </div>

      {/* Question progress bar */}
      <div className="mb-4 bg-white border border-[#E4E8EF] rounded-lg px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-[#0F1728]">{nbReponsees} / 10 questions répondues</span>
          <span className="text-[10px] text-[#6B7A99]">{Math.round((nbReponsees / 10) * 100)}% complété</span>
        </div>
        <div className="h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${(nbReponsees / 10) * 100}%`, background: nbReponsees === 10 ? '#1A7F5A' : '#0057D9' }}
          />
        </div>
        <div className="flex justify-between mt-1">
          {Array.from({ length: 10 }, (_, i) => (
            <div
              key={i}
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                answers[i] === 10 ? 'bg-[#1A7F5A]'
                : answers[i] === 5 ? 'bg-[#B45309]'
                : answers[i] === 0 ? 'bg-[#B91C1C]'
                : 'bg-[#E4E8EF]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Score block — always visible */}
      <div className={`mb-4 rounded-lg border p-5 ${style.bg} ${style.border}`}>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="text-[10px] font-semibold text-[#3D4F6B] uppercase tracking-wide mb-0.5">
              Score de maturité
            </div>
            <div className={`text-4xl font-mono font-semibold ${style.text}`}>
              {sr.answered > 0 ? sr.score : '—'}
              <span className="text-lg font-normal text-[#6B7A99]"> / 100</span>
            </div>
          </div>
          <div className="text-right">
            <div className={`px-3 py-1.5 rounded text-[11px] font-semibold ${style.badge}`}>
              {sr.answered > 0 ? `Niveau : ${sr.niveau}` : 'Non évalué'}
            </div>
            {sr.answered > 0 && (
              <div className="text-[10px] text-[#6B7A99] mt-1">
                Facteur PMI PMBOK : ×{sr.mfacteur}
              </div>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-2 bg-white/60 rounded-full overflow-hidden mb-2">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${sr.answered > 0 ? sr.score : 0}%`, background: style.bar }}
          />
        </div>

        {/* Counts */}
        {sr.answered > 0 && (
          <div className="flex items-center gap-4 text-[10px] text-[#6B7A99] mb-3">
            <span className="text-[#1A7F5A] font-medium">Conformes : {sr.conformes} / 10</span>
            <span className="text-[#B45309] font-medium">Partiels : {sr.partiels} / 10</span>
            <span className="text-[#B91C1C] font-medium">Non-conformes : {sr.nonConformes} / 10</span>
          </div>
        )}

        {/* Domain scores */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/40">
          {([
            { d: sr.domaines.gouvernance },
            { d: sr.domaines.donnees },
            { d: sr.domaines.securite },
          ]).map(({ d }) => {
            const dc = DOMAIN_COLOR(d.score)
            return (
              <div key={d.label} className="bg-white/50 rounded p-2">
                <div className="text-[9px] text-[#6B7A99] mb-0.5">{d.label}</div>
                <div className={`text-[13px] font-mono font-semibold ${dc.text}`}>
                  {d.answered > 0 ? `${d.score}%` : '—'}
                </div>
                <div className="h-1 bg-white/60 rounded-full overflow-hidden mt-1">
                  <div className="h-full rounded-full" style={{ width: `${d.score}%`, background: dc.bar }} />
                </div>
                <div className={`text-[8px] mt-0.5 ${dc.text}`}>{d.answered > 0 ? dc.label : 'Non évalué'}</div>
              </div>
            )
          })}
        </div>

        {sr.answered === 0 && (
          <div className="mt-3 text-[11px] text-[#6B7A99]">
            Répondez aux questions ci-dessous pour calculer votre score de maturité Loi 25.
          </div>
        )}
      </div>

      {/* API error */}
      {apiError && (
        <div className="mb-4 text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-4 py-2.5">
          Erreur : {apiError}
        </div>
      )}

      {/* Questions */}
      <div className="space-y-3 mb-6">
        {DQS.map((q, i) => {
          const v = answers[i]
          return (
            <div
              key={i}
              className={`bg-white border rounded-lg p-4 transition-colors ${
                v === 10 ? 'border-[#BBF7D0]' : v === 5 ? 'border-[#FED7AA]' : v === 0 ? 'border-[#FECACA]' : 'border-[#E4E8EF]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="text-[10px] font-mono text-[#6B7A99] mt-0.5 w-5 flex-shrink-0">{i + 1}</div>
                <div className="flex-1">
                  <div className="flex items-start gap-2 mb-1.5">
                    <div className="text-[12.5px] font-medium text-[#0F1728] flex-1">{q.label}</div>
                  </div>
                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 mb-2">
                    <a
                      href="https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:opacity-80 transition-opacity"
                    >
                      {q.art.split(' — ')[0]}
                    </a>
                    <a
                      href="https://www.iso.org/fr/standard/27001"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:opacity-80 transition-opacity"
                    >
                      {DQS_ISO[i]}
                    </a>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-medium ${DOMAIN_BADGE[q.domain] ?? ''}`}>
                      {q.domain}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#3D4F6B] leading-relaxed mb-3">{q.desc}</div>
                  <div className="flex gap-2 mb-2">
                    {([10, 5, 0] as const).map(val => {
                      const label = val === 10 ? '✓ Oui' : val === 5 ? '◑ Partiel' : '✗ Non'
                      const active = v === val
                      const cls = active
                        ? val === 10
                          ? 'bg-[#F0FDF4] border-[#1A7F5A] text-[#1A7F5A] font-semibold'
                          : val === 5
                          ? 'bg-[#FFF7ED] border-[#B45309] text-[#B45309] font-semibold'
                          : 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C] font-semibold'
                        : 'border-[#E4E8EF] text-[#6B7A99] hover:bg-[#F4F5F7]'
                      return (
                        <button
                          key={val}
                          onClick={() => setAnswer(i, active ? null : val)}
                          className={`flex-1 py-1.5 text-[11px] border rounded transition-all ${cls}`}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                  {/* Impact feedback */}
                  {v === 0 && (
                    <div className="flex items-center gap-1.5 text-[10px] text-[#B91C1C] bg-[#FEF2F2] rounded px-2 py-1">
                      <AlertTriangle size={10} className="flex-shrink-0" />
                      <span>Action requise — {q.art.split(' — ')[0]} · Risque d&apos;amende Art. 93 Loi 25</span>
                    </div>
                  )}
                  {v === 10 && (
                    <div className="flex items-center gap-1.5 text-[10px] text-[#1A7F5A] bg-[#F0FDF4] rounded px-2 py-1">
                      <span className="flex-shrink-0">✓</span>
                      <span>Documentez cette conformité pour votre registre CAI</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Save */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={saveDiagnostic}
          disabled={saving || sr.answered === 0 || redirecting}
          className="px-5 py-2 bg-[#0057D9] hover:bg-[#0046B5] disabled:opacity-40 text-white text-[12px] font-medium rounded transition-colors"
        >
          {saving ? 'Enregistrement...'
            : redirecting ? 'Mise à jour de l\'analyse...'
            : saved ? '✓ Enregistré'
            : 'Enregistrer le diagnostic'}
        </button>
        {redirecting && (
          <span className="text-[11px] text-[#1E3A5F] animate-pulse">
            Génération de l&apos;analyse des écarts · redirection vers l&apos;audit...
          </span>
        )}
      </div>

      <FlowNav
        next={{ href: '/resultats', label: 'Score & Résultats' }}
      />
      <MethodologieFooter />
    </div>
  )
}
