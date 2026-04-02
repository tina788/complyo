import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { StatutTache } from '@/generated/prisma'

// GET /api/taches — Liste tous les statuts de tâches de l'organisation
export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) return NextResponse.json({ taches: [] })

    const taches = await prisma.tacheStatut.findMany({
      where: { orgId: org.id },
      orderBy: { tacheId: 'asc' },
    })

    return NextResponse.json({ taches })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// PATCH /api/taches — Met à jour le statut d'une tâche
export async function PATCH(req: NextRequest) {
  const { userId, orgId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const effectiveOrgId = orgId ?? userId

  const { tacheId, statut, responsable, dateEcheance, note, preuve } = await req.json()

  if (!tacheId || !statut) {
    return NextResponse.json({ error: 'tacheId et statut requis' }, { status: 400 })
  }

  try {
    let org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) {
      org = await prisma.organisation.create({
        data: { clerkOrgId: effectiveOrgId, nom: effectiveOrgId },
      })
    }

    // Récupère l'ancien statut pour l'historique
    const existing = await prisma.tacheStatut.findUnique({
      where: { orgId_tacheId: { orgId: org.id, tacheId } },
    })
    const ancienStatut: StatutTache = existing?.statut ?? 'A_FAIRE'

    const tache = await prisma.tacheStatut.upsert({
      where: { orgId_tacheId: { orgId: org.id, tacheId } },
      create: {
        orgId: org.id, tacheId, statut, responsable, dateEcheance: dateEcheance ? new Date(dateEcheance) : null,
        note, preuve, updatedBy: userId,
        dateComplete: statut === 'COMPLETE' ? new Date() : null,
      },
      update: {
        statut, responsable, note, preuve, updatedBy: userId,
        dateEcheance: dateEcheance ? new Date(dateEcheance) : null,
        dateComplete: statut === 'COMPLETE' ? new Date() : (statut === 'A_FAIRE' ? null : undefined),
      },
    })

    // Log dans l'historique si statut changé
    if (ancienStatut !== statut) {
      await prisma.tacheHistorique.create({
        data: { tacheStatId: tache.id, ancien: ancienStatut, nouveau: statut, changedBy: userId },
      })
    }

    return NextResponse.json({ tache })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
