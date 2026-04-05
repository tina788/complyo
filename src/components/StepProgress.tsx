'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useOrg } from '@/contexts/OrgContext'
import { useSidebarBadges } from '@/contexts/SidebarBadgesContext'

const STEPS = [
  { label: 'Profil', href: '/parametres', short: '1' },
  { label: 'Analyse', href: '/ecarts', short: '2' },
  { label: 'Diagnostic', href: '/diagnostic', short: '3' },
  { label: 'Résultats', href: '/resultats', short: '4' },
  { label: "Plan d'action", href: '/plan', short: '5' },
]

export default function StepProgress() {
  const pathname = usePathname()
  const { org } = useOrg()
  const { badges } = useSidebarBadges()

  const profileDone = !!(org?.secteur && org?.employes)
  const analysisDone = badges.hasGapAnalysis
  const diagDone = badges.diagDone

  // completion[i] = true means step i is done (green ✓)
  const completion = [profileDone, analysisDone, diagDone, diagDone, false]

  // unlocked[i] = true means step i is clickable
  const unlocked = [
    true,           // Profil — always
    profileDone,    // Analyse — after profile
    true,           // Diagnostic — always
    diagDone,       // Résultats — after diag
    diagDone,       // Plan — after diag
  ]

  const activeIndex = STEPS.findIndex(s => pathname.startsWith(s.href))

  return (
    <div className="flex items-center gap-0 w-full">
      {STEPS.map((step, i) => {
        const isActive  = i === activeIndex
        const isDone    = completion[i]
        const canClick  = unlocked[i] || isActive

        const dot = (
          <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] flex-shrink-0 ${
            isDone   ? 'bg-[#1A7F5A] text-white'
            : isActive ? 'bg-[#0057D9] text-white'
            : 'bg-[#E4E8EF] text-[#6B7A99]'
          }`}>
            {isDone ? '✓' : step.short}
          </span>
        )

        const label = (
          <span className={`hidden sm:inline text-[10px] font-medium ${
            isDone   ? 'text-[#1A7F5A]'
            : isActive ? 'text-[#0057D9]'
            : 'text-[#6B7A99]'
          }`}>
            {step.label}
          </span>
        )

        const connector = i < STEPS.length - 1 && (
          <div className={`flex-1 h-px mx-1 ${isDone ? 'bg-[#1A7F5A]' : 'bg-[#E4E8EF]'}`} />
        )

        return (
          <div key={step.href} className="flex items-center flex-1">
            {canClick ? (
              <Link href={step.href} className="flex items-center gap-1.5 px-2 py-1 rounded transition-colors">
                {dot}
                {label}
              </Link>
            ) : (
              <span className="flex items-center gap-1.5 px-2 py-1 opacity-40 cursor-not-allowed">
                {dot}
                {label}
              </span>
            )}
            {connector}
          </div>
        )
      })}
    </div>
  )
}
