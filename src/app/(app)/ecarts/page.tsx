'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import MarkdownContent from '@/components/MarkdownContent'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { FlowGuidanceBanner, FlowNav } from '@/components/FlowGuide'

type Msg = { role: 'user' | 'assistant'; content: string }

const QUICK_PROMPTS = [
  'Quelles sont mes obligations prioritaires selon mon diagnostic ?',
  'Expliquer l\'Art. 3.5 — incidents de confidentialité',
  'Qu\'est-ce qu\'une EFVP et quand est-elle obligatoire ?',
  'Quels sont les risques d\'amende selon l\'Art. 93 ?',
  'Comment désigner le responsable PRP ?',
]

function ChatTab() {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)
  const [diag, setDiag] = useState<{ reponses: unknown[]; score: number } | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
      fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
    ]).then(([orgData, diagData]) => {
      if (orgData?.org) setProfile(orgData.org)
      if (diagData?.diagnostic) setDiag(diagData.diagnostic)
    })
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs])

  const send = async (text?: string) => {
    const content = text ?? input.trim()
    if (!content || loading) return
    setInput('')
    const newMsgs: Msg[] = [...msgs, { role: 'user', content }]
    setMsgs(newMsgs)
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMsgs.map(m => ({ role: m.role, content: m.content })),
          profile: profile ?? undefined,
          diagnosticAnswers: diag?.reponses ?? undefined,
          diagScore: diag?.score ?? 0,
        }),
      })
      const data = await res.json()
      if (data.text) {
        setMsgs(prev => [...prev, { role: 'assistant', content: data.text }])
      }
    } catch {
      setMsgs(prev => [...prev, { role: 'assistant', content: 'Erreur de connexion. Vérifiez votre clé API Anthropic.' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 220px)' }}>
      {/* Quick prompts */}
      {msgs.length === 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {QUICK_PROMPTS.map(p => (
            <button
              key={p}
              onClick={() => send(p)}
              className="text-[11px] px-3 py-1.5 border border-[#E4E8EF] rounded-md text-[#3D4F6B] hover:border-[#0057D9] hover:text-[#0057D9] transition-colors bg-white"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
        {msgs.length === 0 && (
          <div className="bg-white border border-[#E4E8EF] rounded-lg p-4 text-[12px] text-[#6B7A99] leading-relaxed">
            Base documentaire : Loi 25 (L.R.Q., c. P-39.1) · Directives CAI · ISO 27001:2022 · NIST CSF v2.0 ·
            Mise à jour au 1er avril 2026. Posez votre question ou sélectionnez un sujet ci-dessus.
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'gap-3'}`}>
            {m.role === 'assistant' && (
              <div className="w-7 h-7 rounded-md bg-[#0057D9] flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0 mt-0.5">
                L25
              </div>
            )}
            <div
              className={`max-w-[85%] px-4 py-3 rounded-xl ${
                m.role === 'user'
                  ? 'bg-[#F4F5F7] border border-[#E4E8EF] text-[12.5px] text-[#0F1728] leading-relaxed'
                  : 'bg-white border border-[#E4E8EF]'
              }`}
            >
              {m.role === 'user'
                ? m.content
                : <MarkdownContent>{m.content}</MarkdownContent>
              }
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-md bg-[#0057D9] flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
              L25
            </div>
            <div className="bg-white border border-[#E4E8EF] rounded-xl px-4 py-3 text-[12px] text-[#6B7A99]">
              Analyse en cours...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 items-end bg-white border border-[#E4E8EF] rounded-xl p-3">
        <textarea
          className="flex-1 text-[13px] resize-none outline-none text-[#0F1728] bg-transparent leading-relaxed"
          placeholder="Posez votre question sur la Loi 25..."
          rows={1}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          style={{ maxHeight: 120 }}
        />
        <Button
          onClick={() => send()}
          disabled={loading || !input.trim()}
          className="bg-[#0057D9] hover:bg-[#0046B5] text-white text-[11px] h-8 px-3 flex-shrink-0"
        >
          Envoyer
        </Button>
      </div>
      <div className="text-[10px] text-[#6B7A99] mt-1.5">
        ℹ Réponses à titre informatif — non un avis juridique
      </div>
    </div>
  )
}

function GapAnalysisTab() {
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [diag, setDiag] = useState<{ id: string; reponses: unknown[]; score: number } | null>(null)
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)
  const [loadingDiag, setLoadingDiag] = useState(true)
  const autoTriggered = useRef(false)

  const diagAnswered = diag ? (diag.reponses as unknown[]).filter(v => v !== null).length : 0
  const hasFullDiag = diagAnswered >= 5

  const generate = useCallback(async (diagOverride?: typeof diag, profileOverride?: typeof profile) => {
    const useDiag = diagOverride ?? diag
    const useProfile = profileOverride ?? profile
    const fullDiag = useDiag ? (useDiag.reponses as unknown[]).filter(v => v !== null).length >= 5 : false

    setGenerating(true)
    setError(null)
    try {
      const body = fullDiag
        ? { reponses: useDiag!.reponses, score: useDiag!.score, profile: useProfile ?? {}, diagnosticId: useDiag!.id, mode: 'post-diagnostic' }
        : { profile: useProfile ?? {}, mode: 'profil-only' }

      const res = await fetch('/api/gap-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.contenu) setResult(data.contenu)
      else setError(data.error ?? 'Erreur inconnue')
    } catch {
      setError('Erreur de connexion')
    } finally {
      setGenerating(false)
    }
  }, [diag, profile])

  const loadData = useCallback(async () => {
    try {
      const [orgRes, diagRes] = await Promise.all([
        fetch('/api/organisation').then(r => r.json()).catch(() => ({})),
        fetch('/api/diagnostic').then(r => r.json()).catch(() => ({})),
      ])
      const loadedProfile = orgRes?.org ?? null
      const loadedDiag    = diagRes?.diagnostic ?? null
      if (loadedProfile) setProfile(loadedProfile)
      if (loadedDiag)    setDiag(loadedDiag)
      return { loadedProfile, loadedDiag }
    } finally {
      setLoadingDiag(false)
    }
  }, [])

  useEffect(() => {
    loadData().then(({ loadedProfile, loadedDiag }) => {
      // Auto-trigger if profile exists and analysis has not been triggered yet
      if (!autoTriggered.current && (loadedProfile?.secteur || loadedProfile?.nom)) {
        autoTriggered.current = true
        generate(loadedDiag, loadedProfile)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loadingDiag) {
    return (
      <div className="py-12 text-center">
        <div className="text-[12px] text-[#6B7A99] animate-pulse mb-2">Chargement du profil...</div>
      </div>
    )
  }

  if (!profile?.nom && !profile?.secteur) {
    return (
      <div className="text-center py-12">
        <div className="text-[13px] text-[#3D4F6B] mb-3">Complétez d&apos;abord le profil de votre organisation pour générer l&apos;analyse.</div>
        <a href="/parametres" className="text-[12px] text-[#0057D9] hover:underline">
          → Étape 1 : Compléter le profil organisationnel
        </a>
      </div>
    )
  }

  return (
    <div>
      {/* Mode indicator */}
      {!hasFullDiag && !generating && (
        <div className="mb-4 bg-[#FFF7ED] border border-[#FED7AA] rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="text-[11px] text-[#B45309]">
            <span className="font-semibold">Analyse préliminaire basée sur votre profil</span>
            {' '}— Complétez le diagnostic pour une analyse précise avec score de conformité.
          </div>
          <a href="/diagnostic" className="text-[10px] text-[#0057D9] hover:underline whitespace-nowrap flex-shrink-0">
            Étape 3 : Diagnostic →
          </a>
        </div>
      )}

      {/* Generating spinner */}
      {generating && (
        <div className="mb-4 bg-[#EEF2F7] border border-[#C7D2E5] rounded-lg px-5 py-6 text-center">
          <div className="text-[13px] text-[#1E3A5F] font-medium mb-1 animate-pulse">
            Analyse des obligations Loi 25 en cours...
          </div>
          <div className="text-[11px] text-[#6B7A99]">
            {hasFullDiag
              ? 'Analyse personnalisée basée sur votre profil et vos réponses au diagnostic'
              : 'Obligations applicables à votre secteur · ' + String(profile.employes || '') + ' employés'}
          </div>
        </div>
      )}

      {!generating && (
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="text-[12px] text-[#6B7A99]">
            {hasFullDiag
              ? <>Score actuel : <span className="font-semibold text-[#0F1728]">{diag!.score}/100</span>{' · '}{diagAnswered}/10 critères évalués</>
              : <>Secteur : <span className="font-semibold text-[#0F1728]">{String(profile.secteur || '—')}</span>{' · '}{String(profile.employes || '—')} employés</>
            }
          </div>
          <Button
            onClick={() => generate()}
            disabled={generating}
            className="bg-[#0057D9] hover:bg-[#0046B5] text-white text-[12px] h-9"
          >
            {result
              ? hasFullDiag ? 'Régénérer l\'analyse' : 'Régénérer'
              : hasFullDiag ? 'Générer l\'analyse des écarts' : 'Générer l\'analyse préliminaire'
            }
          </Button>
        </div>
      )}

      {error && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-4 text-[12px] text-[#B91C1C] mb-4">
          Erreur : {error}. Vérifiez votre clé API Anthropic dans .env.local.
        </div>
      )}

      {result && !generating && (
        <>
          <div className="bg-white border border-[#E4E8EF] rounded-lg p-5">
            <MarkdownContent>{result}</MarkdownContent>
          </div>
          {/* Next step CTA */}
          {!hasFullDiag ? (
            <div className="mt-4 bg-[#EEF2F7] border border-[#C7D2E5] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-[12px] font-semibold text-[#1E3A5F] mb-0.5">Étape 3 — Mesurez votre conformité actuelle</div>
                <div className="text-[11px] text-[#3D4F6B]">Ces 10 questions (~5 min) permettent de calculer votre score précis sur chacune de ces obligations et de générer un plan d&apos;action chiffré.</div>
              </div>
              <a
                href="/diagnostic"
                className="flex-shrink-0 px-4 py-2 bg-[#0057D9] hover:bg-[#0046B5] text-white text-[11px] font-medium rounded-md transition-colors whitespace-nowrap"
              >
                Commencer le diagnostic →
              </a>
            </div>
          ) : (
            <div className="mt-4 bg-[#EEFAF4] border border-[#BBF7D0] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-[12px] font-semibold text-[#1A7F5A] mb-0.5">Diagnostic complété — Étape 4</div>
                <div className="text-[11px] text-[#3D4F6B]">Consultez vos résultats détaillés et générez votre plan d&apos;action chiffré.</div>
              </div>
              <a
                href="/resultats"
                className="flex-shrink-0 px-4 py-2 bg-[#1A7F5A] hover:bg-[#15694A] text-white text-[11px] font-medium rounded-md transition-colors whitespace-nowrap"
              >
                Voir les résultats →
              </a>
            </div>
          )}
        </>
      )}

      <div className="mt-4 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4 leading-relaxed">
        ℹ Analyse générée à titre informatif — non un avis juridique · Sources : Loi 25 (L.R.Q., c. P-39.1) · CAI Québec · ISO 27001:2022 · Données au 1er avril 2026
      </div>
    </div>
  )
}

export default function EcartsPage() {
  return (
    <div className="max-w-4xl mx-auto">
      <FlowGuidanceBanner
        step={3}
        titre="Analyse des écarts"
        sousTitre="Ce qui manque et les risques associés"
        temps="2 min de lecture"
        detail="Générée automatiquement depuis votre diagnostic. Sources légales incluses. Identifiez les écarts critiques et les actions prioritaires."
      />

      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Analyse des écarts</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">
          Analyse automatique basée sur votre profil et diagnostic
        </p>
      </div>

      <Tabs defaultValue="analyse">
        <TabsList className="mb-4 bg-[#F4F5F7] border border-[#E4E8EF]">
          <TabsTrigger value="questions" className="text-[12px]">Questions Loi 25</TabsTrigger>
          <TabsTrigger value="analyse" className="text-[12px]">Analyse des écarts</TabsTrigger>
        </TabsList>
        <TabsContent value="questions">
          <ChatTab />
        </TabsContent>
        <TabsContent value="analyse">
          <GapAnalysisTab />
        </TabsContent>
      </Tabs>

      <FlowNav
        prev={{ href: '/resultats', label: 'Score & Résultats' }}
        next={{ href: '/plan', label: "Plan d'action" }}
      />
    </div>
  )
}
