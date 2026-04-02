import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Administrateur',
  JURIDIQUE: 'Juridique',
  IT: 'TI',
  RH: 'RH',
  VIEWER: 'Lecteur',
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  OWNER: ['Tout — accès total'],
  ADMIN: ['Tout sauf supprimer l\'organisation'],
  JURIDIQUE: ['Diagnostic', 'Chat', 'Analyse', 'Rapport', 'Dossier'],
  IT: ['Tâches TI', 'Sécurité', 'Incidents'],
  RH: ['Tâches RH', 'Formation'],
  VIEWER: ['Lecture seule partout'],
}

export default async function MembresPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Gestion des membres</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">Rôles et permissions · Invitations par courriel</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Grille des rôles */}
        <Card className="border-[#E4E8EF]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[11px] font-semibold text-[#6B7A99] uppercase tracking-wide">
              Rôles disponibles
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(ROLE_LABELS).map(([role, label]) => (
              <div key={role} className="flex items-start gap-3">
                <Badge variant="outline" className="text-[9px] mt-0.5 whitespace-nowrap">
                  {label}
                </Badge>
                <ul className="text-[10px] text-[#6B7A99] space-y-0.5">
                  {ROLE_PERMISSIONS[role].map(p => (
                    <li key={p}>· {p}</li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Membres actuels */}
        <Card className="border-[#E4E8EF]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[11px] font-semibold text-[#6B7A99] uppercase tracking-wide">
              Membres de l&apos;organisation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-[#6B7A99]">
              Configurez vos membres via le tableau de bord Clerk ou l&apos;interface d&apos;invitation.
            </p>
            <div className="mt-3 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded text-[10px] text-[#1D4ED8]">
              Pour inviter un membre : utilisez le portail Clerk Organizations et assignez le rôle approprié.
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4">
        ℹ Gestion des accès sécurisée via Clerk · Piste d&apos;audit disponible
      </div>
    </div>
  )
}
