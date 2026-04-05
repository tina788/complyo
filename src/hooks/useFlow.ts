'use client'

import { useSidebarBadges } from '@/contexts/SidebarBadgesContext'

export function useFlow() {
  const { badges } = useSidebarBadges()

  const etape1Complete = badges.diagDone
  const etape2Complete = badges.diagDone
  const etape3Complete = badges.hasGapAnalysis
  const etape4Complete = badges.planTaches > 0
  const etape5Complete = false

  // Recommended next step (used on dashboard)
  const etapeActuelle = !etape1Complete ? 1
    : !etape3Complete ? 3
    : !etape4Complete ? 4
    : 5

  return {
    etape1Complete,
    etape2Complete,
    etape3Complete,
    etape4Complete,
    etape5Complete,
    etapeActuelle,
  }
}
