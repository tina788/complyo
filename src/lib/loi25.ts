// ════════════════════════════════════════════
// LOI 25 — Base de données des 35 tâches enrichies
// ════════════════════════════════════════════

export type NiveauType = 'legal' | 'cai' | 'iso' | 'rec'
export type TaskType   = 'simple' | 'analysis' | 'technical' | 'audit'
export type SizeClass  = 'small' | 'medium' | 'large'

export interface RawTask {
  id: number
  name: string
  phase: string
  dep: number | null
  role: string
  avg: number
  res: number
  legal: boolean
  type: TaskType
  niveau: NiveauType
  // Enriched fields
  articleLoi25: string
  articleDesc: string
  isoControl: string
  nistControl: string
  preuveAttendue: string
  competenceRequise: 'juriste' | 'ti' | 'rh' | 'compliance' | 'direction' | null
  mustExt: boolean
  inclurePME: boolean
  inclureMoyenne: boolean
  inclureGrande: boolean
}

// ─── RAW DATA ─────────────────────────────────────────────────────────────────
// Columns: id | name | phase | dep | role | avg | res | legal | type
// ─────────────────────────────────────────────────────────────────────────────
const RAW: [number, string, string, number | null, string, number, number, boolean, TaskType][] = [
  [1,"Nommer responsable PRP","Gouvernance",null,"Juriste",2,1,true,"simple"],
  [2,"Définir rôles et responsabilités","Gouvernance",1,"Direction",3,1,true,"simple"],
  [3,"Comité de gouvernance","Gouvernance",2,"Direction",3,1,false,"simple"],
  [4,"Politiques de gouvernance","Gouvernance",2,"Juriste",7,1,true,"simple"],
  [5,"Identifier données personnelles","Cartographie",1,"Analyste TI",10,1,true,"analysis"],
  [6,"Cartographier flux de données","Cartographie",5,"Analyste TI",10,1,true,"analysis"],
  [7,"Identifier systèmes (apps, cloud)","Cartographie",5,"TI",7,1,false,"analysis"],
  [8,"Classifier les données","Cartographie",5,"Sécurité TI",7,1,false,"analysis"],
  [9,"Identifier les tiers","Cartographie",6,"Compliance",7,1,true,"simple"],
  [10,"Analyse de conformité légale","Gap Analysis",6,"Consultant",7,2,true,"analysis"],
  [11,"Identifier les écarts","Gap Analysis",10,"Consultant",5,2,true,"analysis"],
  [12,"Prioriser les risques","Gap Analysis",11,"Consultant Senior",5,2,true,"audit"],
  [13,"Plan d'action conformité","Gap Analysis",12,"Consultant Senior",7,2,true,"audit"],
  [14,"Gestion du consentement","Implémentation",13,"TI",10,2,true,"technical"],
  [15,"Politique de confidentialité","Implémentation",13,"Juriste",7,1,true,"simple"],
  [16,"Avis de collecte","Implémentation",14,"Juriste",5,1,true,"simple"],
  [17,"Droit d'accès","Implémentation",13,"TI",7,2,true,"technical"],
  [18,"Droit de rectification","Implémentation",17,"TI",5,2,false,"technical"],
  [19,"Droit de suppression","Implémentation",17,"TI",5,2,false,"technical"],
  [20,"Processus EFVP","Implémentation",13,"Consultant",7,2,true,"analysis"],
  [21,"Réaliser EFVP","Implémentation",20,"Consultant Senior",15,2,true,"audit"],
  [22,"Intégrer EFVP nouveaux projets","Implémentation",20,"TI",10,2,false,"technical"],
  [23,"Mesures de sécurité techniques","Sécurité",13,"Sécurité TI",15,3,true,"technical"],
  [24,"Gestion des accès IAM","Sécurité",23,"TI",10,2,true,"technical"],
  [25,"Journalisation et surveillance","Sécurité",23,"Sécurité TI",10,2,false,"technical"],
  [26,"Processus gestion incidents","Sécurité",13,"Sécurité TI",7,2,true,"audit"],
  [27,"Registre des incidents","Sécurité",26,"Compliance",5,1,true,"simple"],
  [28,"Notification autorités (CAI)","Sécurité",26,"Juriste",3,1,true,"simple"],
  [29,"Politiques internes","Documentation",15,"Juriste",10,1,true,"simple"],
  [30,"Documentation des pratiques","Documentation",29,"Compliance",7,1,false,"simple"],
  [31,"Contrats fournisseurs","Documentation",9,"Juriste",10,1,true,"simple"],
  [32,"Transferts hors Québec","Documentation",9,"Juriste",10,1,false,"simple"],
  [33,"Formation des employés","Formation",29,"RH",5,1,true,"simple"],
  [34,"Audit interne","Formation",33,"Auditeur",7,2,false,"audit"],
  [35,"Amélioration continue","Formation",34,"Compliance",10,1,false,"simple"],
]

