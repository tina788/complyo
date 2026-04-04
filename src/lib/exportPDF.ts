// ════════════════════════════════════════════
// Export PDF — Rapport complet de conformité Loi 25
// jsPDF only (no canvas dependency)
// ════════════════════════════════════════════

// Dynamic import inside exporterRapportComplet() to avoid SSR issues

const NAVY  = [15, 23, 40]    as const
const BLUE  = [30, 58, 95]    as const
const GREEN = [26, 127, 90]   as const
const RED   = [185, 28, 28]   as const
const AMBER = [146, 64, 14]   as const
const GRAY  = [107, 122, 153] as const
const WHITE = [255, 255, 255] as const
const LIGHT = [244, 245, 247] as const

type RGB = readonly [number, number, number]

interface OrgData {
  nom: string
  secteur?: string | null
  employes?: string | null
  itComplexite?: string | null
  budget?: number | null
  delaiMois?: number | null
}

interface DiagData {
  score: number
  mf?: number
  mfacteur?: number
  reponses?: (0 | 5 | 10 | null)[]
  domaines?: {
    gouvernance?: { score: number }
    donnees?: { score: number }
    securite?: { score: number }
  }
  conformes?: number
  partiels?: number
  nonConformes?: number
}

interface TaskData {
  titre?: string
  name?: string
  articleLoi25?: string
  phase?: string
  role?: string
  duree?: number
  dur?: number
  cout?: number
  cost?: number
  mode?: string
  priorite?: string
  niveau?: string
  moisDebut?: number
  moisFin?: number
}

interface PlanData {
  budgetUtilise?: number
  budgetRestant?: number
  nbAbsorbed?: number
  nbAbsorbes?: number
  nbInternes?: number
  nbExternes?: number
  savings?: number
  economiesTotal?: number
  mobilisationInterne?: number
  legalCovered?: number
  legalTotal?: number
  tasks?: TaskData[]
  incluses?: TaskData[]
  excluded?: TaskData[]
  exclues?: TaskData[]
}

interface PlanifData {
  dureeSansParallele?: number
  dureeAvecParallele?: number
  dureeOptimisee?: number
  gainJours?: number
  gainMois?: number
  moisTotal?: number
}

const fmt = (n: number) =>
  new Intl.NumberFormat('fr-CA', {
    style: 'currency', currency: 'CAD', maximumFractionDigits: 0,
  }).format(n)

const fmtDate = () =>
  new Date().toLocaleDateString('fr-CA', {
    year: 'numeric', month: 'long', day: 'numeric',
  })

const scoreColor = (s: number): RGB =>
  s >= 70 ? GREEN : s >= 40 ? AMBER : RED

const PHASE_COLORS: Record<string, RGB> = {
  'Gouvernance':    [59, 130, 246],
  'Cartographie':   [16, 185, 129],
  'Gap Analysis':   [245, 158, 11],
  'Implémentation': [139, 92, 246],
  'Sécurité':       [239, 68, 68],
  'Documentation':  [99, 102, 241],
  'Formation':      [20, 184, 166],
}

