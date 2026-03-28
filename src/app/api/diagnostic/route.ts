/**
 * @file api/diagnostic/route.ts
 * @description API Route Next.js pour la gestion des diagnostics de maturité.
 *   Implémente le versionnage : chaque soumission crée une nouvelle version
 *   plutôt que d'écraser la précédente, permettant de tracer l'évolution
 *   dans le temps.
 * @module complyo/api
 * @author Christine Njall
 * @version 1.0.0
 */

import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Récupère le diagnostic le plus récent (par date de création) pour
 * l'organisation de l'utilisateur authentifié.
 *
 * @returns `{ diagnostic }` avec la dernière entrée Diagnostic ou `null`
 *   si aucun diagnostic n'a encore été soumis
 * @throws `401` si l'utilisateur n'est pas authentifié
 * @throws `500` en cas d'erreur Prisma
 */
// GET /api/diagnostic — Récupère le dernier diagnostic de l'org
export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) return NextResponse.json({ diagnostic: null })

    const diagnostic = await prisma.diagnostic.findFirst({
      where: { orgId: org.id },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ diagnostic: diagnostic ?? null })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/**
 * Soumet un nouveau diagnostic et l'enregistre avec un numéro de version
 * incrémental. Crée automatiquement l'organisation si elle n'existe pas encore.
 *
 * @param req - Corps JSON attendu : `{ reponses: (0|5|10|null)[], score: number,
 *   mfacteur: number, notes?: string }`
 * @returns `{ diagnostic }` avec l'entité créée (id, version, score, etc.)
 * @throws `400` si `reponses` n'est pas un tableau
 * @throws `401` si l'utilisateur n'est pas authentifié
 * @throws `500` en cas d'erreur Prisma
 */
// POST /api/diagnostic — Crée un nouveau diagnostic (versioning)
export async function POST(req: NextRequest) {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  const { reponses, score, mfacteur, notes } = await req.json()

  if (!Array.isArray(reponses)) {
    return NextResponse.json({ error: 'reponses array requis' }, { status: 400 })
  }

  try {
    let org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) {
      org = await prisma.organisation.create({
        data: { clerkOrgId: effectiveOrgId, nom: effectiveOrgId },
      })
    }

    // Get current version
    const latest = await prisma.diagnostic.findFirst({
      where: { orgId: org.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    })
    const nextVersion = (latest?.version ?? 0) + 1

    const diagnostic = await prisma.diagnostic.create({
      data: {
        orgId: org.id,
        version: nextVersion,
        score: score ?? 0,
        reponses: reponses,
        mfacteur: mfacteur ?? 1.0,
        notes: notes ?? null,
        createdBy: userId,
      },
    })

    return NextResponse.json({ diagnostic })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