const NIVEAU_MAP: Record<number, NiveauType> = {
  1:'legal',2:'legal',3:'rec',4:'legal',5:'legal',6:'legal',7:'cai',8:'cai',
  9:'legal',10:'legal',11:'legal',12:'legal',13:'legal',14:'legal',15:'legal',
  16:'legal',17:'legal',18:'cai',19:'cai',20:'legal',21:'legal',22:'cai',
  23:'legal',24:'legal',25:'cai',26:'legal',27:'legal',28:'legal',29:'legal',
  30:'cai',31:'legal',32:'cai',33:'legal',34:'iso',35:'iso'
}

// Legal article per task
const ARTICLE_MAP: Record<number, { ref: string; desc: string }> = {
  1:  { ref:'Art. 3.1',   desc:'Désigner une personne responsable de la protection des RP et publier son nom.' },
  2:  { ref:'Art. 3.1',   desc:'Définir les rôles et responsabilités de toute l\'organisation en matière de protection des RP.' },
  3:  { ref:'Bonne pratique', desc:'Mettre en place un comité de gouvernance de la protection des données.' },
  4:  { ref:'Art. 13',    desc:'Adopter des politiques et pratiques encadrant la gouvernance des renseignements personnels.' },
  5:  { ref:'Art. 73.1',  desc:'Tenir un inventaire des renseignements personnels détenus, incluant leur nature et leur localisation.' },
  6:  { ref:'Art. 73.1',  desc:'Cartographier les flux de données personnelles au sein de l\'organisation et vers les tiers.' },
  7:  { ref:'Bonne pratique', desc:'Identifier tous les systèmes (applications, cloud, serveurs) qui traitent des données personnelles.' },
  8:  { ref:'Art. 4',     desc:'Classifier les données personnelles selon leur sensibilité pour appliquer des mesures proportionnées.' },
  9:  { ref:'Art. 18.3',  desc:'Identifier tous les fournisseurs et tiers qui traitent des RP pour le compte de l\'organisation.' },
  10: { ref:'Art. 93',    desc:'Analyser la conformité de l\'organisation aux exigences de la Loi 25 pour identifier les risques d\'amende.' },
  11: { ref:'Art. 93',    desc:'Documenter les écarts entre l\'état actuel et les exigences légales.' },
  12: { ref:'Art. 93',    desc:'Prioriser les risques de non-conformité selon leur gravité et probabilité.' },
  13: { ref:'Art. 93',    desc:'Élaborer un plan d\'action structuré pour corriger les écarts identifiés.' },
  14: { ref:'Art. 8',     desc:'Mettre en place des mécanismes de consentement manifeste, libre et éclairé pour la collecte de RP.' },
  15: { ref:'Art. 13',    desc:'Rédiger et publier une politique de confidentialité conforme, accessible aux personnes concernées.' },
  16: { ref:'Art. 8',     desc:'Informer les personnes concernées via un avis de collecte lors de toute collecte de RP.' },
  17: { ref:'Art. 27',    desc:'Permettre aux personnes concernées d\'accéder à leurs renseignements personnels.' },
  18: { ref:'Art. 28',    desc:'Permettre aux personnes concernées de faire rectifier leurs renseignements personnels inexacts.' },
  19: { ref:'Art. 28',    desc:'Permettre aux personnes concernées de demander la suppression de leurs renseignements.' },
  20: { ref:'Art. 63.1',  desc:'Établir un processus formel pour réaliser des ÉFVP avant tout nouveau projet impliquant des RP.' },
  21: { ref:'Art. 63.1',  desc:'Réaliser une Évaluation des Facteurs relatifs à la Vie Privée pour les projets à risque élevé.' },
  22: { ref:'Bonne pratique', desc:'Intégrer l\'ÉFVP systématiquement dans le cycle de développement de nouveaux projets.' },
  23: { ref:'Art. 4',     desc:'Mettre en place des mesures de sécurité (chiffrement, contrôle d\'accès, sauvegarde) proportionnelles à la sensibilité des données.' },
  24: { ref:'Art. 4',     desc:'Gérer les accès aux systèmes contenant des RP par une gestion des identités et accès (IAM).' },
  25: { ref:'Bonne pratique', desc:'Journaliser et surveiller les accès et activités sur les systèmes contenant des RP.' },
  26: { ref:'Art. 3.5',   desc:'Établir un processus de gestion des incidents de confidentialité incluant l\'évaluation du risque de préjudice.' },
  27: { ref:'Art. 3.5',   desc:'Tenir un registre des incidents de confidentialité, accessible à la CAI sur demande.' },
  28: { ref:'Art. 3.5',   desc:'Notifier la CAI et les personnes concernées en cas d\'incident à risque sérieux de préjudice.' },
  29: { ref:'Art. 13',    desc:'Mettre en place des politiques internes de protection des RP et les communiquer aux employés.' },
  30: { ref:'Bonne pratique', desc:'Documenter les pratiques de traitement des données pour démontrer la conformité.' },
  31: { ref:'Art. 18.3',  desc:'Inclure des clauses de protection des RP dans tous les contrats avec les fournisseurs (DPA).' },
  32: { ref:'Art. 17',    desc:'Encadrer les transferts de RP hors Québec par des ententes conformes à la Loi 25.' },
  33: { ref:'Art. 4',     desc:'Former tous les employés traitant des RP sur leurs obligations et les pratiques de protection.' },
  34: { ref:'ISO 27001',  desc:'Réaliser des audits internes annuels pour évaluer la conformité et l\'efficacité des mesures.' },
  35: { ref:'ISO 27001',  desc:'Mettre en œuvre un processus d\'amélioration continue du programme de protection des RP.' },
}

