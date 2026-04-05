/**
 * @file OrgContext.tsx
 * @description Context React multi-tenant pour le profil organisationnel.
 *   Expose le profil complet de l'organisation de l'utilisateur courant
 *   (taille, secteur, compétences, budget, délai) à tous les composants
 *   enfants, avec rechargement à la demande via `reload()`.
 *
 *   La résolution du tenant est faite côté serveur dans `/api/organisation`
 *   (orgId Clerk → userId en repli). Ce context ne gère que le cache
 *   côté client et le rafraîchissement.
 * @module complyo/contexts
 * @author Christine Njall
 * @version 1.0.0
 */

'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'

export type OrgProfile = {
  id: string
  clerkOrgId: string
  nom: string
  secteur: string | null
  employes: string | null
  itComplexite: string | null
  transferts: string | null
  caAnnuel: number | null
  budget: number | null
  delaiMois: number | null
  employesDispos: number | null
  hasJuriste: boolean
  hasTI: boolean
  hasRH: boolean
  hasCompliance: boolean
  hasDirection: boolean
}

type OrgContextValue = {
  org: OrgProfile | null
  loading: boolean
  reload: () => void
}

const OrgContext = createContext<OrgContextValue>({ org: null, loading: true, reload: () => {} })

/**
 * Provider React qui charge et met en cache le profil organisationnel.
 * Doit envelopper toutes les routes protégées (layout `(app)`).
 *
 * @param children - Sous-arbre React qui aura accès au context
 */
export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [org, setOrg] = useState<OrgProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/organisation')
      if (res.ok) {
        const { org } = await res.json()
        setOrg(org)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  return (
    <OrgContext.Provider value={{ org, loading, reload }}>
      {children}
    </OrgContext.Provider>
  )
}

/**
 * Hook pour consommer le profil organisationnel dans un composant client.
 *
 * @returns `{ org, loading, reload }` — profil courant (null si non chargé),
 *   indicateur de chargement, et fonction de rechargement manuel
 * @example
 * function MyComponent() {
 *   const { org, loading } = useOrg()
 *   if (loading) return <Spinner />
 *   return <div>{org?.nom}</div>
 * }
 */
export function useOrg() {
  return useContext(OrgContext)
}
