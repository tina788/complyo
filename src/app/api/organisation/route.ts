/**
 * @file api/organisation/route.ts
 * @description API Route Next.js pour la gestion du profil organisationnel.
 *   La résolution multi-tenant utilise `orgId` (organisation Clerk) en priorité,
 *   avec repli sur `userId` pour les comptes personnels sans organisation.
 * @module complyo/api
 * @author Christine Njall
 * @version 1.0.0
 */

import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Récupère le profil complet de l'organisation de l'utilisateur courant.
 *
 * @returns `{ org }` avec le profil organisation ou `null` si l'onboarding
 *   n'a pas encore été complété
 * @throws `401` si l'utilisateur n'est pas authentifié
 * @throws `500` en cas d'erreur Prisma
 */
// GET /api/organisation — Récupère le profil de l'organisation
export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    return NextResponse.json({ org: org ?? null })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/**
 * Crée ou met à jour (upsert) le profil de l'organisation.
 * Utilisé lors de l'onboarding initial et à chaque modification dans
 * la page Paramètres.
 *
 * @param req - Corps JSON avec les champs du profil : `nom`, `secteur`,
 *   `employes`, `itComplexite`, `transferts`, `caAnnuel`, `budget`,
 *   `delaiMois`, `employesDispos`, `hasJuriste`, `hasTI`, `hasRH`,
 *   `hasCompliance`, `hasDirection`
 * @returns `{ org }` avec l'entité mise à jour
 * @throws `401` si l'utilisateur n'est pas authentifié
 * @throws `500` en cas d'erreur Prisma
 */
// PUT /api/organisation — Crée ou met à jour le profil
export async function PUT(req: NextRequest) {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  const body = await req.json()
  const {
    nom, secteur, employes, itComplexite, transferts, caAnnuel,
    budget, delaiMois, employesDispos,
    hasJuriste, hasTI, hasRH, hasCompliance, hasDirection,
  } = body

  try {
    const org = await prisma.organisation.upsert({
      where: { clerkOrgId: effectiveOrgId },
      create: {
        clerkOrgId: effectiveOrgId, nom: nom || effectiveOrgId,
        secteur, employes, itComplexite, transferts, caAnnuel,
        budget, delaiMois, employesDispos,
        hasJuriste: hasJuriste ?? false,
        hasTI: hasTI ?? false,
        hasRH: hasRH ?? false,
        hasCompliance: hasCompliance ?? false,
        hasDirection: hasDirection ?? false,
      },
      update: {
        nom, secteur, employes, itComplexite, transferts, caAnnuel,
        budget, delaiMois, employesDispos,
        hasJuriste, hasTI, hasRH, hasCompliance, hasDirection,
      },
    })
    return NextResponse.json({ org })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
