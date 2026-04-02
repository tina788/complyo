import { auth } from '@clerk/nextjs/server'
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LOI25_KB = `
# BASE DE CONNAISSANCES — LOI 25 QUÉBEC

## LOI 25 — TEXTES CLÉS (L.R.Q., c. P-39.1)

### Art. 3.1 — Responsable PRP
Toute personne qui exploite une entreprise doit désigner une personne responsable de la protection des renseignements personnels. Le nom et les coordonnées doivent être publiés publiquement.

### Art. 3.5 — Incidents de confidentialité
Toute entreprise doit aviser la Commission d'accès à l'information (CAI) avec diligence, dans les meilleurs délais. Un registre des incidents doit être tenu.
NOTE : Le texte légal exige "dans les meilleurs délais" — la pratique recommande 72h (analogie RGPD, non inscrit dans la Loi 25).

### Art. 4 — Mesures de sécurité
Des mesures raisonnables proportionnelles à la sensibilité des données doivent être prises.

### Art. 8 — Consentement
Le consentement doit être manifeste, libre, éclairé et donné à des fins spécifiques.

### Art. 13 — Politiques de gouvernance
Les entreprises doivent avoir des politiques encadrant la gouvernance des renseignements personnels.

### Art. 17 — Communication hors Québec
Avant tout transfert hors Québec, l'entreprise doit effectuer une EFVP.

### Art. 18.3 — Contrats avec les tiers
Les tiers doivent offrir des garanties contractuelles de protection adéquates.

### Art. 63.1 — EFVP
Obligatoire avant tout projet impliquant la collecte de renseignements personnels à risque élevé (depuis sept. 2023).

### Art. 73.1 — Inventaire
L'entreprise doit tenir un inventaire complet des renseignements personnels détenus.

### Art. 93 — Amendes
- Personne physique : 10 000 $ à 100 000 $
- Organisation : jusqu'à 25 000 000 $ ou 4% du chiffre d'affaires mondial annuel

## Entrée en vigueur par phases
- Phase 1 (22 sept. 2022) : Responsable PRP, incidents, gouvernance
- Phase 2 (22 sept. 2023) : Droits, consentement, EFVP, transferts
- Phase 3 (22 sept. 2024) : Destruction, portabilité, profilage
`

async function embedText(text: string): Promise<number[] | null> {
  const voyageKey = process.env.VOYAGE_API_KEY
  if (!voyageKey) return null
  try {
    const res = await fetch('https://api.voyageai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${voyageKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'voyage-3-lite', input: [text], input_type: 'query' }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.data?.[0]?.embedding ?? null
  } catch {
    return null
  }
}

async function searchRAG(query: string): Promise<string> {
  const pineconeKey = process.env.PINECONE_API_KEY
  const pineconeIndex = process.env.PINECONE_INDEX
  if (!pineconeKey || !pineconeIndex) return ''

  const vector = await embedText(query)
  if (!vector) return ''

  try {
    // Describe index to get host
    const descRes = await fetch(`https://api.pinecone.io/indexes/${pineconeIndex}`, {
      headers: { 'Api-Key': pineconeKey, 'X-Pinecone-API-Version': '2025-01' },
    })
    if (!descRes.ok) return ''
    const descData = await descRes.json()
    const host = descData.host
    if (!host) return ''

    // Query
    const qRes = await fetch(`https://${host}/query`, {
      method: 'POST',
      headers: { 'Api-Key': pineconeKey, 'Content-Type': 'application/json', 'X-Pinecone-API-Version': '2025-01' },
      body: JSON.stringify({ vector, topK: 5, includeMetadata: true }),
    })
    if (!qRes.ok) return ''
    const qData = await qRes.json()
    const matches = (qData.matches || []) as Array<{ score: number; metadata?: { text?: string; source?: string } }>

    const relevant = matches
      .filter(m => m.score > 0.55)
      .map(m => `[${m.metadata?.source || 'LOI 25'}]\n${m.metadata?.text || ''}`)
      .join('\n\n---\n\n')

    return relevant ? `\n\n## EXTRAITS PERTINENTS (base documentaire)\n\n${relevant}` : ''
  } catch {
    return ''
  }
}

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const { messages, profile, diagnosticAnswers, diagScore } = await req.json()

  if (!messages || !Array.isArray(messages)) {
    return NextResponse.json({ error: 'messages array requis' }, { status: 400 })
  }

  // RAG: embed last user message and retrieve relevant chunks
  const lastUserMsg = [...messages].reverse().find((m: { role: string; content: string }) => m.role === 'user')
  const ragContext = lastUserMsg ? await searchRAG(lastUserMsg.content) : ''

  let profileCtx = ''
  if (profile?.secteur || profile?.employes) {
    profileCtx = `\n\nPROFIL ORGANISATION :\nSecteur : ${profile.secteur || 'Non spécifié'}\nEffectif : ${profile.employes || 'Non spécifié'}\nBudget : ${profile.budget || 'Non spécifié'}$\nScore maturité : ${diagScore || 0}/100`
    if (Array.isArray(diagnosticAnswers)) {
      const DQS_SHORT = ['PRP désigné','Politique confidentialité','Inventaire RP','Consentement','Formation','Registre incidents','Contrats fournisseurs','EFVP réalisées','Sécurité documentée','Audits internes']
      profileCtx += '\n\nDiagnostic :\n' + diagnosticAnswers.map((v: number | null, i: number) =>
        v !== null ? `- ${DQS_SHORT[i]} : ${v === 10 ? 'OUI' : v === 5 ? 'PARTIEL' : 'NON'}` : ''
      ).filter(Boolean).join('\n')
    }
  }

  const systemPrompt = `Tu es un outil d'information documentaire sur la conformité à la Loi 25 du Québec (L.R.Q., c. P-39.1).

IMPORTANT : Tes réponses sont à titre informatif uniquement — non un avis juridique.
N'utilise aucun emoji dans tes réponses — uniquement du texte et de la ponctuation standard.

${LOI25_KB}
${profileCtx}
${ragContext}

INSTRUCTIONS :
1. Réponds en français québécois professionnel
2. Cite les articles de loi exacts
3. Distingue : OBLIGATION LÉGALE (article exact) vs BONNE PRATIQUE (source)
4. Pour Art. 3.5 : utilise "dans les meilleurs délais" — 72h est une bonne pratique, non inscrite dans la Loi 25
5. Termine par : "— Source : [articles] · Loi 25 (L.R.Q., c. P-39.1) — texte en vigueur au 1er avril 2026. Cette réponse est à titre informatif — non un avis juridique."
6. N'utilise jamais d'emojis`

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: systemPrompt,
      messages: messages.slice(-10),
    })

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map(b => b.text)
      .join('')

    return NextResponse.json({ text, usage: response.usage })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    console.error('Anthropic API error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
