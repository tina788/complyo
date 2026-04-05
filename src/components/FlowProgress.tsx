'use client'

import { usePathname, useRouter } from 'next/navigation'
import { ClipboardCheck, BarChart2, Search, ListTodo, DollarSign, Clock, Check } from 'lucide-react'
import { useFlow } from '@/hooks/useFlow'
import type { LucideIcon } from 'lucide-react'

const ETAPES: { numero: number; titre: string; temps: string; href: string; Icone: LucideIcon }[] = [
  { numero: 1, titre: 'Diagnostic',         temps: '5 min', href: '/diagnostic', Icone: ClipboardCheck },
  { numero: 2, titre: 'Score & Résultats',  temps: '1 min', href: '/resultats',  Icone: BarChart2 },
  { numero: 3, titre: 'Analyse des écarts', temps: '2 min', href: '/ecarts',     Icone: Search },
  { numero: 4, titre: "Plan d'action",      temps: '2 min', href: '/plan',       Icone: ListTodo },
  { numero: 5, titre: 'Simulation budget',  temps: '2 min', href: '/couts',      Icone: DollarSign },
]

export default function FlowProgress() {
  const pathname = usePathname()
  const router   = useRouter()
  const { etape1Complete, etape2Complete, etape3Complete, etape4Complete } = useFlow()

  const completions = [etape1Complete, etape2Complete, etape3Complete, etape4Complete, false]
  const isComplete   = (n: number) => completions[n - 1]
  const isAccessible = (n: number) => n === 1 || etape1Complete
  const activeIndex  = ETAPES.findIndex(e => pathname.startsWith(e.href))
  const etapeActuelle = activeIndex >= 0 ? activeIndex + 1 : 0

  return (
    <div className="bg-white border-b border-[#E4E8EF] px-6 py-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-semibold text-[#0F1728]">Parcours de conformité</span>
        <span className="flex items-center gap-1 text-[11px] text-[#6B7A99]">
          <Clock size={12} />
          Temps estimé total : 12 min
        </span>
      </div>

      {/* Steps */}
      <div className="flex items-center overflow-x-auto pb-1">
        {ETAPES.map((etape, i) => {
          const complete  = isComplete(etape.numero)
          const active    = etape.numero === etapeActuelle
          const canNav    = isAccessible(etape.numero)
          const statut    = complete ? 'complete' : active ? 'active' : 'pending'

          return (
            <div key={etape.numero} className="flex items-center flex-1 min-w-0">
              {i > 0 && (
                <div className={`flex-1 h-0.5 min-w-[16px] transition-colors ${isComplete(i) ? 'bg-[#1A7F5A]' : 'bg-[#E4E8EF]'}`} />
              )}
              <button
                onClick={() => canNav && router.push(etape.href)}
                disabled={!canNav}
                title={etape.titre}
                className={`flex flex-col items-center gap-1 px-2 py-1 rounded-lg border-0 bg-transparent outline-none transition-colors flex-shrink-0 ${canNav ? 'cursor-pointer hover:bg-[#F4F5F7]' : 'cursor-not-allowed opacity-40'}`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${
                  statut === 'complete' ? 'bg-[#1A7F5A] border-[#1A7F5A] text-white'
                  : statut === 'active' ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white shadow-[0_0_0_3px_rgba(30,58,95,0.15)]'
                  : 'bg-white border-[#E4E8EF] text-[#6B7A99]'
                }`}>
                  {statut === 'complete' ? <Check size={12} /> : etape.numero}
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <span className={`text-[11px] font-semibold whitespace-nowrap ${statut === 'pending' ? 'text-[#6B7A99]' : 'text-[#0F1728]'}`}>
                    {etape.titre}
                  </span>
                  <span className="flex items-center gap-0.5 text-[10px] text-[#9CA3AF]">
                    <Clock size={9} />
                    {etape.temps}
                  </span>
                </div>
              </button>
            </div>
          )
        })}
      </div>

      {/* Global progress bar */}
      <div className="h-0.5 bg-[#E4E8EF] rounded-full mt-2.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${etapeActuelle > 0 ? ((etapeActuelle - 1) / 4) * 100 : 0}%`,
            background: 'linear-gradient(90deg, #1E3A5F, #1A7F5A)',
          }}
        />
      </div>
      {etapeActuelle > 0 && (
        <span className="text-[10px] text-[#6B7A99] mt-1 block text-right">
          Étape {etapeActuelle} sur 5
        </span>
      )}
    </div>
  )
}
