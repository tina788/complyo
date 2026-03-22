import { SignIn } from '@clerk/nextjs'
import { Check, Lock } from 'lucide-react'
import Link from 'next/link'

export default function SignInPage() {
  return (
    <div className="min-h-screen flex" style={{ background: '#FAFBFC' }}>
      {/* Left — branding */}
      <div
        className="hidden lg:flex flex-col justify-between w-[480px] flex-shrink-0 p-12"
        style={{ background: '#0F1728' }}
      >
        <div>
          <div className="text-[11px] font-semibold text-[#0057D9] uppercase tracking-widest mb-8">
            Complyo
          </div>
          <h1 className="text-[26px] font-light text-white leading-snug mb-4">
            Bienvenue sur Complyo
          </h1>
          <p className="text-[13px] text-[#6B7A99] leading-relaxed mb-8">
            Conformité Loi 25 &amp; ISO 27001 pour le Québec — identifiez vos écarts et obtenez un plan
            d&apos;action optimisé selon votre budget.
          </p>
          <div className="space-y-3">
            {[
              'Basé sur ISO 27001, NIST CSF et Loi 25',
              "Plan d'action adapté à votre budget",
              '35 obligations priorisées automatiquement',
              'Analyse IA des écarts de conformité',
            ].map(feat => (
              <div key={feat} className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-[#1A7F5A]/20 flex items-center justify-center flex-shrink-0">
                  <Check size={10} className="text-[#1A7F5A]" />
                </div>
                <span className="text-[12px] text-[#9CA3AF]">{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-[#6B7A99]">
          <Lock size={11} />
          <span>
            Données sécurisées · Conforme Loi 25 ·{' '}
            <Link href="/politique-confidentialite" className="underline hover:text-white">
              Politique de confidentialité
            </Link>
          </span>
        </div>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8 text-center">
            <div className="text-[11px] font-semibold text-[#0057D9] uppercase tracking-widest mb-1">
              Complyo
            </div>
            <h1 className="text-[18px] font-light text-[#0F1728]">
              Plateforme d&apos;audit de conformité
            </h1>
          </div>
          <SignIn
            appearance={{
              elements: {
                // Cacher les boutons sociaux et séparateur
                socialButtonsBlockButton: 'hidden',
                dividerRow: 'hidden',
                // Style adapté au branding
                card: 'shadow-none border border-[#E4E8EF] rounded-lg',
                headerTitle: 'text-[16px] font-light text-[#0F1728]',
                headerSubtitle: 'text-[12px] text-[#6B7A99]',
                formButtonPrimary: 'bg-[#1E3A5F] hover:bg-[#162D4A] text-white text-[12px]',
                formFieldInput: 'text-[12px] border-[#E4E8EF] focus:border-[#0057D9]',
                footerActionLink: 'text-[#0057D9] hover:text-[#0046B5]',
              },
            }}
          />
        </div>
      </div>
    </div>
  )
}
