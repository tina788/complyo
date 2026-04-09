import Link from 'next/link'

export default function ClientsPage() {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-light text-[#0F1728]">Mes clients</h1>
        <p className="text-[12px] text-[#6B7A99] mt-1">Mode cabinet — Gestion multi-organisations</p>
      </div>

      <div className="bg-[#F5F3FF] border border-[#DDD6FE] rounded-lg p-6 text-center mb-6">
        <div className="text-[10px] font-semibold text-[#7C3AED] uppercase tracking-wide mb-2">
          Fonctionnalité Pro — Phase 2
        </div>
        <h2 className="text-[15px] font-semibold text-[#0F1728] mb-2">
          Gérez plusieurs dossiers clients depuis un seul tableau de bord
        </h2>
        <p className="text-[12px] text-[#6B7A99] max-w-md mx-auto mb-4">
          Le mode cabinet vous permettra de créer et gérer des dossiers de conformité Loi 25
          distincts pour chacun de vos clients, avec accès partagé par dossier.
        </p>
        <div className="flex flex-col gap-2 text-left max-w-xs mx-auto mb-4">
          {[
            'Vue liste de tous vos clients',
            'Tableau de bord consolidé par client',
            'Rapports PDF individuels',
            'Partage sécurisé avec le client',
            'Facturation par dossier',
          ].map(f => (
            <div key={f} className="flex items-center gap-2 text-[11px] text-[#3D4F6B]">
              <span className="text-[#7C3AED]">✓</span>
              {f}
            </div>
          ))}
        </div>
        <div className="text-[10px] text-[#7C3AED] font-medium">
          Disponible prochainement — activez le mode cabinet dans{' '}
          <Link href="/parametres" className="underline hover:opacity-80">Paramètres</Link>
        </div>
      </div>

      <div className="text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4">
        Le mode cabinet est destiné aux cabinets-conseils, consultants indépendants et firmes accompagnant
        plusieurs organisations dans leur mise en conformité Loi 25.
      </div>
    </div>
  )
}
