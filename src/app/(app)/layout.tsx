'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Show, UserButton } from '@clerk/nextjs'
import { cn } from '@/lib/utils'
import { OrgProvider, useOrg } from '@/contexts/OrgContext'
import { DiagProvider, useDiag } from '@/contexts/DiagContext'
import { SidebarBadgesProvider, useSidebarBadges } from '@/contexts/SidebarBadgesContext'
import FlowProgress from '@/components/FlowProgress'
import CookieBanner from '@/components/CookieBanner'

const FMT_SHORT = (n: number) =>
  n >= 1000000 ? `${(n / 1000000).toFixed(1)} M$`
  : n >= 1000  ? `${Math.round(n / 1000)} k$`
  : `${n} $`

// ── Navigation ────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { href: '/dashboard',   label: 'Tableau de bord',        group: 'principal', locked: false },
  { href: '/ecarts',      label: 'Audit de conformité',    group: 'analyse',   locked: false },
  { href: '/diagnostic',  label: 'Diagnostic',             group: 'analyse',   locked: false },
  { href: '/resultats',   label: 'Résultats',              group: 'analyse',   locked: true  },
  { href: '/plan',        label: 'Plan de remédiation',    group: 'calcul',    locked: true  },
  { href: '/couts',       label: 'Coût & Planning',        group: 'calcul',    locked: true  },
  { href: '/preuves',     label: 'Preuves & Registre',     group: 'conformite', locked: false },
  { href: '/incidents',   label: "Notification d'incident", group: 'conformite', locked: false },
  { href: '/clients',     label: 'Mes clients',            group: 'ressources', locked: false },
  { href: '/sources',     label: 'Sources juridiques',     group: 'ressources', locked: false },
  { href: '/parametres',  label: 'Paramètres',             group: 'ressources', locked: false },
]

const GROUP_META: Record<string, {
  label: string; color: string; activeBg: string; activeBorder: string
}> = {
  principal:  { label: 'Principal',   color: '#0F1728', activeBg: 'bg-white',      activeBorder: 'border-[#0057D9]' },
  analyse:    { label: 'Analyse',     color: '#1E3A5F', activeBg: 'bg-[#EEF2F7]', activeBorder: 'border-[#1E3A5F]' },
  calcul:     { label: 'Calcul',      color: '#1A7F5A', activeBg: 'bg-[#EEFAF4]', activeBorder: 'border-[#1A7F5A]' },
  conformite: { label: 'Conformité',  color: '#B45309', activeBg: 'bg-[#FFF7ED]', activeBorder: 'border-[#B45309]' },
  ressources: { label: 'Ressources',  color: '#6B7A99', activeBg: 'bg-[#F4F5F7]', activeBorder: 'border-[#6B7A99]' },
}

// ── Badge atoms ───────────────────────────────────────────────────────────────

function Badge({ children, variant }: {
  children: React.ReactNode
  variant: 'score' | 'danger' | 'success' | 'money' | 'neutral' | 'warning'
}) {
  const cls = {
    score:   'bg-[#EEF2F7] text-[#1E3A5F]',
    danger:  'bg-[#FEF2F2] text-[#B91C1C]',
    success: 'bg-[#EEFAF4] text-[#1A7F5A]',
    money:   'bg-[#EEFAF4] text-[#1A7F5A]',
    neutral: 'bg-[#F4F5F7] text-[#6B7A99]',
    warning: 'bg-[#FFF7ED] text-[#B45309]',
  }[variant]
  return (
    <span className={`ml-auto text-[8px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0 ${cls}`}>
      {children}
    </span>
  )
}

// ── Per-route badge components ────────────────────────────────────────────────

function ProfilBadge() {
  const { org } = useOrg()
  if (!org?.secteur || !org?.employes) return null
  return <Badge variant="success">✓</Badge>
}

function DiagBadge() {
  const { badges } = useSidebarBadges()
  if (badges.diagDone) return <Badge variant="success">✓</Badge>
  return <Badge variant="warning">À compléter</Badge>
}

function EcartsBadge() {
  const { badges } = useSidebarBadges()
  if (badges.hasGapAnalysis) return <Badge variant="success">✓</Badge>
  return null
}

function ResultatsBadge() {
  const { sr } = useDiag()
  const { badges } = useSidebarBadges()
  if (!badges.diagDone && sr.answered === 0) return null
  const score = sr.answered > 0 ? sr.score : 0
  const v = sr.niveau === 'AVANCÉ' ? 'success' : sr.niveau === 'PARTIEL' ? 'warning' : 'danger'
  return <Badge variant={v}>{score}%</Badge>
}

function PlanBadge() {
  const { badges } = useSidebarBadges()
  if (badges.planTaches === 0) return null
  return <Badge variant="success">{badges.planTaches} tâches</Badge>
}

function CoutsBadge() {
  const { badges } = useSidebarBadges()
  if (badges.planBudget === 0) return null
  return <Badge variant="money">{FMT_SHORT(badges.planBudget)}</Badge>
}

