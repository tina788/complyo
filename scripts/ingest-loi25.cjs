/**
 * Script d'ingestion RAG v2
 * Crée l'index Pinecone loi25-conformite et y insère la base documentaire Loi 25
 * Usage : node scripts/ingest-loi25.mjs
 */

const { Pinecone } = require("@pinecone-database/pinecone");
const { VoyageAIClient } = require("voyageai");
const { config } = require("dotenv");

config({ path: '.env.local' })

const PINECONE_API_KEY = process.env.PINECONE_API_KEY
const VOYAGE_API_KEY = process.env.VOYAGE_API_KEY
const INDEX_NAME = process.env.PINECONE_INDEX || 'loi25-conformite'
const DIMENSION = 512
const MODEL = 'voyage-3-lite'

// ════════════════════════════════════════════════════════════════
// BASE DOCUMENTAIRE LOI 25 — Textes légaux + CAI + ISO
// Chaque chunk = un article ou une section de norme
// ════════════════════════════════════════════════════════════════
const DOCUMENTS = [
  // ── LOI 25 — Articles fondamentaux ──────────────────────────
  {
    id: 'loi25-art3-1',
    source: 'Loi 25 — Art. 3.1',
    category: 'obligation-legale',
    text: `Article 3.1 — Responsable de la protection des renseignements personnels.
Toute personne qui exploite une entreprise doit désigner une personne responsable de la protection des renseignements personnels. Le nom et les coordonnées de cette personne doivent être publiés de façon à ce que toute personne puisse les connaître. Le dirigeant le plus haut placé est d'office responsable de la protection des renseignements personnels.
Obligation légale en vigueur depuis le 22 septembre 2022 (Phase 1).
Amende en cas de non-conformité : jusqu'à 25 000 000 $ ou 4 % du CA mondial (Art. 93).
Action requise : nommer le responsable PRP, publier son nom et courriel sur le site web.`,
  },
  {
    id: 'loi25-art3-5',
    source: 'Loi 25 — Art. 3.5',
    category: 'obligation-legale',
    text: `Article 3.5 — Incidents de confidentialité.
Toute entreprise qui a des motifs de croire qu'est survenu un incident de confidentialité impliquant des renseignements personnels qu'elle détient doit prendre les mesures raisonnables pour diminuer les risques qu'un préjudice soit causé et aviser la Commission d'accès à l'information avec diligence, dans les meilleurs délais. Un registre des incidents doit être tenu pendant au moins 5 ans.
IMPORTANT : La loi dit "dans les meilleurs délais" — elle ne fixe PAS de délai de 72 heures. Le délai de 72 heures est une bonne pratique par analogie avec le RGPD européen, non inscrite dans le texte de la Loi 25.
Les personnes concernées doivent également être avisées si l'incident présente un risque sérieux de préjudice.
Soumission à la CAI : formulaire.cai.gouv.qc.ca ou formulaire@cai.gouv.qc.ca`,
  },
  {
    id: 'loi25-art4',
    source: 'Loi 25 — Art. 4',
    category: 'obligation-legale',
    text: `Article 4 — Mesures de sécurité.
La personne qui exploite une entreprise doit prendre les mesures de sécurité propres à assurer la protection des renseignements personnels collectés, utilisés, communiqués, conservés ou détruits et qui sont raisonnables compte tenu notamment de leur sensibilité, de la finalité de leur utilisation, de leur quantité, de leur répartition et de leur support.
Les mesures de sécurité doivent être documentées. Cela inclut : chiffrement, contrôle d'accès (IAM), journalisation des accès, sauvegardes, tests de pénétration annuels.
Obligation légale en vigueur depuis le 22 septembre 2022.`,
  },
  {
    id: 'loi25-art8',
    source: 'Loi 25 — Art. 8',
    category: 'obligation-legale',
    text: `Article 8 — Consentement.
Toute personne qui recueille des renseignements personnels doit informer la personne concernée : de l'objet du dossier, de l'utilisation qui sera faite des renseignements, des catégories de personnes qui y auront accès au sein de l'entreprise et hors de celle-ci, des droits d'accès et de rectification, de la durée de conservation.
Le consentement doit être manifeste, libre, éclairé et donné à des fins spécifiques. Le consentement implicite n'est pas suffisant pour les données sensibles.
Obligation légale en vigueur depuis le 22 septembre 2023 (Phase 2).`,
  },
  {
    id: 'loi25-art13',
    source: 'Loi 25 — Art. 13',
    category: 'obligation-legale',
    text: `Article 13 — Politiques et pratiques de gouvernance.
Toute entreprise doit avoir des politiques et des pratiques encadrant sa gouvernance à l'égard des renseignements personnels. Ces politiques doivent préciser : les règles applicables à la conservation et à la destruction des renseignements, les rôles et les responsabilités des membres du personnel tout au long du cycle de vie des renseignements personnels, les processus de traitement des plaintes.
Ces politiques doivent être publiées sur le site web de l'entreprise.
Obligation légale en vigueur depuis le 22 septembre 2022.`,
  },
  {
    id: 'loi25-art17',
    source: 'Loi 25 — Art. 17',
    category: 'obligation-legale',
    text: `Article 17 — Communication de renseignements personnels hors Québec.
Avant de communiquer des renseignements personnels à l'extérieur du Québec ou de confier à une personne à l'extérieur du Québec la tâche de les détenir, les utiliser ou les communiquer, l'entreprise doit effectuer une évaluation des facteurs relatifs à la vie privée (EFVP) et s'assurer que les renseignements bénéficieront d'une protection adéquate, notamment en tenant compte des principes de protection généralement reconnus et du cadre juridique applicable dans l'État étranger.
Un accord écrit doit être conclu avec le destinataire. Applicable depuis septembre 2023.`,
  },
  {
    id: 'loi25-art18-3',
    source: 'Loi 25 — Art. 18.3',
    category: 'obligation-legale',
    text: `Article 18.3 — Contrats avec les sous-traitants et tiers.
Lorsqu'une personne confie à un tiers la tâche de recueillir, d'utiliser, de communiquer ou de conserver des renseignements personnels pour son compte, elle doit s'assurer, par contrat, que le tiers offre des garanties de protection adéquates. Le contrat doit prévoir notamment les mesures de sécurité, les fins pour lesquelles les renseignements peuvent être utilisés, les obligations de confidentialité des employés du tiers.
Ces clauses contractuelles sont communément appelées Data Processing Agreement (DPA) ou accord de traitement de données.
Obligation légale en vigueur depuis septembre 2023.`,
  },
  {
    id: 'loi25-art63-1',
    source: 'Loi 25 — Art. 63.1',
    category: 'obligation-legale',
    text: `Article 63.1 — Évaluation des facteurs relatifs à la vie privée (EFVP).
Toute personne qui exploite une entreprise et qui acquiert, développe ou refonte substantiellement un système d'information ou de prestation électronique de services impliquant la collecte, l'utilisation, la communication ou la conservation de renseignements personnels doit effectuer une évaluation des facteurs relatifs à la vie privée préalablement à la mise en service du système ou au lancement du projet.
L'EFVP doit être réalisée par une personne indépendante du projet. Elle doit identifier les risques pour la vie privée et proposer des mesures d'atténuation.
Obligation légale en vigueur depuis le 22 septembre 2023.`,
  },
  {
    id: 'loi25-art73-1',
    source: 'Loi 25 — Art. 73.1',
    category: 'obligation-legale',
    text: `Article 73.1 — Inventaire des renseignements personnels.
L'entreprise doit tenir un inventaire des renseignements personnels qu'elle détient, incluant : leur nature (catégorie), la finalité de leur collecte, leur localisation (systèmes, serveurs, pays), la durée de conservation prévue, les tiers qui y ont accès.
Cet inventaire doit être maintenu à jour. Il sert de base à l'identification des risques et à la réalisation des EFVP.
Obligation légale en vigueur depuis le 22 septembre 2023.`,
  },
  {
    id: 'loi25-art93',
    source: 'Loi 25 — Art. 93',
    category: 'amendes',
    text: `Article 93 — Amendes et sanctions administratives pécuniaires.
Les infractions à la Loi 25 exposent à des amendes administratives pécuniaires :
- Personne physique : de 10 000 $ à 100 000 $ selon la gravité
- Organisation (entreprise) : jusqu'à 25 000 000 $ ou 4 % du chiffre d'affaires mondial de l'exercice précédent (le plus élevé des deux montants)

Infractions les plus graves (amendes maximales) :
- Collecte de renseignements personnels sans consentement valide
- Défaut de réaliser une EFVP obligatoire
- Communication non autorisée à un tiers
- Non-respect répété des obligations de sécurité

La Commission d'accès à l'information (CAI) peut également émettre des ordonnances de correction.`,
  },
  // ── PHASES D'ENTRÉE EN VIGUEUR ────────────────────────────
  {
    id: 'loi25-phases',
    source: 'Loi 25 — Calendrier',
    category: 'calendrier',
    text: `Calendrier d'entrée en vigueur de la Loi 25 :

Phase 1 — 22 septembre 2022 :
- Désignation et publication du responsable PRP (Art. 3.1)
- Gestion des incidents de confidentialité + registre (Art. 3.5)
- Politiques de gouvernance documentées (Art. 13)
- Mesures de sécurité raisonnables (Art. 4)

Phase 2 — 22 septembre 2023 :
- Droits des individus : accès, rectification, portabilité (Art. 27 à 40)
- Consentement manifeste, libre, éclairé (Art. 8)
- Évaluation des facteurs relatifs à la vie privée — EFVP (Art. 63.1)
- Transferts hors Québec — accord et EFVP requis (Art. 17)
- Inventaire des renseignements personnels (Art. 73.1)
- Contrats avec les tiers (Art. 18.3)

Phase 3 — 22 septembre 2024 :
- Destruction sécurisée des renseignements (Art. 23)
- Portabilité des données sur demande
- Encadrement des technologies de profilage et de profilage automatisé`,
  },
  // ── DIRECTIVES CAI ────────────────────────────────────────
  {
    id: 'cai-prp',
    source: 'CAI Québec — Directives PRP',
    category: 'bonne-pratique-cai',
    text: `CAI Québec — Directives sur le responsable de la protection des renseignements personnels (PRP) :
Le PRP doit avoir l'autorité et les ressources nécessaires pour remplir son mandat. Ses responsabilités incluent :
- Mettre en place des politiques et pratiques de gouvernance
- Traiter les demandes d'accès et les plaintes
- Superviser la réalisation des EFVP
- Former et sensibiliser le personnel
- Déclarer les incidents à la CAI

La CAI recommande que le PRP soit un membre de la haute direction. La publication doit être visible sur le site web (page d'accueil ou politique de confidentialité).`,
  },
  {
    id: 'cai-incidents-72h',
    source: 'CAI Québec — Incidents',
    category: 'bonne-pratique-cai',
    text: `CAI Québec — Gestion des incidents de confidentialité :
La loi exige d'aviser la CAI "avec diligence, dans les meilleurs délais". La CAI n'a pas fixé de délai précis dans ses lignes directrices publiées.

Bonne pratique professionnelle : 72 heures par analogie avec le RGPD européen (Art. 33 RGPD), mais ce délai N'EST PAS inscrit dans la Loi 25.

Le registre des incidents doit contenir : date de découverte, nature de l'incident, nombre de personnes touchées, risques de préjudice, mesures prises, personnes avisées, date de notification à la CAI.

Critères pour aviser les personnes concernées : risque sérieux de préjudice (préjudice physique, psychologique, financier, atteinte à la réputation, perte d'emploi, discrimination).`,
  },
  {
    id: 'cai-efvp-guide',
    source: 'CAI Québec — Guide EFVP',
    category: 'bonne-pratique-cai',
    text: `CAI Québec — Guide de réalisation d'une EFVP :
Une EFVP doit couvrir : identification des renseignements personnels impliqués, analyse des flux de données, identification des risques pour la vie privée, mesures d'atténuation proposées, résidu de risque accepté, approbation par le responsable PRP.

Projets déclenchant obligatoirement une EFVP (Art. 63.1) :
- Acquisition d'un nouveau système d'information impliquant des RP
- Développement d'une application mobile collectant des données personnelles
- Refonte substantielle d'un système existant
- Tout projet impliquant de l'intelligence artificielle ou du profilage

L'EFVP doit être conservée et présentée à la CAI sur demande. Elle doit être réalisée par une personne indépendante du projet.`,
  },
  // ── ISO 27001:2022 ─────────────────────────────────────────
  {
    id: 'iso27001-overview',
    source: 'ISO 27001:2022',
    category: 'cadre-iso-nist',
    text: `ISO 27001:2022 — Système de management de la sécurité de l'information (SMSI) :
ISO 27001 est la norme internationale de référence pour la gestion de la sécurité de l'information. Elle n'est pas obligatoire en vertu de la Loi 25, mais constitue le standard reconnu pour démontrer des mesures de sécurité adéquates (Art. 4 Loi 25).

Contrôles clés ISO 27001:2022 pertinents pour la Loi 25 :
- A.5.1 : Politiques de sécurité de l'information
- A.5.9 : Inventaire des actifs informationnels (correspond à Art. 73.1)
- A.5.12 : Classification des informations
- A.5.33 : Protection des enregistrements
- A.5.34 : Vie privée et protection des renseignements personnels
- A.6.1 : Vérification des antécédents
- A.6.3 : Formation et sensibilisation (correspond à Art. 4)
- A.7 : Contrôles d'accès physiques
- A.8.2 : Droits d'accès privilégiés (IAM)
- A.8.15 : Journalisation
- A.8.24 : Chiffrement

Clause 9.2 : Audits internes annuels obligatoires pour les organisations certifiées ISO 27001.`,
  },
  {
    id: 'nist-csf',
    source: 'NIST CSF v2.0',
    category: 'cadre-iso-nist',
    text: `NIST Cybersecurity Framework (CSF) v2.0 — Fonctions principales :
Le NIST CSF est un cadre volontaire américain largement adopté au Québec pour la gestion des risques cybernétiques. Il complète les exigences de la Loi 25.

6 fonctions du NIST CSF v2.0 :
1. GOVERN : Gouvernance de la cybersécurité, politiques, rôles et responsabilités
2. IDENTIFY : Inventaire des actifs, évaluation des risques (correspond à Art. 73.1 Loi 25)
3. PROTECT : Contrôles d'accès, formation, maintenance, chiffrement
4. DETECT : Surveillance continue, journalisation, détection des anomalies
5. RESPOND : Plan de réponse aux incidents, communication (correspond à Art. 3.5 Loi 25)
6. RECOVER : Plan de continuité des activités (PCA/PRA), restauration

Le NIST CSF est recommandé par la CAI comme référence pour les mesures de sécurité techniques.`,
  },
  // ── RECOMMANDATIONS PRATIQUES ──────────────────────────────
  {
    id: 'pratique-politique-confidentialite',
    source: 'Bonne pratique — Politique de confidentialité',
    category: 'bonne-pratique',
    text: `Politique de confidentialité conforme à la Loi 25 — éléments obligatoires (Art. 13) :
1. Identification du responsable PRP (nom, titre, coordonnées)
2. Types de renseignements collectés et finalités
3. Bases juridiques de la collecte et du traitement
4. Durées de conservation par catégorie de données
5. Tiers avec qui les données sont partagées
6. Transferts hors Québec et mesures de protection
7. Droits des personnes (accès, rectification, suppression, portabilité)
8. Procédure pour exercer ses droits (délai de réponse recommandé : 30 jours)
9. Procédure de plainte auprès de la CAI
10. Mécanismes de consentement et de retrait du consentement
11. Cookies et technologies de suivi (si applicable)
12. Date de dernière mise à jour

La politique doit être accessible depuis la page d'accueil du site web.`,
  },
  {
    id: 'pratique-formation',
    source: 'Bonne pratique — Formation',
    category: 'bonne-pratique',
    text: `Formation des employés sur la protection des renseignements personnels — Loi 25 :
La CAI recommande une formation annuelle pour tous les employés qui traitent des renseignements personnels.

Contenu recommandé de la formation :
- Obligations légales de base (Loi 25 résumée)
- Identification des renseignements personnels
- Règles de collecte et de consentement
- Procédure de signalement d'un incident de confidentialité
- Règles de partage avec des tiers
- Destruction sécurisée des données
- Gestion des demandes d'accès

Attestation de formation signée recommandée pour chaque employé.
Fréquence : formation initiale à l'embauche + rappel annuel.`,
  },
  {
    id: 'pratique-contrats-tiers',
    source: 'Bonne pratique — Contrats tiers (DPA)',
    category: 'bonne-pratique',
    text: `Contrats avec les fournisseurs traitant des renseignements personnels (Art. 18.3) :
Un Data Processing Agreement (DPA) ou clause de protection de données est obligatoire avec tout tiers qui traite des renseignements personnels pour votre compte.

Exemples de tiers nécessitant un DPA :
- Fournisseurs SaaS (CRM, ERP, marketing automation)
- Services cloud (AWS, Google Cloud, Microsoft Azure, hébergeurs)
- Prestataires RH, comptables, avocats traitant des données personnelles
- Agences marketing ayant accès à des listes de clients
- Services de paiement

Clauses obligatoires dans un DPA (Art. 18.3) :
1. Finalités autorisées du traitement
2. Mesures de sécurité requises
3. Sous-traitants autorisés
4. Localisation des données (pays)
5. Durée de conservation et destruction à la fin du contrat
6. Procédure de notification d'incidents
7. Droit d'audit du responsable du traitement`,
  },
  {
    id: 'pratique-droits-individus',
    source: 'Bonne pratique — Droits des individus',
    category: 'bonne-pratique',
    text: `Droits des individus en vertu de la Loi 25 (Art. 27 à 40) :
Depuis septembre 2023, les individus ont les droits suivants :

1. Droit d'accès : obtenir copie des renseignements détenus. Délai : 30 jours.
2. Droit de rectification : corriger des informations inexactes ou incomplètes.
3. Droit de suppression (effacement) : faire effacer les données si elles ne sont plus nécessaires aux fins de leur collecte.
4. Droit de portabilité : recevoir ses données dans un format technologique couramment utilisé (depuis sept. 2024 pour les systèmes automatisés).
5. Droit de désindexation : faire cesser la diffusion ou déréférencer une information.
6. Droit de refus de profilage (depuis sept. 2024) : s'opposer à l'utilisation de ses données à des fins de profilage.

L'entreprise doit avoir un processus documenté pour traiter ces demandes.`,
  },
]

