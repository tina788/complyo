/**
 * @file iso27001-controls.ts
 * @description Référentiel ISO 27001:2022 — Contrôles additionnels (T36–T75)
 *   et logique de sélection multi-framework.
 *
 *   Ce module contient :
 *   - {@link LOI25_ISO_TASK_IDS} — les 24 tâches Loi 25 qui couvrent aussi des
 *     contrôles ISO 27001 (évite le double comptage)
 *   - {@link LOI25_TO_ISO} — mapping ID Loi 25 → référence Annexe A ISO 27001
 *   - {@link ISO_ONLY_TASKS} — 40 contrôles ISO exclusifs (T36–T75) non couverts
 *     par la Loi 25, répartis dans les domaines organisationnels, personnels,
 *     physiques et technologiques
 *   - {@link getTasksForFramework} — sélecteur sans doublon selon le framework
 *   - {@link getFrameworkStats} — métriques agrégées par framework
 *   - {@link FRAMEWORK_LABELS} — libellés d'affichage et couleurs UI
 *
 * @module complyo/lib
 * @author Christine Njall
 * @version 1.0.0
 * @see ISO/IEC 27001:2022 Annexe A — 93 contrôles répartis en 4 thèmes
 */

// ════════════════════════════════════════════
// ISO 27001:2022 — Contrôles additionnels
// Contrôles sans équivalent Loi 25 (T36–T75)
// ════════════════════════════════════════════

import type { RawTask } from '@/lib/loi25'
import { TASKS } from '@/lib/loi25'

export type FrameworkType = 'loi25' | 'iso27001' | 'les_deux'

// ── Tâches Loi 25 qui couvrent aussi des contrôles ISO 27001 ─────────────────
// Ces tâches sont comptées UNE SEULE FOIS dans le mode "les_deux"
export const LOI25_ISO_TASK_IDS = new Set([
  1, 2, 4, 5, 6, 8, 9, 14, 15, 17, 18, 19, 20, 23, 24, 25, 26, 27, 29, 31, 32, 33, 34, 35,
])

// ── Mapping : ID tâche Loi 25 → contrôles ISO 27001 couverts ─────────────────
export const LOI25_TO_ISO: Record<number, string> = {
  1:  'A.5.2',
  2:  'A.5.2',
  4:  'A.5.1',
  5:  'A.5.9',
  6:  'A.5.9',
  8:  'A.5.12',
  9:  'A.5.19',
  14: 'A.5.32',
  15: 'A.5.1',
  17: 'A.5.34',
  18: 'A.5.34',
  19: 'A.5.34',
  20: 'A.5.34',
  23: 'A.8.1',
  24: 'A.8.2',
  25: 'A.8.15',
  26: 'A.5.26',
  27: 'A.5.26',
  29: 'A.5.1',
  31: 'A.5.19',
  32: 'A.5.21',
  33: 'A.6.3',
  34: 'A.5.35',
  35: 'A.5.35',
}

// ── Helper : créer une tâche ISO ──────────────────────────────────────────────
function isoTask(
  id: number,
  name: string,
  isoRef: string,
  phase: string,
  dep: number | null,
  role: string,
  avg: number,
  res: number,
  competence: 'juriste' | 'ti' | 'rh' | 'compliance' | 'direction' | null,
  desc: string,
  preuve: string,
  pme = true,
  moyenne = true,
  grande = true,
): RawTask {
  return {
    id,
    name,
    phase,
    dep,
    role,
    avg,
    res,
    legal: false,
    type: 'simple',
    niveau: 'iso',
    articleLoi25: '',
    articleDesc: desc,
    isoControl: isoRef,
    nistControl: '',
    preuveAttendue: preuve,
    competenceRequise: competence,
    mustExt: false,
    inclurePME: pme,
    inclureMoyenne: moyenne,
    inclureGrande: grande,
  }
}

