import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'Complyo',
  description: 'Complyo — Conformité Loi 25 & ISO 27001 pour le Québec',
  icons: { icon: '/favicon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FAFBFC] text-[#0F1728]">
        <ClerkProvider>
          {children}
        </ClerkProvider>
      </body>
    </html>
  )
}