function PreuvesBadge() {
  const { badges } = useSidebarBadges()
  const v = badges.preuvesOk >= badges.preuvesTotal ? 'success' : 'neutral'
  return <Badge variant={v}>{badges.preuvesOk}/{badges.preuvesTotal}</Badge>
}

function IncidentsBadge() {
  const { badges } = useSidebarBadges()
  if (badges.incidentsOuverts === 0) return null
  return <Badge variant="danger">{badges.incidentsOuverts} ouvert{badges.incidentsOuverts > 1 ? 's' : ''}</Badge>
}

const ROUTE_BADGE: Record<string, React.ReactNode> = {
  '/parametres': <ProfilBadge />,
  '/diagnostic': <DiagBadge />,
  '/ecarts':     <EcartsBadge />,
  '/resultats':  <ResultatsBadge />,
  '/plan':       <PlanBadge />,
  '/couts':      <CoutsBadge />,
  '/preuves':    <PreuvesBadge />,
  '/incidents':  <IncidentsBadge />,
}

// ── ScoreBar ──────────────────────────────────────────────────────────────────

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div className="h-1 bg-[#E4E8EF] rounded-full overflow-hidden mt-0.5">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${score}%`, background: color }} />
    </div>
  )
}

// ── SidebarBottom — security + global score ───────────────────────────────────

function SidebarBottom() {
  const { sr } = useDiag()
  const gc = sr.levelColor === 'green' ? '#1A7F5A' : sr.levelColor === 'amber' ? '#B45309' : '#B91C1C'
  const dc = (s: number) => s >= 70 ? '#1A7F5A' : s >= 40 ? '#B45309' : '#B91C1C'

  return (
    <div className="border-t border-[#E4E8EF]">
      {/* Security */}
      <div className="px-3 py-2 border-b border-[#E4E8EF] bg-[#F8F9FC]">
        <div className="flex items-center gap-1.5 text-[9px] text-[#6B7A99]">
          <span>Données sécurisées · Hébergement Canada</span>
        </div>
      </div>

      {/* Global score */}
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[9px]">
          <span className="font-semibold text-[#3D4F6B]">Score global</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-semibold" style={{ color: gc }}>
              {sr.answered > 0 ? `${sr.score}%` : '—'}
            </span>
            {sr.answered > 0 && (
              <span className={`text-[7px] px-1 rounded font-medium ${
                sr.niveau === 'FAIBLE'  ? 'bg-[#FEF2F2] text-[#B91C1C]'
                : sr.niveau === 'PARTIEL' ? 'bg-[#FFF7ED] text-[#B45309]'
                : 'bg-[#F0FDF4] text-[#1A7F5A]'
              }`}>{sr.niveau}</span>
            )}
          </div>
        </div>
        <ScoreBar score={sr.score} color={gc} />

        {/* Domain bars */}
        {[
          { label: 'Gouvernance', d: sr.domaines.gouvernance },
          { label: 'Données',     d: sr.domaines.donnees },
          { label: 'Sécurité',    d: sr.domaines.securite },
        ].map(({ label, d }) => (
          <div key={label}>
            <div className="flex justify-between items-center text-[9px]">
              <span className="text-[#6B7A99]">{label}</span>
              <span className="font-mono" style={{ color: dc(d.score) }}>
                {d.answered > 0 ? `${d.score}%` : '—'}
              </span>
            </div>
            <ScoreBar score={d.score} color={dc(d.score)} />
          </div>
        ))}

        <Link href="/politique-confidentialite" className="block text-[8px] text-[#0057D9] hover:underline mt-1">
          Politique de confidentialité →
        </Link>
      </div>
    </div>
  )
}

// ── AppLayoutInner ────────────────────────────────────────────────────────────

function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { badges } = useSidebarBadges()
  const groups = [...new Set(NAV_ITEMS.map(n => n.group))]

  // Items locked until diagnostic is done
  const LOCKED_UNTIL_DIAG = new Set(['/resultats', '/plan', '/couts'])
  const isItemLocked = (href: string) => LOCKED_UNTIL_DIAG.has(href) && !badges.diagDone

  return (
    <>
    <div className="flex h-screen bg-[#FAFBFC] overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="w-56 flex-shrink-0 bg-[#F4F5F7] border-r border-[#E4E8EF] flex flex-col">
        {/* Logo */}
        <div className="px-4 py-3.5 border-b border-[#E4E8EF]">
          <div className="text-[11px] font-semibold text-[#0F1728] tracking-wide">Complyo</div>
          <div className="text-[10px] text-[#6B7A99] mt-0.5">Conformité Loi 25 & ISO 27001</div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-1">
          {groups.map((group, gi) => {
            const meta    = GROUP_META[group]
            const isFirst = gi === 0
            return (
              <div key={group} className={isFirst ? '' : 'border-t border-[#E4E8EF] mt-1 pt-1'}>
                {/* Section header */}
                <div
                  className="flex items-center gap-1.5 px-4 py-1.5 text-[9px] font-semibold uppercase tracking-widest"
                  style={{ color: meta.color }}
                >
                  <span className="inline-block w-0.5 h-3 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                  {meta.label}
                </div>

                {/* Items */}
                {NAV_ITEMS.filter(n => n.group === group).map(item => {
                  const active  = pathname.startsWith(item.href)
                  const locked  = isItemLocked(item.href)
                  const content = (
                    <>
                      <span className={cn('truncate flex-1 text-[10.5px]', locked && !active && 'opacity-50')}>{item.label}</span>
                      {!locked && ROUTE_BADGE[item.href]}
                    </>
                  )
                  if (locked) {
                    return (
                      <span
                        key={item.href}
                        className="flex items-center gap-2 px-3 py-1.5 text-[11px] border-l-2 border-transparent text-[#3D4F6B] opacity-40 cursor-not-allowed"
                      >
                        {content}
                      </span>
                    )
                  }
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-2 px-3 py-1.5 text-[11px] border-l-2 transition-all',
                        active
                          ? `${meta.activeBorder} ${meta.activeBg} font-medium`
                          : 'border-transparent text-[#3D4F6B] hover:bg-white'
                      )}
                      style={active ? { color: meta.color } : undefined}
                    >
                      {content}
                    </Link>
                  )
                })}
              </div>
            )
          })}
        </nav>

        {/* Bottom zone */}
        <SidebarBottom />

        <div className="p-3 border-t border-[#E4E8EF]">
          <Show when="signed-in">
            <UserButton appearance={{ elements: { avatarBox: 'w-7 h-7' } }} />
          </Show>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Bandeau header */}
        <div className="flex-shrink-0 bg-[#0F1728] border-b border-[#1E3A5F] px-6 py-2.5 text-center">
          <p className="text-[12px] font-semibold text-white tracking-[0.01em] mb-0.5">
            Complyo — Plateforme d&apos;audit et de planification de conformité Loi 25 &amp; ISO 27001
          </p>
          <p className="text-[11px] text-[#6B7A99]">
            Évaluez votre conformité, identifiez vos écarts et obtenez un plan d&apos;action optimisé selon votre budget.
          </p>
        </div>

        {/* Methodology bar */}
        <div className="flex-shrink-0 bg-[#F4F5F7] border-b border-[#E4E8EF] px-6 py-1.5 flex items-center justify-center gap-4 flex-wrap">
          <span className="text-[11px] text-[#6B7A99] font-medium">
            Méthodologie inspirée des standards reconnus en audit TI
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <a href="https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1" target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full no-underline hover:opacity-75 transition-opacity"
              style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
              Loi 25 — L.R.Q., c. P-39.1
            </a>
            <a href="https://www.iso.org/fr/standard/27001" target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full no-underline hover:opacity-75 transition-opacity"
              style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
              ISO 27001:2022
            </a>
            <a href="https://www.nist.gov/cyberframework" target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full no-underline hover:opacity-75 transition-opacity"
              style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}>
              NIST CSF v2.0
            </a>
            <a href="https://www.pmi.org/pmbok-guide-standards" target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full no-underline hover:opacity-75 transition-opacity"
              style={{ background: '#F5F3FF', color: '#6D28D9', border: '1px solid #DDD6FE' }}>
              PMI PMBOK
            </a>
          </div>
        </div>

        {/* Flow progress */}
        <div className="flex-shrink-0">
          <FlowProgress />
        </div>

        {/* Topbar */}
        <header className="h-10 flex-shrink-0 bg-white border-b border-[#E4E8EF] flex items-center px-6 justify-between">
          <div className="text-[11px] text-[#6B7A99]">
            {new Date().toLocaleDateString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <div className="text-[10px] text-[#6B7A99]">
            Connexion sécurisée HTTPS · Données hébergées sur Supabase (Canada)
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>

        {/* Security footer */}
        <footer className="flex-shrink-0 bg-white border-t border-[#E4E8EF] px-6 py-2">
          <div className="flex items-center gap-2 text-[10px] text-[#9CA3AF] flex-wrap">
            <span>Connexion sécurisée HTTPS</span>
            <span className="text-[#E4E8EF]">·</span>
            <span>Hébergement Canada/US (Supabase)</span>
            <span className="text-[#E4E8EF]">·</span>
            <span>Auth Clerk SOC 2</span>
            <span className="text-[#E4E8EF]">·</span>
            <Link href="/politique-confidentialite" className="text-[#6B7A99] underline hover:text-[#0057D9]">
              Politique de confidentialité
            </Link>
            <span className="text-[#E4E8EF]">·</span>
            <span>Loi 25 (L.R.Q., c. P-39.1)</span>
          </div>
        </footer>
      </div>
    </div>
    <CookieBanner />
    </>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OrgProvider>
      <DiagProvider>
        <SidebarBadgesProvider>
          <AppLayoutInner>{children}</AppLayoutInner>
        </SidebarBadgesProvider>
      </DiagProvider>
    </OrgProvider>
  )
}
