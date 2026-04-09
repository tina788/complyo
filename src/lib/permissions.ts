export type RoleType = 'OWNER' | 'ADMIN' | 'JURIDIQUE' | 'IT' | 'RH' | 'VIEWER'

type Resource =
  | 'diagnostic'
  | 'ecarts'
  | 'plan'
  | 'couts'
  | 'preuves'
  | 'incidents'
  | 'sources'
  | 'parametres'
  | 'membres'
  | 'demo'

const ROLE_WEIGHT: Record<RoleType, number> = {
  OWNER: 100,
  ADMIN: 80,
  JURIDIQUE: 60,
  IT: 50,
  RH: 40,
  VIEWER: 10,
}

// Resources readable by role
const VIEW_ACCESS: Record<Resource, RoleType[]> = {
  diagnostic: ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  ecarts:     ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  plan:       ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  couts:      ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  preuves:    ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  incidents:  ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  sources:    ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH', 'VIEWER'],
  parametres: ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH'],
  membres:    ['OWNER', 'ADMIN'],
  demo:       ['OWNER', 'ADMIN'],
}

// Resources writable by role
const EDIT_ACCESS: Record<Resource, RoleType[]> = {
  diagnostic: ['OWNER', 'ADMIN', 'JURIDIQUE'],
  ecarts:     ['OWNER', 'ADMIN', 'JURIDIQUE'],
  plan:       ['OWNER', 'ADMIN'],
  couts:      ['OWNER', 'ADMIN'],
  preuves:    ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH'],
  incidents:  ['OWNER', 'ADMIN', 'JURIDIQUE', 'IT', 'RH'],
  sources:    [],
  parametres: ['OWNER', 'ADMIN'],
  membres:    ['OWNER', 'ADMIN'],
  demo:       ['OWNER', 'ADMIN'],
}

export function canView(role: RoleType | null | undefined, resource: Resource): boolean {
  if (!role) return false
  return VIEW_ACCESS[resource]?.includes(role) ?? false
}

export function canEdit(role: RoleType | null | undefined, resource: Resource): boolean {
  if (!role) return false
  return EDIT_ACCESS[resource]?.includes(role) ?? false
}

export function isAtLeast(role: RoleType | null | undefined, minimum: RoleType): boolean {
  if (!role) return false
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[minimum]
}

export function roleLabel(role: RoleType): string {
  const labels: Record<RoleType, string> = {
    OWNER: 'Propriétaire',
    ADMIN: 'Administrateur',
    JURIDIQUE: 'Conseiller juridique',
    IT: 'Responsable TI',
    RH: 'Ressources humaines',
    VIEWER: 'Lecteur',
  }
  return labels[role] ?? role
}
