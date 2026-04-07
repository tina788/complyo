'use client'

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useCallback } from 'react'
import { FRAMEWORK_LABELS } from '@/lib/iso27001-controls'
import type { FrameworkType } from '@/lib/iso27001-controls'

interface Props {
  current: FrameworkType
  stats?: Record<FrameworkType, { total: number; legalLoi25: number; isoControls: number }>
}

export function FrameworkSelector({ current, stats }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleSelect = useCallback((fw: FrameworkType) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('framework', fw)
    router.push(`${pathname}?${params.toString()}`)
  }, [router, pathname, searchParams])

  const frameworks: FrameworkType[] = ['loi25', 'iso27001', 'les_deux']

  return (
    <div className="flex items-center gap-1 p-1 rounded-xl border border-[#E4E8EF] bg-[#F9FAFB]">
      {frameworks.map(fw => {
        const meta = FRAMEWORK_LABELS[fw]
        const active = current === fw
        const stat = stats?.[fw]
        return (
          <button
            key={fw}
            onClick={() => handleSelect(fw)}
            className="flex flex-col items-center px-4 py-2 rounded-lg transition-all text-left"
            style={{
              background: active ? meta.bg : 'transparent',
              border: active ? `1px solid ${meta.border}` : '1px solid transparent',
              minWidth: 120,
            }}
          >
            <span
              className="text-[11px] font-semibold leading-none"
              style={{ color: active ? meta.color : '#6B7A99' }}
            >
              {meta.short}
            </span>
            {stat && (
              <span className="text-[9px] mt-0.5" style={{ color: active ? meta.color : '#9CA3AF' }}>
                {stat.total} tâches
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