// ── 40 nouvelles tâches ISO 27001 sans équivalent Loi 25 (T36–T75) ───────────
export const ISO_ONLY_TASKS: RawTask[] = [

  // ── ORGANISATIONAL — A.5.x ────────────────────────────────────────────────

  isoTask(36, 'Séparation des tâches et responsabilités direction', 'A.5.3 / A.5.4',
    'Gouvernance ISO', 13, 'Direction', 4, 1, 'direction',
    'Définir la séparation des tâches conflictuelles et formaliser les responsabilités de la direction en matière de sécurité de l\'information.',
    'Matrice RACI approuvée par la direction + décision consignée au PV de comité',
    true, true, true),

  isoTask(37, 'Contact autorités et groupes d\'intérêt', 'A.5.5 / A.5.6',
    'Gouvernance ISO', 13, 'Compliance', 3, 1, 'compliance',
    'Établir et maintenir des contacts avec les autorités compétentes et les groupes d\'intérêt spéciaux en matière de sécurité de l\'information.',
    'Registre des contacts (CRTC, CAI, CERT, groupes ISAC) tenu à jour',
    true, true, true),

  isoTask(38, 'Veille cyber — Threat intelligence', 'A.5.7',
    'Gouvernance ISO', 13, 'Sécurité TI', 10, 2, 'ti',
    'Collecter, analyser et utiliser les renseignements sur les menaces afin d\'anticiper les attaques et adapter les défenses de manière proactive.',
    'Abonnement à un flux threat intelligence + rapport mensuel de veille',
    false, true, true),

  isoTask(39, 'Sécurité dans la gestion de projet', 'A.5.8',
    'Gouvernance ISO', 36, 'TI', 5, 1, 'ti',
    'Intégrer la sécurité de l\'information dans tous les projets, quelle que soit leur nature, dès la phase de planification.',
    'Checklist sécurité intégrée au cadre de gestion de projet (PMO)',
    false, true, true),

  isoTask(40, 'Gestion des actifs — utilisation, étiquetage et restitution', 'A.5.10 / A.5.11 / A.5.13',
    'Cartographie ISO', 5, 'Compliance', 6, 1, 'compliance',
    'Définir les règles d\'utilisation acceptable des actifs informationnels, leur étiquetage selon la classification et les procédures de restitution lors de départ.',
    'Politique d\'utilisation acceptable signée + grille d\'étiquetage + procédure de restitution',
    true, true, true),

  isoTask(41, 'Transfert sécurisé de l\'information', 'A.5.14',
    'Cartographie ISO', 40, 'TI', 7, 1, 'ti',
    'Mettre en place des règles, procédures et accords pour protéger le transfert d\'information via tout type de moyen de communication.',
    'Politique de transfert + accords NDA pour transferts externes + chiffrement en transit documenté',
    false, true, true),

  isoTask(42, 'Contrôle d\'accès, identités et authentification', 'A.5.15 / A.5.16 / A.5.17 / A.5.18',
    'Sécurité ISO', 24, 'TI', 12, 2, 'ti',
    'Établir une politique de contrôle d\'accès, gérer le cycle de vie des identités, protéger les informations d\'authentification et contrôler les droits d\'accès.',
    'Politique IAM documentée + revue trimestrielle des accès + MFA déployé',
    false, true, true),

  isoTask(43, 'Sécurité avancée fournisseurs et surveillance', 'A.5.20 / A.5.22',
    'Documentation ISO', 31, 'Juriste', 6, 1, 'juriste',
    'Inclure des exigences de sécurité dans les contrats fournisseurs et surveiller régulièrement le niveau de service et la conformité sécurité des fournisseurs.',
    'Clauses sécurité dans les SLA + rapports de surveillance fournisseurs semestriels',
    false, true, true),

  isoTask(44, 'Sécurité des services cloud', 'A.5.23',
    'Sécurité ISO', 42, 'Sécurité TI', 10, 2, 'ti',
    'Mettre en place des processus d\'acquisition, d\'utilisation, de gestion et de sortie des services cloud en accord avec les exigences de sécurité de l\'organisation.',
    'Politique cloud documentée + évaluation sécurité prestataires cloud + CASB ou équivalent',
    false, true, true),

  isoTask(45, 'Planification, évaluation et retour incidents sécurité', 'A.5.24 / A.5.25 / A.5.27',
    'Sécurité ISO', 26, 'Sécurité TI', 7, 2, 'ti',
    'Planifier et préparer la gestion des incidents, évaluer et décider de l\'action appropriée, et capitaliser sur les leçons apprises pour améliorer le dispositif.',
    'Plan de réponse aux incidents testé + fiches de retour d\'expérience documentées',
    false, true, true),

  isoTask(46, 'Collecte et préservation de preuves numériques', 'A.5.28',
    'Sécurité ISO', 45, 'Juriste', 5, 1, 'juriste',
    'Définir et appliquer des procédures pour l\'identification, la collecte, l\'acquisition et la préservation de preuves liées aux événements de sécurité de l\'information.',
    'Procédure forensique documentée + chaîne de custody pour les preuves numériques',
    false, true, true),

  isoTask(47, 'Continuité des activités — planification et TI', 'A.5.29 / A.5.30',
    'Gouvernance ISO', 13, 'Consultant', 18, 2, null,
    'Planifier la continuité de la sécurité de l\'information en situation de crise et préparer la continuité des infrastructures TI (PCA/PRA).',
    'PCA approuvé par la direction + PRA TI testé annuellement + RTO/RPO documentés',
    false, true, true),

  isoTask(48, 'Conformité légale, réglementaire et protection des enregistrements', 'A.5.31 / A.5.33',
    'Documentation ISO', 13, 'Juriste', 6, 1, 'juriste',
    'Identifier, documenter et respecter toutes les exigences légales et réglementaires applicables et assurer la protection des enregistrements importants.',
    'Registre des exigences légales + politique de rétention documentaire conforme',
    true, true, true),

  isoTask(49, 'Conformité aux politiques et procédures d\'exploitation', 'A.5.36 / A.5.37',
    'Documentation ISO', 29, 'Auditeur', 6, 1, 'compliance',
    'Vérifier régulièrement la conformité aux politiques de sécurité et documenter les procédures d\'exploitation pour toutes les activités de traitement de l\'information.',
    'Audit de conformité interne annuel + procédures d\'exploitation versionnées et accessibles',
    false, true, true),

  // ── HUMAN CONTROLS — A.6.x ────────────────────────────────────────────────

  isoTask(50, 'Sélection du personnel et conditions d\'emploi', 'A.6.1 / A.6.2',
    'Formation ISO', 1, 'RH', 5, 1, 'rh',
    'Réaliser des vérifications des antécédents pour tous les candidats et inclure les responsabilités de sécurité dans les contrats de travail.',
    'Politique de vérification antécédents + clauses sécurité dans les contrats de travail',
    true, true, true),

  isoTask(51, 'Processus disciplinaire et responsabilités en fin d\'emploi', 'A.6.4 / A.6.5',
    'Formation ISO', 50, 'RH', 4, 1, 'rh',
    'Définir un processus disciplinaire formel pour les violations de sécurité et formaliser les responsabilités lors du départ d\'un employé (révocation accès, restitution).',
    'Procédure disciplinaire approuvée + checklist offboarding avec révocation d\'accès documentée',
    true, true, true),

  isoTask(52, 'Accords de confidentialité du personnel', 'A.6.6',
    'Documentation ISO', 31, 'Juriste', 3, 1, 'juriste',
    'Exiger la signature d\'accords ou contrats de confidentialité reflétant les besoins de protection de l\'organisation pour tout le personnel et les parties prenantes.',
    'Accords de confidentialité signés par l\'ensemble des employés et contractants',
    true, true, true),

  isoTask(53, 'Sécurité du travail à distance', 'A.6.7',
    'Sécurité ISO', 42, 'TI', 7, 1, 'ti',
    'Mettre en place des mesures de protection pour protéger l\'information accessible, traitée ou stockée par les personnes travaillant à distance.',
    'Politique télétravail avec exigences sécurité + VPN déployé + formation personnel à distance',
    false, true, true),

  isoTask(54, 'Signalement des événements de sécurité', 'A.6.8',
    'Sécurité ISO', 26, 'Compliance', 3, 1, 'compliance',
    'Fournir un mécanisme permettant au personnel de signaler les événements de sécurité observés ou soupçonnés via les canaux appropriés.',
    'Procédure de signalement + canal dédié (hotline, email, outil) + indicateurs de signalement',
    true, true, true),

  // ── PHYSICAL CONTROLS — A.7.x ─────────────────────────────────────────────

  isoTask(55, 'Sécurité physique — périmètres, contrôle d\'entrée et bureaux', 'A.7.1 / A.7.2 / A.7.3',
    'Sécurité ISO', 13, 'Direction', 8, 1, 'direction',
    'Définir et implémenter des périmètres de sécurité physiques, contrôler les accès physiques et sécuriser les bureaux, salles et installations.',
    'Plan de sécurité physique + badges d\'accès + politique des espaces de travail sécurisés',
    false, true, true),

  isoTask(56, 'Surveillance physique et protection contre les menaces', 'A.7.4 / A.7.5 / A.7.6',
    'Sécurité ISO', 55, 'Sécurité TI', 6, 1, 'ti',
    'Surveiller les locaux pour détecter les accès non autorisés, se protéger contre les menaces physiques et environnementales et sécuriser les zones à accès restreint.',
    'Système de surveillance (CCTV) + alarmes + procédure de travail en zone sécurisée',
    false, true, true),

  isoTask(57, 'Bureau propre, équipements hors site et supports de stockage', 'A.7.7 / A.7.8 / A.7.9 / A.7.10',
    'Sécurité ISO', 55, 'TI', 5, 1, 'ti',
    'Appliquer une politique de bureau propre, sécuriser le positionnement des équipements, protéger les équipements utilisés hors site et gérer les supports amovibles.',
    'Politique bureau propre écran verrouillé + procédure équipements mobiles + registre supports',
    true, true, true),

  isoTask(58, 'Gestion du câblage, maintenance et mise au rebut des équipements', 'A.7.11 / A.7.12 / A.7.13 / A.7.14',
    'Sécurité ISO', 57, 'TI', 5, 1, 'ti',
    'Protéger le câblage contre l\'interception et les dommages, maintenir les équipements pour assurer leur disponibilité et effacer les données avant mise au rebut.',
    'Plan de câblage sécurisé + journaux de maintenance + procédure d\'effacement certifié',
    false, true, true),

  // ── TECHNOLOGICAL CONTROLS — A.8.x ────────────────────────────────────────

  isoTask(59, 'Restriction d\'accès à l\'information et au code source', 'A.8.3 / A.8.4',
    'Sécurité ISO', 42, 'Sécurité TI', 6, 1, 'ti',
    'Restreindre l\'accès à l\'information et aux fonctions des systèmes selon la politique de contrôle d\'accès et protéger l\'accès au code source.',
    'Matrice d\'autorisation documentée + accès code source restreint et audité',
    false, true, true),

  isoTask(60, 'Authentification sécurisée et gestion des capacités', 'A.8.5 / A.8.6',
    'Sécurité ISO', 42, 'TI', 8, 2, 'ti',
    'Implémenter des technologies et procédures d\'authentification sécurisée (MFA) et surveiller l\'utilisation des ressources pour anticiper les besoins en capacité.',
    'MFA déployé sur tous les accès critiques + tableaux de bord capacités système',
    false, true, true),

  isoTask(61, 'Protection contre les maliciels et gestion des vulnérabilités', 'A.8.7 / A.8.8',
    'Sécurité ISO', 23, 'Sécurité TI', 10, 2, 'ti',
    'Déployer des protections contre les maliciels et mettre en place un processus de gestion des vulnérabilités techniques pour identifier, évaluer et corriger les failles.',
    'Solution EDR/AV déployée + scan mensuel de vulnérabilités + processus de patching documenté',
    false, true, true),

  isoTask(62, 'Gestion de la configuration des systèmes', 'A.8.9',
    'Sécurité ISO', 23, 'TI', 7, 1, 'ti',
    'Établir, documenter, implémenter, surveiller et réviser les configurations de sécurité du matériel, des logiciels, des services et des réseaux.',
    'CMDB ou équivalent + hardening documenté selon standards CIS/DISA',
    false, true, true),

  isoTask(63, 'Suppression de l\'information et masquage des données', 'A.8.10 / A.8.11',
    'Sécurité ISO', 8, 'Sécurité TI', 7, 1, 'ti',
    'Supprimer l\'information devenue inutile et masquer (anonymiser, pseudonymiser) les données selon les exigences légales et commerciales.',
    'Procédure de destruction certifiée + technique de masquage documentée (RGPD/Loi25)',
    true, true, true),

  isoTask(64, 'Prévention des fuites de données (DLP)', 'A.8.12',
    'Sécurité ISO', 63, 'Sécurité TI', 10, 2, 'ti',
    'Mettre en place des mesures pour détecter et empêcher la divulgation et l\'extraction non autorisées de l\'information par des individus ou des systèmes.',
    'Solution DLP déployée + politique DLP avec alertes configurées + incidents DLP tracés',
    false, true, true),

  isoTask(65, 'Sauvegarde et redondance des systèmes', 'A.8.13 / A.8.14',
    'Sécurité ISO', 47, 'TI', 8, 2, 'ti',
    'Maintenir des copies de sauvegarde des informations, logiciels et systèmes et assurer une redondance suffisante pour garantir la disponibilité.',
    'Politique de sauvegarde 3-2-1 + tests de restauration mensuels + documentation redondance',
    false, true, true),

  isoTask(66, 'Surveillance des activités et synchronisation des horloges', 'A.8.16 / A.8.17',
    'Sécurité ISO', 25, 'Sécurité TI', 7, 2, 'ti',
    'Surveiller les réseaux, systèmes et applications pour détecter les comportements anormaux et synchroniser les horloges de tous les systèmes pour assurer l\'intégrité des logs.',
    'SIEM configuré avec alertes + NTP déployé + procédure de revue des logs',
    false, true, true),

  isoTask(67, 'Contrôle des logiciels et programmes utilitaires', 'A.8.18 / A.8.19',
    'Sécurité ISO', 62, 'TI', 4, 1, 'ti',
    'Contrôler l\'utilisation des programmes utilitaires pouvant contourner les contrôles de sécurité et gérer l\'installation des logiciels sur les systèmes opérationnels.',
    'Politique d\'utilisation logiciels + liste blanche approuvée + contrôles administrateur local',
    true, true, true),

  isoTask(68, 'Sécurité des réseaux, services réseau et ségrégation', 'A.8.20 / A.8.21 / A.8.22',
    'Sécurité ISO', 23, 'Sécurité TI', 12, 2, 'ti',
    'Sécuriser les réseaux et les services réseau, définir les mécanismes de sécurité pour les services réseau et séparer les réseaux selon les groupes d\'information et de systèmes.',
    'Architecture réseau documentée + pare-feu configuré + VLAN/ségrégation documentée',
    false, true, true),

  isoTask(69, 'Filtrage web et cryptographie', 'A.8.23 / A.8.24',
    'Sécurité ISO', 68, 'Sécurité TI', 7, 1, 'ti',
    'Gérer les accès aux sites web externes pour réduire l\'exposition aux contenus malveillants et définir des règles pour la gestion et l\'utilisation des contrôles cryptographiques.',
    'Proxy/filtrage web actif + politique de cryptographie (AES-256, TLS 1.3) documentée',
    false, true, true),

  isoTask(70, 'Développement sécurisé — cycle, exigences et architecture', 'A.8.25 / A.8.26 / A.8.27',
    'Sécurité ISO', 39, 'TI', 15, 2, 'ti',
    'Établir des règles pour le développement sécurisé, déterminer, spécifier et approuver les exigences de sécurité des applications et appliquer des principes d\'ingénierie sécurisée.',
    'SDL (Secure Development Lifecycle) documenté + exigences sécurité dans les spécifications',
    false, true, true),

  isoTask(71, 'Codage sécurisé, tests de sécurité et développement externalisé', 'A.8.28 / A.8.29 / A.8.30',
    'Sécurité ISO', 70, 'TI', 12, 2, 'ti',
    'Appliquer des principes de codage sécurisé, intégrer les tests de sécurité dans les processus de développement et superviser le développement de logiciels externalisés.',
    'Guide de codage sécurisé + SAST/DAST dans le pipeline CI/CD + audits dev externalisé',
    false, true, true),

  isoTask(72, 'Séparation des environnements et gestion des changements', 'A.8.31 / A.8.32',
    'Sécurité ISO', 70, 'TI', 7, 1, 'ti',
    'Séparer les environnements de développement, de test et de production et gérer les changements aux systèmes d\'information selon une procédure formelle.',
    'Environnements dev/test/prod séparés + processus de change management documenté (CAB)',
    false, true, true),

  isoTask(73, 'Informations de test et protection des systèmes en audit', 'A.8.33 / A.8.34',
    'Sécurité ISO', 72, 'Auditeur', 4, 1, null,
    'Sélectionner, protéger et gérer les informations de test, et protéger les systèmes opérationnels lors des tests d\'audit afin de minimiser l\'impact.',
    'Politique données de test (anonymisation) + planification audits système approuvée',
    false, true, true),

  // ── EXTRA — Contrôles spécialisés ─────────────────────────────────────────

  isoTask(74, 'Télétravail avancé et accès distants sécurisés', 'A.6.7 / A.8.20',
    'Sécurité ISO', 53, 'Sécurité TI', 8, 2, 'ti',
    'Implémenter des mesures techniques avancées pour sécuriser les accès à distance : VPN, Zero Trust, PAM pour les accès privilégiés à distance.',
    'VPN d\'entreprise + PAM pour accès privilégiés distants + politique acceptable use distance',
    false, true, true),

  isoTask(75, 'Programme de sensibilisation et culture sécurité', 'A.6.3 / A.5.4',
    'Formation ISO', 33, 'RH', 10, 1, 'rh',
    'Développer un programme continu de sensibilisation à la sécurité adapté aux rôles, incluant des simulations de phishing et des formations régulières.',
    'Programme de sensibilisation annuel + résultats simulations phishing + taux de participation',
    true, true, true),
]

