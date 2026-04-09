import Link from 'next/link'

export default function PolitiqueConfidentialite() {
  return (
    <div className="min-h-screen bg-[#FAFBFC] py-12 px-6">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <div className="text-[11px] font-semibold text-[#0057D9] uppercase tracking-widest mb-1">
            Complyo
          </div>
          <h1 className="text-2xl font-light text-[#0F1728]">Politique de confidentialité</h1>
          <p className="text-[12px] text-[#6B7A99] mt-1">
            Dernière mise à jour : 1er avril 2026 · Conforme à la Loi 25 (L.R.Q., c. P-39.1) Art. 8 et Art. 13
          </p>
        </div>

        <div className="bg-white border border-[#E4E8EF] rounded-lg divide-y divide-[#E4E8EF]">
          {/* 1 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">1. Données collectées</h2>
            <p className="text-[12px] text-[#3D4F6B] leading-relaxed mb-2">
              Dans le cadre de l&apos;utilisation de la plateforme Complyo, nous collectons les renseignements personnels suivants :
            </p>
            <ul className="space-y-1.5 text-[12px] text-[#3D4F6B]">
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Identité et authentification</strong> : nom, adresse courriel et identifiant de connexion via Clerk (fournisseur d&apos;authentification tiers)</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Profil organisationnel</strong> : nom de l&apos;organisation, secteur d&apos;activité, taille, budget de conformité, délai cible, ressources internes disponibles</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Données de diagnostic</strong> : réponses aux 10 questions de maturité Loi 25, scores calculés, historique des versions</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Registres documentaires</strong> : statut des tâches de conformité, registre des incidents déclarés, ÉFVP réalisées</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Historique de conversation</strong> : échanges avec l&apos;assistant IA de conformité</span></li>
            </ul>
          </div>

          {/* 2 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">2. Utilisation des données</h2>
            <p className="text-[12px] text-[#3D4F6B] leading-relaxed mb-2">
              Vos données sont utilisées exclusivement aux fins suivantes :
            </p>
            <ul className="space-y-1.5 text-[12px] text-[#3D4F6B]">
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span>Calcul du score de maturité et du plan de remédiation Loi 25 personnalisé</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span>Génération des analyses d&apos;écarts de conformité via intelligence artificielle (Claude, Anthropic)</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span>Production de rapports et exports PDF à usage interne de votre organisation</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span>Suivi de la progression et historique des versions de votre programme de conformité</span></li>
            </ul>
            <p className="text-[12px] text-[#6B7A99] mt-3 italic">
              Nous ne vendons pas, ne partageons pas, ni ne commercialisons vos données auprès de tiers.
            </p>
          </div>

          {/* 3 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">3. Durée de conservation</h2>
            <div className="text-[12px] text-[#3D4F6B] space-y-2">
              <p>Les données sont conservées aussi longtemps que votre compte est actif sur la plateforme.</p>
              <p>Les registres d&apos;incidents sont conservés conformément à l&apos;Art. 3.5 de la Loi 25 — minimum 5 ans.</p>
              <p>Suite à la désactivation de votre compte, les données sont supprimées dans un délai de 30 jours, sauf obligation légale de conservation plus longue.</p>
            </div>
          </div>

          {/* 4 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">4. Hébergement et sécurité</h2>
            <ul className="space-y-1.5 text-[12px] text-[#3D4F6B]">
              <li className="flex gap-2"><span className="text-[#1A7F5A] flex-shrink-0">✓</span><span><strong>Base de données</strong> : Supabase (PostgreSQL) — serveurs hébergés au Canada (région us-east-1)</span></li>
              <li className="flex gap-2"><span className="text-[#1A7F5A] flex-shrink-0">✓</span><span><strong>Authentification</strong> : Clerk — chiffrement des mots de passe, authentification multi-facteurs disponible</span></li>
              <li className="flex gap-2"><span className="text-[#1A7F5A] flex-shrink-0">✓</span><span><strong>Transmission</strong> : Connexion HTTPS/TLS — toutes les communications sont chiffrées en transit</span></li>
              <li className="flex gap-2"><span className="text-[#1A7F5A] flex-shrink-0">✓</span><span><strong>Isolation multi-tenant</strong> : chaque organisation dispose d&apos;un espace de données isolé, accessible uniquement par ses membres autorisés</span></li>
            </ul>
          </div>

          {/* 5 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">5. Vos droits — Loi 25 Art. 27</h2>
            <p className="text-[12px] text-[#3D4F6B] leading-relaxed mb-3">
              Conformément à la Loi 25 (L.R.Q., c. P-39.1), vous disposez des droits suivants :
            </p>
            <ul className="space-y-1.5 text-[12px] text-[#3D4F6B]">
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Droit d&apos;accès</strong> : obtenir copie de vos renseignements personnels détenus</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Droit de rectification</strong> : corriger toute information inexacte vous concernant</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Droit à l&apos;effacement</strong> : demander la suppression de vos données (sous réserve des obligations légales de conservation)</span></li>
              <li className="flex gap-2"><span className="text-[#0057D9] flex-shrink-0">—</span><span><strong>Droit à la portabilité</strong> : recevoir vos données dans un format structuré et lisible par machine</span></li>
            </ul>
            <p className="text-[12px] text-[#3D4F6B] mt-3">
              Pour exercer vos droits, contactez notre responsable PRP à :{' '}
              <a href="mailto:prp@conformite-loi25.ca" className="text-[#0057D9] hover:underline">
                prp@conformite-loi25.ca
              </a>
            </p>
          </div>

          {/* 6 */}
          <div className="p-6">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-3">6. Intelligence artificielle</h2>
            <p className="text-[12px] text-[#3D4F6B] leading-relaxed">
              La plateforme utilise l&apos;API Claude d&apos;Anthropic pour générer des analyses de conformité. Les données transmises à l&apos;API incluent le profil organisationnel anonymisé et les résultats du diagnostic. Ces données sont soumises à la politique de confidentialité d&apos;Anthropic et ne sont pas utilisées pour entraîner des modèles.
            </p>
          </div>

          {/* Contact */}
          <div className="p-6 bg-[#F8F9FC]">
            <h2 className="text-[13px] font-semibold text-[#0F1728] mb-2">Contact — Responsable PRP</h2>
            <p className="text-[12px] text-[#3D4F6B]">
              Pour toute question relative à cette politique ou pour exercer vos droits :
            </p>
            <p className="text-[12px] mt-1">
              <a href="mailto:prp@conformite-loi25.ca" className="text-[#0057D9] hover:underline">
                prp@conformite-loi25.ca
              </a>
            </p>
          </div>
        </div>

        <div className="mt-6 text-[10px] text-[#6B7A99] text-center">
          <Link href="/dashboard" className="text-[#0057D9] hover:underline">← Retour à la plateforme</Link>
          {' · '}
          Conforme à la Loi 25 (L.R.Q., c. P-39.1) · Art. 8 et Art. 13 · Sources au 1er avril 2026
        </div>
      </div>
    </div>
  )
}
