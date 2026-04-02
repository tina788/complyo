import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

// GET /api/incidents
export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) return NextResponse.json({ incidents: [] })

    const incidents = await prisma.incident.findMany({
      where: { orgId: org.id },
      orderBy: { dateDecouverte: 'desc' },
    })
    return NextResponse.json({ incidents })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Erreur' }, { status: 500 })
  }
}

// POST /api/incidents
export async function POST(req: NextRequest) {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  const body = await req.json()

  try {
    let org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) {
      org = await prisma.organisation.create({ data: { clerkOrgId: effectiveOrgId, nom: effectiveOrgId } })
    }

    const incident = await prisma.incident.create({
      data: {
        orgId: org.id,
        dateDecouverte: new Date(body.dateDecouverte),
        dateIncident: body.dateIncident ? new Date(body.dateIncident) : null,
        nature: body.nature ?? [],
        description: body.description ?? '',
        systemes: body.systemes,
        categoriesDonnees: body.categoriesDonnees ?? [],
        nbPersonnes: body.nbPersonnes,
        profilPersonnes: body.profilPersonnes,
        niveauRisque: body.niveauRisque ?? 'faible',
        prejudiceAprehende: body.prejudiceAprehende,
        mesuresImm: body.mesuresImm,
        mesuresPrev: body.mesuresPrev,
        personnesAvisees: body.personnesAvisees ?? false,
        dateAvisPersonnes: body.dateAvisPersonnes ? new Date(body.dateAvisPersonnes) : null,
        caiNotifiee: body.caiNotifiee ?? false,
        dateCaiNotif: body.dateCaiNotif ? new Date(body.dateCaiNotif) : null,
        statut: body.statut ?? 'ouvert',
        createdBy: userId,
      },
    })

    return NextResponse.json({ incident })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Erreur' }, { status: 500 })
  }
}
