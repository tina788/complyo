'use client'

import { useState, useEffect } from 'react'
import { Lock } from 'lucide-react'
import Link from 'next/link'

export default function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const accepted = localStorage.getItem('cookies-accepted')
      if (!accepted) setVisible(true)
    }
  }, [])

  const accept = () => {
    localStorage.setItem('cookies-accepted', 'true')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-between gap-4 px-6 py-3"
      style={{ background: '#0F1728', borderTop: '1px solid #1E3A5F' }}
    >
      <div className="flex items-center gap-2.5 text-[12px] text-[#9CA3AF]">
        <Lock size={14} className="text-[#6B7A99] flex-shrink-0" />
        <p>
          Nous utilisons uniquement des cookies essentiels au fonctionnement de la plateforme.
          Aucun cookie publicitaire.{' '}
          <Link href="/politique-confidentialite" className="text-[#60A5FA] underline">
            En savoir plus →
          </Link>
        </p>
      </div>
      <button
        onClick={accept}
        className="text-[12px] text-white whitespace-nowrap px-4 py-1.5 rounded"
        style={{ background: '#1E3A5F', border: 'none', cursor: 'pointer' }}
      >
        Compris
      </button>
    </div>
  )
}