// ── Sélecteur de tâches selon le framework ───────────────────────────────────

/**
 * Retourne la liste de tâches à inclure selon le framework sélectionné,
 * en garantissant l'absence de doublons dans le mode combiné.
 *
 * - `'loi25'`    → 35 tâches Loi 25 uniquement
 * - `'iso27001'` → 24 tâches Loi 25 couvrant l'ISO + 40 tâches ISO exclusives = 64
 * - `'les_deux'` → 35 tâches Loi 25 + 40 tâches ISO exclusives = 75 (sans doublon)
 *
 * Règle fondamentale : les tâches communes Loi 25 + ISO ({@link LOI25_ISO_TASK_IDS})
 * ne sont comptées QU'UNE SEULE FOIS dans le mode `'les_deux'`.
 *
 * @param framework - Framework de conformité cible
 * @returns Tableau de {@link RawTask} sans doublon, prêt pour {@link buildOptimalPlan}
 * @example
 * const tasks = getTasksForFramework('les_deux')
 * tasks.length // → 75
 */
export function getTasksForFramework(framework: FrameworkType): RawTask[] {
  if (framework === 'loi25') {
    return TASKS
  }
  if (framework === 'iso27001') {
    // Tâches Loi 25 qui couvrent aussi l'ISO + tâches ISO uniquement
    return [
      ...TASKS.filter(t => LOI25_ISO_TASK_IDS.has(t.id)),
      ...ISO_ONLY_TASKS,
    ]
  }
  // 'les_deux' — toutes les tâches, sans doublon
  return [...TASKS, ...ISO_ONLY_TASKS]
}

