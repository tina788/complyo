# Documentation technique — Complyo

## Architecture

Complyo est une application Next.js 14 multi-tenant deployee sur Vercel.

### Stack technique

| Composant | Technologie | Role |
|-----------|------------|------|
| Frontend | Next.js 14 (App Router) | SSR + RSC |
| Langage | TypeScript | Type safety |
| CSS | Tailwind CSS 4 + shadcn/ui | Design system |
| Auth | Clerk | Authentification + organisations multi-tenant |
| Base de donnees | Supabase (PostgreSQL) | Persistance |
| ORM | Prisma 7 | Acces donnees type-safe |
| IA | Anthropic Claude API | Chat RAG + analyse des ecarts |
| Tests | Vitest | Tests unitaires |
| Deploiement | Vercel | Hosting + CI/CD |

### Structure du projet

```
src/
  app/
    (app)/              Pages protegees (requierent authentification)
      dashboard/        Tableau de bord avec KPIs
      diagnostic/       Questionnaire de maturite (10 questions)
      plan/             Plan de conformite avec filtres par phase
      couts/            Ventilation des couts interne/externe/absorbe
      ecarts/           Analyse des ecarts (generee par IA)
      preuves/          Gestion documentaire
      incidents/        Registre des incidents de confidentialite
      parametres/       Configuration de l'organisation
      clients/          Gestion multi-tenant (SaaS)
      resultats/        Resultats de conformite
    (auth)/             Pages d'authentification Clerk
    api/                API Routes
      diagnostic/       CRUD diagnostic
      gap-analysis/     Analyse des ecarts via Claude
      chat/             Chat RAG
      organisation/     CRUD organisation
      taches/           CRUD statuts de taches
      incidents/        CRUD incidents
      efvp/             CRUD evaluations vie privee
    onboarding/         Parcours d'inscription
  lib/
    calcul.ts           Moteur d'estimation parametrique (coeur)
    scores.ts           Calcul des facteurs d'ajustement sf/cf/mf
    loi25.ts            Referentiel des 35 taches Loi 25
    iso27001-controls.ts  40 controles ISO 27001 exclusifs
    planificateur.ts    Algorithme RCPSP (ordonnancement)
    prisma.ts           Client Prisma singleton
    permissions.ts      Controle d'acces par role
    exports.ts          Export CSV/JSON
    exportPDF.ts        Generation PDF
  components/
    GanttChart.tsx      Diagramme de Gantt interactif
    FrameworkSelector.tsx  Selecteur Loi 25 / ISO / les deux
    DashboardBudgetSimulator.tsx  Simulateur de budget
    FlowGuide.tsx       Guide de navigation contextuel
    ExportPDFButton.tsx Bouton d'export PDF
    ui/                 Composants shadcn/ui
  contexts/
    DiagContext.tsx      Etat du diagnostic
    OrgContext.tsx       Etat de l'organisation courante
    SidebarBadgesContext.tsx  Badges de navigation
  hooks/
    useFlow.ts          Hook de navigation par etapes
  __tests__/
    calcul.test.ts      44 tests unitaires (7 suites)
prisma/
  schema.prisma         9 modeles (voir docs/schema-description.md)
docs/
  schema-description.md Documentation du schema
  calcul-explique.md    Module de calcul commente
  methodologie.md       Resume de la methode d'estimation
```

## Variables d'environnement

Copier `.env.example` vers `.env.local` et remplir :

| Variable | Service | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk | Cle publique |
| `CLERK_SECRET_KEY` | Clerk | Cle secrete |
| `DATABASE_URL` | Supabase | URL de connexion PostgreSQL |
| `DIRECT_URL` | Supabase | URL directe (migrations) |
| `ANTHROPIC_API_KEY` | Anthropic | Cle API Claude |

## Commandes

```bash
npm install          # Installer les dependances
npm run dev          # Serveur de developpement (localhost:3000)
npm run build        # Build de production
npm test             # Lancer les tests (Vitest)
npm run test:coverage  # Tests avec rapport de couverture
npx prisma db push   # Synchroniser le schema avec la base
npx prisma studio    # Interface visuelle pour la base
```

## Deploiement

Le projet est deploye automatiquement sur Vercel a chaque push sur `main`.
URL de production : https://complyo.vercel.app