// ISO 27001 / NIST CSF controls per task
const ISO_MAP: Record<number, string> = {
  1:'Clause 5.3 — Rôles et responsabilités',
  2:'Clause 5.3 — Rôles et responsabilités',
  3:'Clause 5.1 — Leadership et engagement',
  4:'Clause 5.2 — Politique de sécurité',
  5:'Clause A.8.1 — Inventaire des actifs',
  6:'Clause A.8.1 — Classification des actifs',
  7:'Clause A.8.1 — Inventaire des actifs',
  8:'Clause A.8.2 — Classification de l\'information',
  9:'Clause A.15.1 — Sécurité dans les relations fournisseurs',
  10:'Clause 6.1.2 — Appréciation des risques',
  11:'Clause 6.1.2 — Traitement des risques',
  12:'Clause 6.1.3 — Options de traitement',
  13:'Clause 6.2 — Objectifs de sécurité',
  14:'Clause A.18.1 — Exigences légales et réglementaires',
  15:'Clause A.18.1 — Exigences légales',
  16:'Clause A.18.1 — Exigences légales',
  17:'Clause A.18.1 — Protection des données',
  18:'Clause A.18.1 — Protection des données',
  19:'Clause A.18.1 — Protection des données',
  20:'Clause 6.1.2 — Appréciation des risques vie privée',
  21:'Clause 6.1.2 — ÉFVP / Privacy Impact Assessment',
  22:'Clause 6.1.2 — Privacy by Design',
  23:'Clause A.10 — Chiffrement, Clause A.9 — Contrôle d\'accès',
  24:'Clause A.9 — Contrôle d\'accès et gestion des identités',
  25:'Clause A.12.4 — Journalisation et surveillance',
  26:'Clause A.16.1 — Gestion des incidents de sécurité',
  27:'Clause A.16.1 — Registre des incidents',
  28:'Clause A.16.1 — Notification des incidents',
  29:'Clause 5.2 — Politique et procédures internes',
  30:'Clause 7.5 — Information documentée',
  31:'Clause A.15.1 — Contrats fournisseurs',
  32:'Clause A.18.1 — Transferts de données',
  33:'Clause 7.2 — Compétence et sensibilisation',
  34:'Clause 9.2 — Audit interne',
  35:'Clause 10 — Amélioration continue',
}

