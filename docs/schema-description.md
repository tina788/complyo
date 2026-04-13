# Schéma de base de données — Complyo

> Généré depuis `prisma/schema.prisma` — Base PostgreSQL via Supabase

## Vue d'ensemble

Le schéma implémente une architecture **multi-tenant** où chaque organisation (tenant) est isolée par son identifiant Clerk (`clerkOrgId`). Toutes les entités référencent l'organisation via une clé étrangère `orgId`.

---

## Modèles

### Organisation

Entité racine du tenant. Créée lors de l'onboarding.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `clerkOrgId` | `String` (unique) | ID Clerk — orgId ou userId en repli |
| `nom` | `String` | Nom de l'organisation |
| `secteur` | `String?` | Secteur d'activité |
| `employes` | `String?` | Tranche d'effectif (ex. `'51-250'`) |
| `itComplexite` | `String?` | Complexité TI (`simple`, `modere`, `complexe`, `critique`) |
| `transferts` | `String?` | Portée des transferts (`non`, `canada`, `usa`, `international`) |
| `caAnnuel` | `Int?` | Chiffre d'affaires annuel (CAD) |
| `budget` | `Int?` | Budget conformité disponible (CAD) |
| `delaiMois` | `Int?` | Délai maximum acceptable (mois) |
| `employesDispos` | `Int?` | Nombre d'employés disponibles pour le projet |
| `hasJuriste` | `Boolean` | Juriste interne disponible |
| `hasTI` | `Boolean` | Équipe TI interne disponible |
| `hasRH` | `Boolean` | Responsable RH interne disponible |
| `hasCompliance` | `Boolean` | Responsable Compliance disponible |
| `hasDirection` | `Boolean` | Direction générale impliquée |

**Relations :** 1 Organisation → N Membre, Diagnostic, TacheStatut, Incident, EFVP, ChatMessage, GapAnalyse, FrameworkOrg

---

### FrameworkOrg

Frameworks de conformité actifs pour une organisation.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `framework` | `String` | `'loi25'` \| `'iso27001'` \| `'les_deux'` |
| `actif` | `Boolean` | Framework actuellement actif |
| `activatedAt` | `DateTime` | Date d'activation |

**Contrainte unique :** `[orgId, framework]` — une organisation ne peut activer chaque framework qu'une seule fois.

---

### Membre

Utilisateurs membres d'une organisation avec contrôle d'accès par rôle (RBAC).

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `clerkUserId` | `String` | ID utilisateur Clerk |
| `orgId` | `String` | Référence Organisation |
| `role` | `RoleType` | Rôle RBAC (voir enum ci-dessous) |
| `nom` | `String?` | Nom affiché |
| `email` | `String?` | Adresse email |

**Enum RoleType :** `OWNER`, `ADMIN`, `JURIDIQUE`, `IT`, `RH`, `VIEWER`

---

### Diagnostic

Diagnostic de maturité organisationnelle avec versionnage.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `version` | `Int` | Numéro de version incrémental (commence à 1) |
| `score` | `Int` | Score de maturité global (0–100) |
| `reponses` | `Json` | Tableau de 10 réponses `(0\|5\|10\|null)[]` |
| `mfacteur` | `Float` | Facteur de maturité (`0.7`, `1.0` ou `1.5`) |
| `notes` | `String?` | Notes libres du diagnostiqueur |
| `createdBy` | `String` | ID Clerk de l'auteur |

**Versionnage :** chaque soumission crée une nouvelle ligne (jamais d'UPDATE). La version la plus récente est sélectionnée via `orderBy: { version: 'desc' }`.

---

### TacheStatut

Suivi de l'état de chaque tâche de conformité par organisation.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `tacheId` | `Int` | ID de la tâche (référentiel `loi25.ts` ou `iso27001-controls.ts`) |
| `statut` | `StatutTache` | État courant |
| `responsable` | `String?` | Nom du responsable |
| `dateEcheance` | `DateTime?` | Date d'échéance cible |
| `dateComplete` | `DateTime?` | Date de complétion effective |
| `note` | `String?` | Note de suivi |
| `preuve` | `String?` | Référence à la pièce justificative |
| `framework` | `String[]` | Frameworks concernés (`["loi25"]`, `["iso27001"]`, etc.) |

**Enum StatutTache :** `A_FAIRE`, `EN_COURS`, `COMPLETE`, `NON_APPLICABLE`

**Contrainte unique :** `[orgId, tacheId]` — une seule ligne par tâche par organisation.

**Relation :** 1 TacheStatut → N TacheHistorique (audit trail)

---

### TacheHistorique

Journal d'audit des changements de statut de tâche.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `tacheStatId` | `String` | Référence TacheStatut |
| `ancien` | `StatutTache` | Statut avant la modification |
| `nouveau` | `StatutTache` | Statut après la modification |
| `changedBy` | `String` | ID Clerk de l'auteur du changement |
| `changedAt` | `DateTime` | Horodatage de la modification |
| `note` | `String?` | Justification du changement |

---

### Incident

Registre des incidents de confidentialité (Art. 3.5 Loi 25 — obligation de notification).

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `dateDecouverte` | `DateTime` | Date de découverte de l'incident |
| `dateIncident` | `DateTime?` | Date de survenance estimée |
| `nature` | `String[]` | Nature(s) de l'incident |
| `description` | `String` | Description détaillée |
| `niveauRisque` | `String` | `'faible'` \| `'modere'` \| `'eleve'` |
| `caiNotifiee` | `Boolean` | Commission d'accès à l'information notifiée |
| `dateCaiNotif` | `DateTime?` | Date de notification à la CAI |
| `personnesAvisees` | `Boolean` | Personnes concernées avisées |
| `statut` | `String` | `'ouvert'` \| `'ferme'` |

---

### EFVP

Évaluation des Facteurs relatifs à la Vie Privée (Art. 3.3 Loi 25).

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `projet` | `String` | Nom du projet évalué |
| `risquesIdentifies` | `String?` | Risques identifiés (texte libre) |
| `mesuresAttenuation` | `String?` | Mesures d'atténuation retenues |
| `residuRisque` | `String` | Risque résiduel (`faible`, `modere`, `eleve`) |
| `approbationPRP` | `Boolean` | Approuvé par le Responsable de la protection des renseignements personnels |
| `statut` | `String` | `'en_cours'` \| `'approuvee'` \| `'rejetee'` |

---

### GapAnalyse

Résultats de l'analyse des écarts générée par l'IA (Claude).

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation |
| `scoreAuMoment` | `Int` | Score de maturité au moment de l'analyse |
| `contenu` | `String` | Analyse Markdown générée par Claude |
| `diagnosticId` | `String?` | Référence au Diagnostic source (optionnel) |

---

### ChatMessage

Historique de la conversation avec l'assistant RAG.

| Champ | Type | Description |
|-------|------|-------------|
| `id` | `String` (cuid) | Identifiant interne |
| `orgId` | `String` | Référence Organisation (isolation multi-tenant) |
| `role` | `String` | `'user'` \| `'assistant'` |
| `content` | `String` | Contenu du message |
| `sources` | `String[]` | Références documentaires utilisées (RAG) |

---

## Diagramme des relations

```
Organisation (1) ──< FrameworkOrg (N)
Organisation (1) ──< Membre (N)
Organisation (1) ──< Diagnostic (N)
Organisation (1) ──< TacheStatut (N) ──< TacheHistorique (N)
Organisation (1) ──< Incident (N)
Organisation (1) ──< EFVP (N)
Organisation (1) ──< GapAnalyse (N)
Organisation (1) ──< ChatMessage (N)
```
