'use client'

import Link from 'next/link'

interface BannerProps {
  step: number
  titre: string
  sousTitre: string
  temps: string
  detail: string
}

export function FlowGuidanceBanner({ step, titre, sousTitre, temps, detail }: BannerProps) {
  return (
    <div className="mb-5 bg-[#EEF2F7] border border-[#C7D2E5] rounded-lg px-4 py-3.5">
      <div className="flex items-start justify-between gap-3 mb-1.5">
        <span className="text-[11px] font-semibold text-[#1E3A5F]">Étape {step} — {titre}</span>
        <span className="text-[10px] text-[#6B7A99] whitespace-nowrap flex-shrink-0 bg-white border border-[#C7D2E5] px-2 py-0.5 rounded">
          {temps}
        </span>
      </div>
      <div className="text-[10px] text-[#6B7A99] mb-1">{sousTitre}</div>
      <div className="text-[11px] text-[#3D4F6B] leading-relaxed">{detail}</div>
    </div>
  )
}

interface NavProps {
  prev?: { href: string; label: string }
  next?: { href: string; label: string }
  lastStep?: boolean
}

export function FlowNav({ prev, next, lastStep }: NavProps) {
  return (
    <div className="flex items-center justify-between mt-8 pt-4 border-t border-[#E4E8EF]">
      {prev ? (
        <Link
          href={prev.href}
          className="px-4 py-2 text-[12px] border border-[#E4E8EF] rounded text-[#6B7A99] hover:border-[#0057D9] hover:text-[#0057D9] transition-colors"
        >
          ← {prev.label}
        </Link>
      ) : (
        <div />
      )}
      {next && (
        <Link
          href={next.href}
          className="px-5 py-2 text-[12px] bg-[#1E3A5F] text-white rounded hover:bg-[#162D4A] transition-colors font-medium"
        >
          {next.label} →
        </Link>
      )}
      {lastStep && (
        <button
          disabled
          title="Fonctionnalité à venir"
          className="px-5 py-2 text-[12px] bg-[#1E3A5F] text-white rounded font-medium opacity-40 cursor-not-allowed"
        >
          Télécharger le rapport PDF
        </button>
      )}
    </div>
  )
}