const NIST_MAP: Record<number, string> = {
  1:'GV.RR — Rôles, responsabilités et autorités',
  2:'GV.RR — Rôles et responsabilités',
  3:'GV.OC — Contexte organisationnel',
  4:'GV.PO — Politique de gouvernance',
  5:'ID.AM — Gestion des actifs',
  6:'ID.AM — Inventaire des flux de données',
  7:'ID.AM — Gestion des actifs TI',
  8:'ID.AM — Classification des actifs',
  9:'GV.SC — Gestion des risques fournisseurs',
  10:'ID.RA — Évaluation des risques',
  11:'ID.RA — Identification des vulnérabilités',
  12:'ID.RA — Priorisation des risques',
  13:'ID.IM — Plan d\'amélioration',
  14:'PR.AT — Sensibilisation et formation',
  15:'GV.PO — Politique de vie privée',
  16:'GV.PO — Transparence et consentement',
  17:'PR.AA — Gestion des identités et accès',
  18:'PR.AA — Droits des personnes',
  19:'PR.AA — Droits de suppression',
  20:'ID.RA — Privacy Impact Assessment',
  21:'ID.RA — ÉFVP obligatoire',
  22:'ID.RA — Privacy by Design',
  23:'PR.PS — Sécurité de la plateforme',
  24:'PR.AA — Contrôle des accès',
  25:'DE.CM — Surveillance continue',
  26:'RS.CO — Communications de réponse',
  27:'RS.CO — Registre et traçabilité',
  28:'RS.CO — Notification des parties prenantes',
  29:'GV.PO — Politiques internes',
  30:'GV.PO — Documentation',
  31:'GV.SC — Sécurité chaîne d\'approvisionnement',
  32:'GV.SC — Transferts transfrontaliers',
  33:'PR.AT — Sensibilisation (formation)',
  34:'ID.IM — Audit et amélioration',
  35:'ID.IM — Amélioration continue',
}

const PREUVE_MAP: Record<number, string> = {
  1:'Lettre de désignation signée + publication du nom/courriel sur le site web',
  2:'Organigramme des responsabilités PRP + délégations formelles signées par la direction',
  3:'Procès-verbal de réunion du comité de gouvernance',
  4:'Politiques approuvées par la direction, versionnées et accessibles',
  5:'Inventaire documenté des RP avec finalité, localisation et durée de conservation',
  6:'Cartographie des flux de données (data flow diagram) à jour',
  7:'Inventaire des systèmes et applications traitant des RP',
  8:'Grille de classification des données avec critères et exemples',
  9:'Liste des fournisseurs tiers avec nature des données communiquées',
  10:'Rapport d\'analyse de conformité signé par le responsable PRP',
  11:'Registre des écarts identifiés avec niveau de risque',
  12:'Matrice de risques avec priorisation documentée',
  13:'Plan d\'action approuvé avec responsables et échéances',
  14:'Formulaires de consentement conformes + preuve d\'intégration dans les systèmes',
  15:'Politique de confidentialité publiée, datée, versionnée et accessible',
  16:'Avis de collecte intégré aux formulaires et systèmes de collecte',
  17:'Procédure documentée de traitement des demandes d\'accès (délai 30 jours)',
  18:'Procédure de rectification documentée et testée',
  19:'Procédure de suppression documentée avec confirmation de destruction',
  20:'Processus ÉFVP documenté avec seuils de déclenchement',
  21:'Rapport ÉFVP signé par le responsable PRP avec mesures d\'atténuation',
  22:'Intégration de l\'ÉFVP dans le cycle de développement (SDLC)',
  23:'Documentation des mesures de sécurité (chiffrement, firewall, sauvegardes)',
  24:'Politique IAM documentée + revue des accès trimestrielle',
  25:'Logs de journalisation configurés et revue mensuelle documentée',
  26:'Procédure de gestion des incidents documentée et testée',
  27:'Registre des incidents tenu à jour (accessible CAI sur demande — 5 ans)',
  28:'Preuves de notification CAI (formulaire CAI complété dans les délais)',
  29:'Politiques internes diffusées à tous les employés avec accusé de réception',
  30:'Documentation des pratiques de traitement disponible pour audit',
  31:'Contrats fournisseurs avec clauses DPA signées',
  32:'Ententes de transfert conformes pour chaque pays destinataire',
  33:'Attestations de formation signées par les participants',
  34:'Rapport d\'audit interne signé avec recommandations',
  35:'Plan d\'amélioration continue avec indicateurs et résultats',
}

const COMPETENCE_MAP: Record<number, 'juriste' | 'ti' | 'rh' | 'compliance' | 'direction' | null> = {
  1:'juriste', 2:'direction', 3:'direction', 4:'juriste',
  5:'ti', 6:'ti', 7:'ti', 8:'ti',
  9:'compliance',
  10:null, 11:null, 12:null, 13:null, // audit — external
  14:'ti', 15:'juriste', 16:'juriste', 17:'ti', 18:'ti', 19:'ti',
  20:null, 21:null, // ÉFVP — external
  22:'ti',
  23:'ti', 24:'ti', 25:'ti',
  26:'ti', 27:'compliance', 28:'juriste',
  29:'juriste', 30:'compliance', 31:'juriste', 32:'juriste',
  33:'rh',
  34:null, // audit — external
  35:'compliance',
}

