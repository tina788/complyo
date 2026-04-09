import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

// POST /api/demo — populate org with demo data (Distributions Beaumont inc.)
export async function POST() {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  try {
    // Upsert org with demo profile
    const org = await prisma.organisation.upsert({
      where: { clerkOrgId: effectiveOrgId },
      create: {
        clerkOrgId: effectiveOrgId,
        nom: 'Distributions Beaumont inc.',
        secteur: 'Commerce de détail',
        employes: '51-250',
        itComplexite: 'modere',
        transferts: 'usa',
        caAnnuel: 8500000,
        budget: 85000,
        delaiMois: 14,
        employesDispos: 3,
        hasJuriste: false,
        hasTI: true,
        hasRH: true,
        hasCompliance: false,
        hasDirection: true,
      },
      update: {
        nom: 'Distributions Beaumont inc.',
        secteur: 'Commerce de détail',
        employes: '51-250',
        itComplexite: 'modere',
        transferts: 'usa',
        caAnnuel: 8500000,
        budget: 85000,
        delaiMois: 14,
        employesDispos: 3,
        hasJuriste: false,
        hasTI: true,
        hasRH: true,
        hasCompliance: false,
        hasDirection: true,
      },
    })

    // Create demo diagnostic (score 25 — faible)
    const existingDiag = await prisma.diagnostic.count({ where: { orgId: org.id } })
    if (existingDiag === 0) {
      await prisma.diagnostic.create({
        data: {
          orgId: org.id,
          version: 1,
          score: 25,
          mfacteur: 1.5,
          reponses: [5, 0, 0, 0, 0, 0, 5, 0, 5, 0], // 3 partiels
          createdBy: userId,
          notes: 'Diagnostic initial — mode démo',
        },
      })
    }

    // Create 3 demo tache statuts
    const demoTaches = [
      { tacheId: 1, statut: 'COMPLETE' as const, responsable: 'Marie Beaumont', note: 'PRP nommé et publié sur le site' },
      { tacheId: 3, statut: 'EN_COURS' as const, responsable: 'Marc Tremblay', note: 'En révision avec juridique' },
      { tacheId: 5, statut: 'A_FAIRE' as const, responsable: null, note: null },
    ]
    for (const t of demoTaches) {
      await prisma.tacheStatut.upsert({
        where: { orgId_tacheId: { orgId: org.id, tacheId: t.tacheId } },
        create: { orgId: org.id, tacheId: t.tacheId, statut: t.statut, responsable: t.responsable, note: t.note, updatedBy: userId },
        update: { statut: t.statut, responsable: t.responsable, note: t.note, updatedBy: userId },
      })
    }

    // Create 1 demo incident (ouvert)
    const existingInc = await prisma.incident.count({ where: { orgId: org.id } })
    if (existingInc === 0) {
      await prisma.incident.create({
        data: {
          orgId: org.id,
          dateDecouverte: new Date('2026-03-15'),
          dateIncident: new Date('2026-03-14'),
          nature: ['Accès non autorisé'],
          description: 'Accès non autorisé à la base de données clients détecté suite à une tentative de phishing réussie sur un compte employé.',
          systemes: 'CRM Salesforce',
          categoriesDonnees: ['Nom / prénom', 'Courriel', 'Téléphone'],
          nbPersonnes: 342,
          profilPersonnes: 'Clients actifs',
          niveauRisque: 'modere',
          prejudiceAprehende: 'Démarchage non sollicité, usurpation d\'identité possible',
          mesuresImm: 'Suspension du compte compromis, réinitialisation des mots de passe, audit des accès',
          mesuresPrev: 'Formation anti-phishing, authentification multi-facteur',
          personnesAvisees: false,
          caiNotifiee: false,
          statut: 'ouvert',
          createdBy: userId,
        },
      })
    }

    // Create 1 demo EFVP
    const existingEFVP = await prisma.eFVP.count({ where: { orgId: org.id } })
    if (existingEFVP === 0) {
      await prisma.eFVP.create({
        data: {
          orgId: org.id,
          projet: 'Intégration portail client avec Salesforce USA',
          dateDebut: new Date('2026-02-01'),
          risquesIdentifies: 'Transfert de données hors Québec (Art. 17), accès par prestataire américain soumis au CLOUD Act',
          mesuresAttenuation: 'Clauses contractuelles DPA, chiffrement en transit et au repos, audit annuel',
          residuRisque: 'faible',
          approbationPRP: false,
          statut: 'en_cours',
          createdBy: userId,
        },
      })
    }

    return NextResponse.json({ ok: true, org: org.nom })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// DELETE /api/demo — wipe all org data (reset)
export async function DELETE() {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const effectiveOrgId = orgId ?? userId

  try {
    const org = await prisma.organisation.findUnique({ where: { clerkOrgId: effectiveOrgId } })
    if (!org) return NextResponse.json({ ok: true })

    await prisma.$transaction([
      prisma.chatMessage.deleteMany({ where: { orgId: org.id } }),
      prisma.gapAnalyse.deleteMany({ where: { orgId: org.id } }),
      prisma.tacheHistorique.deleteMany({ where: { tacheStatut: { orgId: org.id } } }),
      prisma.tacheStatut.deleteMany({ where: { orgId: org.id } }),
      prisma.incident.deleteMany({ where: { orgId: org.id } }),
      prisma.eFVP.deleteMany({ where: { orgId: org.id } }),
      prisma.diagnostic.deleteMany({ where: { orgId: org.id } }),
    ])

    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
