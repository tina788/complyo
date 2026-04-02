import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) return NextResponse.json({ efvps: [] })

    const efvps = await prisma.eFVP.findMany({
      where: { orgId: org.id },
      orderBy: { dateDebut: 'desc' },
    })
    return NextResponse.json({ efvps })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Erreur' }, { status: 500 })
  }
}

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

    const efvp = await prisma.eFVP.create({
      data: {
        orgId: org.id,
        projet: body.projet,
        dateDebut: new Date(body.dateDebut),
        dateFin: body.dateFin ? new Date(body.dateFin) : null,
        risquesIdentifies: body.risquesIdentifies,
        mesuresAttenuation: body.mesuresAttenuation,
        residuRisque: body.residuRisque ?? 'faible',
        approbationPRP: body.approbationPRP ?? false,
        dateApprobation: body.dateApprobation ? new Date(body.dateApprobation) : null,
        statut: body.statut ?? 'en_cours',
        createdBy: userId,
      },
    })

    return NextResponse.json({ efvp })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Erreur' }, { status: 500 })
  }
}