const PME_EXCLUDE = new Set<number>([]) // all tasks apply to PME (legal obligations)
const GRANDE_ONLY = new Set<number>([]) // no tasks are grande-only

export const MUST_EXT   = new Set([12, 13, 21, 34])
export const EXT_MEDIUM = new Set([10, 11, 20])
export const EXT_LARGE  = new Set([10, 11, 20, 23])
export const WD = 22

export const TASKS: RawTask[] = RAW.map(r => ({
  id: r[0], name: r[1], phase: r[2], dep: r[3], role: r[4],
  avg: r[5], res: r[6], legal: r[7], type: r[8],
  niveau: NIVEAU_MAP[r[0]] ?? 'rec',
  articleLoi25:       ARTICLE_MAP[r[0]]?.ref ?? '',
  articleDesc:        ARTICLE_MAP[r[0]]?.desc ?? '',
  isoControl:         ISO_MAP[r[0]] ?? '',
  nistControl:        NIST_MAP[r[0]] ?? '',
  preuveAttendue:     PREUVE_MAP[r[0]] ?? '',
  competenceRequise:  COMPETENCE_MAP[r[0]] ?? null,
  mustExt:            MUST_EXT.has(r[0]),
  inclurePME:         !PME_EXCLUDE.has(r[0]),
  inclureMoyenne:     true,
  inclureGrande:      !GRANDE_ONLY.has(r[0]),
}))

export const PHASES = ["Gouvernance","Cartographie","Gap Analysis","Implémentation","Sécurité","Documentation","Formation"] as const

export const RATES: Record<string, { e: number; i: number }> = {
  "Juriste":           { e:700,  i:562 },
  "Consultant":        { e:600,  i:473 },
  "Consultant Senior": { e:800,  i:650 },
  "Analyste TI":       { e:400,  i:414 },
  "Sécurité TI":       { e:900,  i:621 },
  "Compliance":        { e:650,  i:502 },
  "Direction":         { e:1000, i:768 },
  "TI":                { e:500,  i:443 },
  "RH":                { e:450,  i:384 },
  "Auditeur":          { e:750,  i:591 },
}

export const NIVEAU_LBL: Record<NiveauType, string> = {
  legal: 'Obligation légale',
  cai:   'Bonne pratique CAI',
  iso:   'Cadre ISO/NIST',
  rec:   'Recommandation interne',
}

export const DQS = [
  { q: "Avez-vous désigné un Responsable PRP et publié son nom publiquement ?",                                           ref: "Art. 3.1 Loi 25" },
  { q: "Disposez-vous d'une politique de confidentialité accessible et à jour ?",                                         ref: "Art. 8 — information aux personnes concernées" },
  { q: "Avez-vous réalisé un inventaire complet des renseignements personnels détenus ?",                                 ref: "Art. 73.1 — cartographie obligatoire" },
  { q: "Utilisez-vous des mécanismes de consentement explicite pour la collecte de données ?",                            ref: "Art. 8 — consentement manifeste et libre" },
  { q: "Vos employés ont-ils reçu une formation sur la protection des renseignements personnels ?",                       ref: "Art. 3.1 — responsabilisation de l'organisation" },
  { q: "Maintenez-vous un registre des incidents et une procédure de notification à la CAI avec diligence ?",             ref: "Art. 3.5 — notification dans les meilleurs délais" },
  { q: "Vos contrats avec les fournisseurs incluent-ils des clauses de confidentialité Loi 25 ?",                         ref: "Art. 18.3 — ententes avec les tiers" },
  { q: "Avez-vous réalisé des EFVP pour vos projets impliquant des données personnelles ?",                               ref: "Art. 63.1 — EFVP obligatoire depuis sept. 2023" },
  { q: "Disposez-vous de mesures de sécurité documentées proportionnées à la sensibilité des données ?",                  ref: "Art. 4 — mesures raisonnables" },
  { q: "Effectuez-vous des audits internes de conformité sur les données personnelles ?",                                  ref: "ISO 27001 · ISACA — amélioration continue" },
]

// DQS → related tasks mapping (for cost impact display in diagnostic)
export const DQS_TASKS: Record<number, number[]> = {
  0: [1, 2],
  1: [4, 15, 29],
  2: [5, 6, 7, 8],
  3: [14, 16],
  4: [33],
  5: [26, 27, 28],
  6: [9, 31],
  7: [20, 21],
  8: [23, 24, 25],
  9: [34, 35],
}