// ── Statistiques par framework ────────────────────────────────────────────────

/**
 * Calcule les statistiques agrégées pour un framework donné.
 * Utilisé par {@link FrameworkSelector} pour afficher le nombre de tâches
 * dans les boutons de sélection.
 *
 * @param framework - Framework de conformité cible
 * @returns Objet `{ total, legalLoi25, isoControls, communs }` :
 *   - `total` — nombre total de tâches dans ce framework
 *   - `legalLoi25` — obligations légales Loi 25 couvertes
 *   - `isoControls` — contrôles ISO 27001 couverts
 *   - `communs` — tâches communes (non-nulles uniquement en mode `'les_deux'`)
 */
export function getFrameworkStats(framework: FrameworkType) {
  const tasks = getTasksForFramework(framework)
  return {
    total: tasks.length,
    legalLoi25: tasks.filter(t => t.legal).length,
    isoControls: tasks.filter(t => t.isoControl).length,
    communs: framework === 'les_deux' ? LOI25_ISO_TASK_IDS.size : 0,
  }
}

// ── Labels d'affichage ─────────────────────────────────────────────────────────

export const FRAMEWORK_LABELS: Record<FrameworkType, { label: string; short: string; color: string; bg: string; border: string }> = {
  loi25:     { label: 'Loi 25 seulement',  short: 'Loi 25',    color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
  iso27001:  { label: 'ISO 27001:2022',     short: 'ISO 27001', color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  les_deux:  { label: 'Loi 25 + ISO 27001', short: 'Les deux',  color: '#1A7F5A', bg: '#F0FDF4', border: '#BBF7D0' },
}
