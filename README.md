# Complyo — Plateforme SaaS de conformité Loi 25 & ISO 27001

## Description

Complyo est une plateforme SaaS multi-tenant développée dans le cadre d'un mémoire de maîtrise en informatique. Elle implémente une méthode d'estimation paramétrique pour quantifier les durées et coûts de mise en conformité à la Loi 25 (Québec) et à la norme ISO 27001:2022.

La méthode paramétrique s'appuie sur trois facteurs d'ajustement (taille organisationnelle, complexité TI, maturité) et un algorithme d'ordonnancement RCPSP+CPM pour générer un plan de projet optimisé avec chemin critique et gains de parallélisation.

## Stack technique

- **Next.js 16.2.2** (App Router) + TypeScript + Tailwind CSS v4
- **Clerk** — authentification multi-tenant (SSO email)
- **Supabase** (PostgreSQL) + **Prisma** (ORM, schéma versionné)
- **API Anthropic Claude** — analyse des écarts par IA
- **Pinecone + Voyage AI** — RAG vectoriel (optionnel)
- **Vercel** — déploiement et CI/CD

## Démo

[https://complyo.vercel.app](https://complyo.vercel.app)

## Installation locale

```bash
git clone https://github.com/[ton-compte]/complyo
cd complyo
npm install
cp .env.example .env.local
# Remplir les clés dans .env.local (voir commentaires dans le fichier)
npx prisma db push
npm run dev
```

L'application est disponible sur [http://localhost:3000](http://localhost:3000).

## Tests

```bash
npm test              # Vitest — 44 tests unitaires
npm run test:coverage # Rapport de couverture (v8)
```

> Les tests unitaires couvrent le moteur d'estimation paramétrique (`src/lib/calcul.ts`) :
> facteurs d'ajustement, formule de durée, sélection de mode, ordonnancement RCPSP.
> Couverture : 93 % des lignes.

## Structure du projet

```
src/
  app/                   # Pages Next.js (App Router)
    (app)/               # Routes protégées (authentifiées)
      dashboard/         # Tableau de bord — pilotage décisionnel
      diagnostic/        # Questionnaire de maturité (10 questions)
      resultats/         # Résultats du diagnostic et facteurs
      plan/              # Plan de conformité Gantt + RCPSP
      ecarts/            # Analyse des écarts par IA (Claude)
      couts/             # Détail des coûts par tâche
      incidents/         # Registre des incidents (Art. 3.5 Loi 25)
      sources/           # Assistant RAG (Pinecone + Voyage AI)
      parametres/        # Profil organisationnel + membres
    api/                 # API Routes (REST)
      diagnostic/        # GET + POST (versionnage des diagnostics)
      organisation/      # GET + PUT (profil multi-tenant)
      gap-analysis/      # POST (analyse IA des écarts)
      taches/            # GET + PATCH (suivi des tâches)
      incidents/         # GET + POST (registre incidents)
      chat/              # POST (assistant RAG conversationnel)
  lib/                   # Logique métier pure (sans dépendances Next.js)
    calcul.ts            # Moteur d'estimation paramétrique (RCPSP+CPM)
    scores.ts            # Score de maturité et facteurs PMI/PMBOK
    iso27001-controls.ts # 93 contrôles ISO 27001:2022 Annexe A
    loi25.ts             # 35 obligations Loi 25 (données de référence)
    planificateur.ts     # Algorithme RCPSP + CPM (ES/EF/LS/LF)
    exportPDF.ts         # Export PDF 8 pages (jsPDF)
  contexts/              # React Contexts (état global client)
    OrgContext.tsx        # Profil organisationnel multi-tenant
    DiagContext.tsx       # Réponses au diagnostic en cours
  components/            # Composants React réutilisables
  __tests__/             # Tests unitaires (Vitest)
prisma/
  schema.prisma          # Schéma de base de données PostgreSQL
docs/
  schema-description.md  # Description détaillée du schéma Prisma
  calcul-explique.md     # Module de calcul commenté en français
  methodologie.md        # Résumé de la méthode d'estimation
  README-technique.md    # Documentation technique complète
```

## Variables d'environnement

Copier `.env.example` vers `.env.local` et remplir les valeurs. Voir les commentaires dans `.env.example` pour les sources de chaque clé.

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clé publique Clerk (dashboard.clerk.com) |
| `CLERK_SECRET_KEY` | Clé secrète Clerk |
| `DATABASE_URL` | URL PostgreSQL avec pgBouncer (Supabase) |
| `DIRECT_URL` | URL directe PostgreSQL (migrations Prisma) |
| `NEXT_PUBLIC_SUPABASE_URL` | URL de votre projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anonyme Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service Supabase (côté serveur) |
| `ANTHROPIC_API_KEY` | Clé API Anthropic (analyse des écarts) |
| `PINECONE_API_KEY` | Clé API Pinecone (RAG, optionnel) |
| `VOYAGE_API_KEY` | Clé API Voyage AI (embeddings, optionnel) |

## Méthodologie

Voir le document de méthodologie joint (`Methodologie_Complyo_v3.docx`) pour les sources, calculs et justifications de la méthode d'estimation paramétrique, incluant :

- Calibration des taux horaires (CNESST, Robert Half 2024)
- Validation des facteurs d'ajustement (PMI PMBOK 7e éd.)
- Comparaison avec la méthode COCOMO II
- Évaluation de la précision (±15–20 % selon maturité)

## Mémoire

Ce projet accompagne le mémoire de maîtrise :

> **"Conception et développement d'une plateforme SaaS d'estimation paramétrique pour la conformité réglementaire"**
> Université du Québec — Maîtrise en informatique — 2026

## Licence

Code source soumis dans le cadre d'un mémoire académique. Tous droits réservés.