async function main() {
  console.log('🔧 Initialisation Pinecone + Voyage AI...')

  const pc = new Pinecone({ apiKey: PINECONE_API_KEY })
  const voyage = new VoyageAIClient({ apiKey: VOYAGE_API_KEY })

  // 1. Créer l'index si inexistant
  const existing = await pc.listIndexes()
  const indexNames = (existing.indexes || []).map(i => i.name)

  if (!indexNames.includes(INDEX_NAME)) {
    console.log(`📦 Création de l'index "${INDEX_NAME}" (dim=${DIMENSION}, metric=cosine)...`)
    await pc.createIndex({
      name: INDEX_NAME,
      dimension: DIMENSION,
      metric: 'cosine',
      spec: { serverless: { cloud: 'aws', region: 'us-east-1' } },
    })
    // Attendre que l'index soit prêt
    console.log('⏳ Attente initialisation index (30s)...')
    await new Promise(r => setTimeout(r, 30000))
  } else {
    console.log(`✅ Index "${INDEX_NAME}" existe déjà`)
  }

  const index = pc.index(INDEX_NAME)

  // 2. Générer les embeddings — 1 doc à la fois (rate limit 3 RPM Voyage AI)
  console.log(`\n🧠 Génération de ${DOCUMENTS.length} embeddings avec ${MODEL} (3 RPM — ~22s/doc)...`)
  const DELAY_MS = 22000 // 22s entre chaque requête pour respecter 3 RPM
  const vectors = []

  for (let i = 0; i < DOCUMENTS.length; i++) {
    const doc = DOCUMENTS[i]
    if (i > 0) await new Promise(r => setTimeout(r, DELAY_MS))

    const resp = await voyage.embed({
      input: [doc.text],
      model: MODEL,
      inputType: 'document',
    })

    vectors.push({
      id: doc.id,
      values: resp.data[0].embedding,
      metadata: {
        source: doc.source,
        category: doc.category,
        text: doc.text.slice(0, 1000),
      },
    })

    console.log(`  [${i + 1}/${DOCUMENTS.length}] ${doc.id}`)
  }

  // 3. Upsert dans Pinecone (v7 API : { records: [...] })
  console.log('\n📤 Upsert dans Pinecone...')
  await index.upsert({ records: vectors })

  // 4. Vérifier
  const stats = await index.describeIndexStats()
  console.log(`\n✅ Ingestion terminée !`)
  console.log(`   Index : ${INDEX_NAME}`)
  console.log(`   Vecteurs : ${stats.totalRecordCount}`)
  console.log(`   Dimension : ${DIMENSION}`)
  console.log('\n🚀 Le RAG v2 est prêt. Redéployez l\'app pour activer.')
}

main().catch(e => { console.error('❌', e.message); process.exit(1) })