export async function exporterRapportComplet(
  org: OrgData,
  diagnostic: DiagData | null,
  plan: PlanData | null,
  planification?: PlanifData | null,
  gapAnalyse?: string | null,
) {
  const { default: jsPDF } = await import('jspdf')
  const doc = new jsPDF('p', 'mm', 'a4')
  const W = 210
  const M = 18
  let y = 0
  let pageNum = 1

  const setFill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const setTxt  = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const setDraw = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])

  const addHeader = () => {
    setFill(NAVY)
    doc.rect(0, 0, W, 11, 'F')
    setTxt(WHITE)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.text('COMPLYO', M, 7)
    doc.setFont('helvetica', 'normal')
    doc.text(`${org.nom} · ${fmtDate()}`, W - M, 7, { align: 'right' })
    y = 20
  }

  const addFooter = () => {
    setFill(LIGHT)
    doc.rect(0, 284, W, 13, 'F')
    setTxt(GRAY)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text(
      'Information à titre informatif · non un avis juridique · Loi 25 · ISO 27001 · NIST CSF · PMI PMBOK',
      W / 2, 289, { align: 'center' },
    )
    doc.text(`Page ${pageNum}`, W - M, 291, { align: 'right' })
    pageNum++
  }

  const newPage = () => {
    addFooter()
    doc.addPage()
    addHeader()
  }

  const checkY = (needed = 25) => {
    if (y + needed > 278) newPage()
  }

  const addSectionTitle = (titre: string, color: RGB = BLUE) => {
    checkY(18)
    y += 4
    setFill(color)
    doc.rect(M, y - 4, W - M * 2, 9, 'F')
    setTxt(WHITE)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(titre, M + 3, y + 1.5)
    y += 11
    setTxt([30, 30, 30])
  }

  const addRow = (label: string, value: string, valColor: RGB = [30, 30, 30], shade = false) => {
    checkY(9)
    if (shade) {
      setFill(LIGHT)
      doc.rect(M, y - 4, W - M * 2, 8, 'F')
    }
    setTxt(GRAY)
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'normal')
    doc.text(label, M + 2, y)
    setTxt(valColor)
    doc.setFont('helvetica', 'bold')
    doc.text(value, W - M - 2, y, { align: 'right' })
    doc.setFont('helvetica', 'normal')
    y += 8
  }

  const sc = diagnostic?.score ?? 0
  const scC = scoreColor(sc)

  // ══════════════════════════════════════════════
  // PAGE 1 — PAGE DE GARDE
  // ══════════════════════════════════════════════
  addHeader()
  addFooter()

  setFill(NAVY)
  doc.rect(0, 11, W, 65, 'F')

  setTxt(WHITE)
  doc.setFontSize(24)
  doc.setFont('helvetica', 'bold')
  doc.text('RAPPORT DE CONFORMITÉ', W / 2, 38, { align: 'center' })
  doc.setFontSize(13)
  doc.setFont('helvetica', 'normal')
  doc.text('LOI 25 — QUÉBEC', W / 2, 48, { align: 'center' })
  setFill(BLUE)
  doc.rect(W / 2 - 20, 54, 40, 0.5, 'F')
  doc.setFontSize(10)
  doc.setTextColor(147, 179, 222)
  doc.text('Audit de conformité · Plan d\'action · Estimation budgétaire', W / 2, 63, { align: 'center' })

  y = 90
  setFill(LIGHT)
  doc.roundedRect(M, y, W - M * 2, 68, 3, 3, 'F')

  const infoRows: [string, string][] = [
    ['Organisation', org.nom],
    ['Secteur', org.secteur || '—'],
    ['Effectif', `${org.employes || '—'} employés`],
    ['Infrastructure IT', org.itComplexite || '—'],
    ['Budget conformité', fmt(org.budget ?? 0)],
    ['Délai planifié', `${org.delaiMois ?? 12} mois`],
    ['Date du rapport', fmtDate()],
    ['Score de maturité', `${sc}/100 — ${sc >= 70 ? 'Avancé' : sc >= 40 ? 'Partiel' : 'Faible'}`],
  ]

  doc.setFontSize(9)
  infoRows.forEach(([lbl, val], i) => {
    const iy = y + 8 + i * 7.5
    setTxt(GRAY)
    doc.setFont('helvetica', 'normal')
    doc.text(lbl + ' :', M + 6, iy)
    const isStatus = lbl === 'Score de maturité'
    setTxt(isStatus ? scC : [30, 30, 30])
    doc.setFont('helvetica', 'bold')
    doc.text(val, M + 55, iy)
    doc.setFont('helvetica', 'normal')
  })

  y = 172
  doc.setFontSize(8)
  setTxt(GRAY)
  doc.text(
    'Ce document est confidentiel et destiné exclusivement à l\'organisation concernée.',
    W / 2, y, { align: 'center' },
  )

  // ══════════════════════════════════════════════
  // PAGE 2 — SYNTHÈSE EXÉCUTIVE
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('1. SYNTHÈSE EXÉCUTIVE')

  doc.setFontSize(36)
  doc.setFont('helvetica', 'bold')
  setTxt(scC)
  doc.text(`${sc}%`, M, y + 10)

  doc.setFontSize(12)
  setTxt(scC)
  doc.text(sc >= 70 ? 'Conforme' : sc >= 40 ? 'À risque' : 'Non conforme', M + 30, y + 5)
  doc.setFontSize(9)
  setTxt(GRAY)
  doc.setFont('helvetica', 'normal')
  doc.text('Score de conformité Loi 25', M + 30, y + 11)
  doc.text(`Facteur de maturité : ×${(diagnostic?.mfacteur ?? diagnostic?.mf ?? 1.0).toFixed(1)}`, M + 30, y + 17)
  y += 25

  // Domaines
  const domaines = diagnostic?.domaines ?? {}
  const domaineList = [
    { label: 'Gouvernance', key: 'gouvernance' },
    { label: 'Données', key: 'donnees' },
    { label: 'Sécurité', key: 'securite' },
  ] as const

  domaineList.forEach((d, i) => {
    const ds = domaines[d.key]?.score ?? 0
    const dc = scoreColor(ds)
    const x = M + i * 57
    setFill(LIGHT)
    doc.roundedRect(x, y, 52, 22, 2, 2, 'F')
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    setTxt(dc)
    doc.text(`${ds}%`, x + 5, y + 11)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    setTxt(GRAY)
    doc.text(d.label, x + 5, y + 17)
  })
  y += 30

  // Exposition légale
  const nonConf = diagnostic?.nonConformes ?? diagnostic?.reponses?.filter(r => r === 0 || r === null).length ?? 0
  setFill([254, 242, 242])
  doc.roundedRect(M, y, W - M * 2, 18, 2, 2, 'F')
  setDraw(RED)
  doc.setLineWidth(0.3)
  doc.roundedRect(M, y, W - M * 2, 18, 2, 2, 'D')
  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  setTxt(RED)
  doc.text(`Non-conformité à ${nonConf} obligation(s) légale(s) Loi 25`, M + 4, y + 7)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('Exposition maximale Art. 93 : jusqu\'à 25 000 000 $ ou 4 % du CA mondial', M + 4, y + 13)
  y += 24

  // Budget résumé
  addSectionTitle('Budget de conformité', BLUE)
  addRow('Budget disponible', fmt(org.budget ?? 0), BLUE)
  addRow('Budget plan optimal', fmt(plan?.budgetUtilise ?? 0), GREEN, true)
  addRow('Budget restant', fmt(plan?.budgetRestant ?? 0), GREEN)
  addRow('Tâches absorbées à 0 $', `${plan?.nbAbsorbed ?? plan?.nbAbsorbes ?? 0} tâches`, GREEN, true)
  addRow('Économies vs tout externaliser', fmt(plan?.savings ?? plan?.economiesTotal ?? 0), GREEN)

  // ══════════════════════════════════════════════
  // PAGE 3 — DIAGNOSTIC
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('2. RÉSULTATS DU DIAGNOSTIC DE MATURITÉ')

  const questions = [
    { titre: 'Responsable PRP désigné et publié',                   ref: 'Art. 3.1' },
    { titre: 'Politique de confidentialité accessible',             ref: 'Art. 13' },
    { titre: 'Inventaire des renseignements personnels',            ref: 'Art. 73.1' },
    { titre: 'Consentement explicite pour la collecte',             ref: 'Art. 8' },
    { titre: 'Formation des employés sur la Loi 25',                ref: 'Art. 3.1' },
    { titre: 'Registre incidents + notification CAI',               ref: 'Art. 3.5' },
    { titre: 'Contrats fournisseurs avec clauses confidentialité',   ref: 'Art. 18.3' },
    { titre: 'EFVP réalisées pour les projets à risque',            ref: 'Art. 63.1' },
    { titre: 'Mesures de sécurité documentées',                     ref: 'Art. 4' },
    { titre: 'Audits internes de conformité',                       ref: 'ISO 27001' },
  ]

  // En-tête tableau
  setFill(BLUE)
  doc.rect(M, y - 3, W - M * 2, 8, 'F')
  setTxt(WHITE)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.text('#', M + 2, y + 2)
  doc.text('Critère', M + 10, y + 2)
  doc.text('Référence', M + 128, y + 2)
  doc.text('Réponse', W - M - 2, y + 2, { align: 'right' })
  y += 9

  questions.forEach((q, i) => {
    checkY(9)
    const rep = diagnostic?.reponses?.[i]
    const repLabel = rep === 10 ? 'OUI' : rep === 5 ? 'PARTIEL' : 'NON'
    const repColor: RGB = rep === 10 ? GREEN : rep === 5 ? AMBER : RED

    if (i % 2 === 0) {
      setFill(LIGHT)
      doc.rect(M, y - 4, W - M * 2, 8, 'F')
    }
    setTxt(GRAY)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(String(i + 1), M + 2, y)
    setTxt([30, 30, 30])
    doc.text(doc.splitTextToSize(q.titre, 110)[0], M + 10, y)
    setTxt(GRAY)
    doc.text(q.ref, M + 128, y)
    setTxt(repColor)
    doc.setFont('helvetica', 'bold')
    doc.text(repLabel, W - M - 2, y, { align: 'right' })
    doc.setFont('helvetica', 'normal')
    y += 8
  })

  // ══════════════════════════════════════════════
  // PAGE 4 — ANALYSE DES ÉCARTS
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('3. ANALYSE DES ÉCARTS ET RISQUES')

  const risques = [
    { label: 'Juridique',      now: 'Élevé',  nowC: RED,   j30: 'Critique', j30C: [127,29,29] as RGB, sans: 'Critique', sansC: [127,29,29] as RGB },
    { label: 'Financier',      now: 'Modéré', nowC: AMBER, j30: 'Élevé',    j30C: RED,                sans: 'Critique', sansC: [127,29,29] as RGB },
    { label: 'Réputationnel',  now: 'Modéré', nowC: AMBER, j30: 'Modéré',   j30C: AMBER,              sans: 'Élevé',    sansC: RED },
  ]

  setFill(BLUE)
  doc.rect(M, y - 3, W - M * 2, 8, 'F')
  setTxt(WHITE)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  const rHdrs = ['Risque', 'Maintenant', '30 jours', 'Sans action']
  const rXs = [M+2, M+45, M+90, M+135]
  rHdrs.forEach((h, i) => doc.text(h, rXs[i], y + 2))
  y += 9

  risques.forEach((r, i) => {
    checkY(9)
    if (i % 2 === 0) { setFill(LIGHT); doc.rect(M, y - 4, W - M * 2, 8, 'F') }
    setTxt([30, 30, 30]); doc.setFont('helvetica', 'bold'); doc.text(r.label, rXs[0], y)
    setTxt(r.nowC);  doc.text(r.now,        rXs[1], y)
    setTxt(r.j30C);  doc.text(r.j30 + ' ↑', rXs[2], y)
    setTxt(r.sansC); doc.text(r.sans,        rXs[3], y)
    doc.setFont('helvetica', 'normal')
    y += 8
  })

  y += 4
  doc.setFontSize(7.5)
  setTxt(GRAY)
  doc.text('Projection indicative basée sur les décisions CAI 2022–2024 · non un avis juridique', M, y)
  y += 10

  if (gapAnalyse) {
    addSectionTitle('Synthèse de l\'analyse des écarts', BLUE)
    const lines = doc.splitTextToSize(gapAnalyse.replace(/[#*]/g, '').substring(0, 800), W - M * 2)
    doc.setFontSize(8.5)
    setTxt([30, 30, 30])
    doc.setFont('helvetica', 'normal')
    lines.slice(0, 20).forEach((l: string) => {
      checkY(6)
      doc.text(l, M, y)
      y += 5.5
    })
  }

  // ══════════════════════════════════════════════
  // PAGE 5 — PLAN D'ACTION
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('4. PLAN D\'ACTION PRIORISÉ')

  const tachesIncluses: TaskData[] = plan?.incluses ?? plan?.tasks ?? []
  const groupes = [
    { prio: 'critique',  niveaux: ['legal'],    label: 'CRITIQUE — Action immédiate',    color: RED },
    { prio: 'important', niveaux: ['cai'],       label: 'IMPORTANT — Plan 90 jours',      color: AMBER },
    { prio: 'optionnel', niveaux: ['iso','rec'], label: 'OPTIONNEL — Budget disponible',  color: GRAY },
  ]

  for (const grp of groupes) {
    const taches = tachesIncluses.filter(t =>
      grp.niveaux.includes(t.niveau ?? '') || t.priorite === grp.prio,
    )
    if (!taches.length) continue

    checkY(14)
    setFill([...grp.color, 20] as unknown as RGB)
    setDraw(grp.color)
    doc.setLineWidth(0.3)
    doc.rect(M, y - 3, W - M * 2, 8, 'FD')
    setTxt(grp.color)
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'bold')
    doc.text(`${grp.label} (${taches.length} tâches)`, M + 3, y + 2)
    y += 10

    taches.forEach((t, i) => {
      checkY(8)
      if (i % 2 === 0) { setFill(LIGHT); doc.rect(M, y - 4, W - M * 2, 8, 'F') }
      setTxt([30, 30, 30])
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      const nom = t.titre ?? t.name ?? ''
      doc.text('• ' + doc.splitTextToSize(nom, 95)[0], M + 2, y)
      setTxt(GRAY)
      doc.text(t.articleLoi25 ?? '', M + 100, y)
      doc.text(`${t.duree ?? t.dur ?? 0}j`, M + 130, y)
      doc.text(t.role ?? '', M + 142, y)
      const cost = t.cout ?? t.cost ?? 0
      setTxt(t.mode === 'absorbe' ? GREEN : [30, 30, 30])
      doc.setFont('helvetica', 'bold')
      doc.text(t.mode === 'absorbe' ? '0 $' : fmt(cost), W - M - 2, y, { align: 'right' })
      doc.setFont('helvetica', 'normal')
      y += 8
    })
    y += 4
  }

  // ══════════════════════════════════════════════
  // PAGE 6 — GANTT SIMPLIFIÉ
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('5. PLANNING — DIAGRAMME DE GANTT')

  const tachesPlan = tachesIncluses.filter(t => t.moisFin)
  if (tachesPlan.length > 0) {
    const moisMax = Math.max(...tachesPlan.map(t => t.moisFin ?? 1), 1)
    const colW = Math.min(12, (W - M * 2 - 80) / moisMax)
    const rowH = 7

    setFill(BLUE)
    doc.rect(M, y - 3, 80, 8, 'F')
    setTxt(WHITE)
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.text('Tâche', M + 2, y + 2)

    for (let m = 1; m <= moisMax; m++) {
      const mx = M + 80 + (m - 1) * colW
      setFill(BLUE)
      doc.rect(mx, y - 3, colW, 8, 'F')
      setDraw(WHITE)
      doc.line(mx, y - 3, mx, y + 5)
      setTxt(WHITE)
      doc.text(`M${m}`, mx + colW / 2, y + 2, { align: 'center' })
    }
    y += 9

    tachesPlan.slice(0, 22).forEach((t, i) => {
      checkY(rowH + 2)
      if (i % 2 === 0) { setFill(LIGHT); doc.rect(M, y - 4, 80, rowH, 'F') }
      setTxt([30, 30, 30])
      doc.setFontSize(6.5)
      doc.setFont('helvetica', 'normal')
      doc.text(doc.splitTextToSize(t.titre ?? t.name ?? '', 74)[0], M + 2, y)

      const md = t.moisDebut ?? 1
      const mf = t.moisFin ?? md
      const bx = M + 80 + (md - 1) * colW
      const bw = (mf - md + 1) * colW
      const bc = PHASE_COLORS[t.phase ?? ''] ?? BLUE

      setFill(bc)
      doc.roundedRect(bx + 0.5, y - 3.5, bw - 1, rowH - 1, 1, 1, 'F')

      const pc: RGB = t.priorite === 'critique' || t.niveau === 'legal' ? RED
        : t.priorite === 'important' || t.niveau === 'cai' ? AMBER : GRAY
      setFill(pc)
      doc.rect(bx + 0.5, y - 3.5, 1.5, rowH - 1, 'F')
      y += rowH
    })

    if (planification) {
      y += 6
      doc.setFontSize(7.5)
      setTxt(GRAY)
      const sans = planification.dureeSansParallele ?? 0
      const avec = planification.dureeAvecParallele ?? planification.dureeOptimisee ?? 0
      const gain = planification.gainJours ?? 0
      doc.text(
        `Sans parallélisme : ${sans}j  →  Optimisé : ${avec}j  →  Gain : ${gain} jours économisés`,
        M, y,
      )
    }
  } else {
    doc.setFontSize(9)
    setTxt(GRAY)
    doc.text('Données Gantt non disponibles — complétez le diagnostic pour générer le planning.', M, y + 10)
    y += 20
  }

  // ══════════════════════════════════════════════
  // PAGE 7 — BUDGET DÉTAILLÉ
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('6. BUDGET DÉTAILLÉ')

  addRow('Budget disponible (client)', fmt(org.budget ?? 0), BLUE)
  addRow('Tâches absorbées (0 $ additionnel)',
    `${plan?.nbAbsorbed ?? plan?.nbAbsorbes ?? 0} tâches · 0 $`, GREEN, true)
  addRow('Tâches internalisées',
    `${plan?.nbInternes ?? 0} tâches`, BLUE)
  addRow('Tâches externalisées',
    `${plan?.nbExternes ?? 0} tâches`, GRAY, true)
  addRow('TOTAL budget utilisé', fmt(plan?.budgetUtilise ?? 0), BLUE)
  addRow('Budget restant', fmt(plan?.budgetRestant ?? 0), GREEN, true)
  addRow('Économies vs tout externaliser', fmt(plan?.savings ?? plan?.economiesTotal ?? 0), GREEN)

  const exclues: TaskData[] = plan?.exclues ?? plan?.excluded ?? []
  if (exclues.length > 0) {
    y += 6
    addSectionTitle('Tâches Phase 2 (hors budget actuel)', AMBER)
    exclues.forEach((t, i) => {
      checkY(8)
      if (i % 2 === 0) { setFill([255, 251, 235]); doc.rect(M, y - 4, W - M * 2, 8, 'F') }
      setTxt([30, 30, 30])
      doc.setFontSize(8)
      doc.text('• ' + doc.splitTextToSize(t.titre ?? t.name ?? '', 110)[0], M + 2, y)
      setTxt(AMBER)
      doc.setFont('helvetica', 'bold')
      doc.text(fmt(t.cout ?? t.cost ?? 0), W - M - 2, y, { align: 'right' })
      doc.setFont('helvetica', 'normal')
      y += 7
    })
    y += 4
    setTxt(AMBER)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    const totalPhase2 = exclues.reduce((s, t) => s + (t.cout ?? t.cost ?? 0), 0)
    doc.text(`Budget Phase 2 requis : ${fmt(totalPhase2)}`, W - M - 2, y, { align: 'right' })
  }

  // ══════════════════════════════════════════════
  // PAGE 8 — SOURCES ET AVERTISSEMENT
  // ══════════════════════════════════════════════
  newPage()
  addSectionTitle('7. AVERTISSEMENT ET SOURCES')

  const disclaimerLines = [
    'Ce rapport est généré à titre informatif uniquement et ne constitue pas un avis juridique.',
    'Les estimations de coût et de durée présentent une marge d\'incertitude de ±20 %.',
    'Les amendes affichées sont les maximums légaux — les montants réels dépendent des circonstances.',
    '',
    'Sources légales :',
    '• Loi 25 (L.R.Q., c. P-39.1) — legisquebec.gouv.qc.ca',
    '• Commission d\'accès à l\'information (CAI) — cai.gouv.qc.ca',
    '',
    'Sources méthodologiques :',
    '• PMI PMBOK Guide — Estimation paramétrique',
    '• ISO 27001:2022 — SMSI · NIST CSF v2.0',
    '• DigiTrust · ISMS.online — Benchmarks ISO 27001',
    '',
    'Sources tarifaires (marché Québec 2025) :',
    '• Glassdoor Canada · Hays Canada · Robert Half QC · PayScale',
    '',
    `Données au : ${fmtDate()}`,
    'Marge d\'incertitude : ±20 %',
    '',
    'Pour toute question légale, consultez un avocat spécialisé en protection des données.',
    'Commission d\'accès à l\'information : cai.gouv.qc.ca · 1 888 528-7741',
  ]

  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'normal')
  disclaimerLines.forEach(line => {
    checkY(6)
    setTxt(line.startsWith('•') ? [30, 30, 30] : GRAY)
    doc.text(line, M, y)
    y += line === '' ? 3 : 6
  })

  addFooter()

  // ══════════════════════════════════════════════
  // ENREGISTREMENT
  // ══════════════════════════════════════════════
  const safeName = org.nom.replace(/[^a-zA-Z0-9\-_]/g, '-')
  const dateStr = new Date().toISOString().split('T')[0]
  doc.save(`Conformite-LOI25-${safeName}-${dateStr}.pdf`)
}
