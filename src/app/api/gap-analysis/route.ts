import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
  if (!org) return NextResponse.json({ latest: null, hasAnalysis: false })

  const latest = await prisma.gapAnalyse.findFirst({
    where: { orgId: org.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, createdAt: true, scoreAuMoment: true, diagnosticId: true },
  })

  return NextResponse.json({ latest, hasAnalysis: !!latest })
}

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LOI25_KB = `
# LOI 25 QUÉBEC (L.R.Q., c. P-39.1) — OBLIGATIONS CLÉS

Art. 3.1 — Désigner responsable PRP, publier son nom et coordonnées.
Art. 3.5 — Registre des incidents, aviser CAI avec diligence, conserver 5 ans.
Art. 4 — Mesures de sécurité proportionnelles à la sensibilité des données.
Art. 8 — Consentement manifeste, libre, éclairé, pour des fins spécifiques.
Art. 13 — Politiques de gouvernance documentées.
Art. 17 — EFVP avant transfert hors Québec.
Art. 18.3 — Contrats avec tiers (DPA) obligatoires.
Art. 63.1 — EFVP avant tout nouveau système impliquant RP à risque élevé.
Art. 73.1 — Inventaire des renseignements personnels.
Art. 93 — Amendes : jusqu'à 25 M$ ou 4% du CA mondial.

Phases d'entrée en vigueur :
- Phase 1 (22 sept. 2022) : PRP, incidents, gouvernance
- Phase 2 (22 sept. 2023) : Droits, consentement, EFVP, transferts
- Phase 3 (22 sept. 2024) : Destruction, portabilité, profilage
`

const DQS = [
  { label: 'Responsable PRP désigné et publié', art: 'Art. 3.1' },
  { label: 'Politique de confidentialité documentée', art: 'Art. 13' },
  { label: 'Inventaire des renseignements personnels', art: 'Art. 73.1' },
  { label: 'Processus de consentement conforme', art: 'Art. 8' },
  { label: 'Formation des employés sur la Loi 25', art: 'Art. 4' },
  { label: 'Registre des incidents de confidentialité', art: 'Art. 3.5' },
  { label: 'Contrats avec fournisseurs (DPA)', art: 'Art. 18.3' },
  { label: 'EFVP réalisées pour les projets à risque', art: 'Art. 63.1' },
  { label: 'Mesures de sécurité techniques documentées', art: 'Art. 4' },
  { label: 'Audits internes annuels', art: 'ISO 27001 Clause 9' },
]

export async function POST(req: NextRequest) {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  const { reponses, score, profile, diagnosticId, mode = 'post-diagnostic' } = await req.json()

  if (mode !== 'profil-only' && !Array.isArray(reponses)) {
    return NextResponse.json({ error: 'reponses array requis' }, { status: 400 })
  }

  const profileCtx = profile ? `
Organisation : ${profile.nom || 'Non spécifié'}
Secteur : ${profile.secteur || 'Non spécifié'}
Effectif : ${profile.employes || 'Non spécifié'}
Systèmes IT : ${profile.itComplexite || 'Non spécifié'}
Transferts hors Québec : ${profile.transferts || 'Non spécifié'}
Budget conformité : ${profile.budget ? `${profile.budget.toLocaleString('fr-CA')} $` : 'Non spécifié'}` : ''

  let prompt: string

  if (mode === 'profil-only') {
    prompt = `${LOI25_KB}

PROFIL DE L'ORGANISATION :
${profileCtx}

Basé uniquement sur ce profil organisationnel (secteur, taille, ressources internes), liste les obligations Loi 25 qui s'appliquent à cette organisation. Ne pas évaluer la conformité actuelle car le diagnostic n'a pas encore été complété. Présenter comme une vue d'ensemble préparatoire, structurée en 3 sections :

## 1. Obligations certaines pour votre secteur
En tant qu'organisation de ce secteur, ces obligations s'appliquent avec certitude. Pour chaque obligation : article exact, description courte, niveau de priorité ([CRITIQUE] / [IMPORTANT] / [RECOMMANDE]).

## 2. Obligations prioritaires selon votre taille
Pour une organisation de ${profile?.employes ?? 'votre taille'} employés, les obligations suivantes sont particulièrement importantes. Inclure les seuils réglementaires applicables et tout risque spécifique lié à la taille.

## 3. Ce que le diagnostic va préciser
Expliquer comment les 10 questions du diagnostic vont mesurer le niveau de conformité actuel sur chacune de ces obligations, et permettre de générer un plan d'action chiffré personnalisé.

Ne pas inclure de section "plan d'action" — le but est uniquement de préparer l'organisation au diagnostic.

Termine par : "— Analyse préliminaire à titre informatif — non un avis juridique · Sources : Loi 25 (L.R.Q., c. P-39.1) · CAI Québec · ISO 27001:2022 · Données au 1er avril 2026"`
  } else {
    // Build diagnostic context
    const diagCtx = (reponses as (number | null)[]).map((v, i) => {
      const val = v === 10 ? 'OUI' : v === 5 ? 'PARTIEL' : v === 0 ? 'NON' : 'NON RÉPONDU'
      return `- ${DQS[i]?.label ?? `Q${i + 1}`} (${DQS[i]?.art ?? ''}): ${val}`
    }).join('\n')

    prompt = `${LOI25_KB}

PROFIL DE L'ORGANISATION :
${profileCtx}
Score maturité : ${score ?? 0}/100

RÉSULTATS DU DIAGNOSTIC (10 questions, score ${score ?? 0}/100) :
${diagCtx}

Génère une analyse des écarts de conformité structurée en 4 sections :

## 1. SYNTHÈSE — Niveau de maturité
Résumé en 2-3 phrases du niveau actuel et du risque juridique global.

## 2. ÉCARTS CRITIQUES — À traiter en priorité (obligations légales non respectées)
Pour chaque écart critique : obligation exacte (article de loi), risque d'amende, action recommandée, délai suggéré.

## 3. ÉCARTS MODÉRÉS — Bonnes pratiques et recommandations
Pour chaque écart : source (CAI/ISO/NIST), impact, action recommandée.

## 4. PLAN D'ACTION IMMÉDIAT — 3 premières actions
Actions concrètes numérotées à faire dans les 30 prochains jours.

Termine par : "— Analyse à titre informatif — non un avis juridique · Sources : Loi 25 (L.R.Q., c. P-39.1) · CAI Québec · ISO 27001:2022 · Données au 1er avril 2026"`
  }

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 3000,
      system: 'Tu es un analyste spécialisé en conformité Loi 25 Québec. Réponds en français québécois professionnel. Tes réponses sont à titre informatif uniquement. N\'utilise aucun emoji dans ta réponse — uniquement du texte et de la ponctuation standard.',
      messages: [{ role: 'user', content: prompt }],
    })

    const contenu = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map(b => b.text)
      .join('')

    // Persist to database
    let org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) {
      org = await prisma.organisation.create({
        data: { clerkOrgId: effectiveOrgId, nom: effectiveOrgId },
      })
    }

    const gapAnalyse = await prisma.gapAnalyse.create({
      data: {
        orgId: org.id,
        scoreAuMoment: score,
        contenu,
        diagnosticId: diagnosticId ?? null,
        createdBy: userId,
      },
    })

    return NextResponse.json({ contenu, gapAnalyseId: gapAnalyse.id })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    console.error('Gap analysis error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
