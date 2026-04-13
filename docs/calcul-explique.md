# Moteur d'estimation paramétrique — Explication détaillée

> Source : `src/lib/calcul.ts`
> Auteur : Christine Njall
> Module principal du système Complyo — calcule le plan de conformité optimal.

---

## Vue d'ensemble

Ce fichier contient le cœur algorithmique de Complyo. Il prend en entrée :
- Un référentiel de tâches (Loi 25 et/ou ISO 27001)
- Les paramètres de l'organisation (taille, budget, compétences internes)
- Les facteurs d'ajustement (sf, cf, mf) calculés par `scores.ts`

Et produit en sortie un **plan de conformité optimal** : quelles tâches faire, dans quel ordre, à quel coût, avec quel mode d'exécution.

---

## Section 1 : Types et interfaces

```typescript
export type Strategy  = 'obligations' | 'cost' | 'duration'
export type TaskMode  = 'absorbe' | 'interne' | 'interne_optimise' | 'externe' | 'externe_obligatoire'
```

**Stratégies de priorisation :**
- `obligations` — les tâches légales obligatoires passent en premier (défaut)
- `cost` — trie par coût croissant (minimise les sorties de fonds)
- `duration` — trie par durée croissante (termine le plus de tâches rapidement)

**Modes d'exécution :**
- `absorbe` — fait par un employé existant, coût réel = 0 $ (valorisation comptable seulement)
- `interne` — employé interne, payé au taux interne (moins cher que l'externe)
- `interne_optimise` — était prévu en externe mais rebasculé en interne pour respecter le budget
- `externe` — confié à un consultant/cabinet externe
- `externe_obligatoire` — doit être externe (ex. audits ISACA, indépendance requise par Art. 12 Loi 25)

---

## Section 2 : `CostedTask` — tâche enrichie avec son coût

```typescript
export interface CostedTask extends RawTask {
  dur:              number    // durée ajustée en jours ouvrables
  useExt:           boolean   // true si exécutée par un externe
  costZero:         boolean   // true si mode absorbé (0 $)
  costExt:          number    // coût si externe
  costInt:          number    // coût si interne
  cost:             number    // coût réel selon le mode choisi
  valorisation:     number    // valeur comptable si absorbé
  mode:             TaskMode  // mode optimal calculé
  reason:           string    // justification humaine du choix
  economie:         number    // gain vs l'alternative
  coutAlternatif:   number | null
  rebasculee:       boolean   // true si rebascule ext→int pour budget
}
```

Chaque tâche brute (`RawTask`) est enrichie par `tCost()` avec toutes les informations de coûtage. Le champ `reason` sert à expliquer le choix à l'utilisateur dans l'interface.

---

## Section 3 : `getSizeClass` — classification par taille

```typescript
export function getSizeClass(emp: string): SizeClass {
  if (!emp || emp === '1-10' || emp === '11-50') return 'small'
  if (emp === '51-250') return 'medium'
  return 'large'
}
```

**Logique :** Convertit la tranche d'effectif en 3 classes. Les seuils correspondent aux définitions de Statistique Canada pour les PME québécoises :
- `small` = moins de 50 employés
- `medium` = 51 à 250
- `large` = plus de 250

Cela conditionne les valeurs par défaut (délai, ressources) et les règles d'externalisation forcée.

---

## Section 4 : `getSizeDefaults` — valeurs par défaut

```typescript
export function getSizeDefaults(emp: string): { months: number; emp: number } {
  const sc = getSizeClass(emp)
  if (sc === 'small')  return { months: 6,  emp: 2 }
  if (sc === 'medium') return { months: 12, emp: 3 }
  return                      { months: 15, emp: 5 }
}
```

**Logique :** Une PME de 20 personnes n'a ni les mêmes délais ni les mêmes ressources qu'une organisation de 3000 employés. Ces valeurs par défaut sont calibrées sur les données empiriques des projets de conformité Loi 25 documentés par la CAI.

---

## Section 5 : `tCost` — le cœur de l'optimiseur coût-mode

C'est la fonction la plus importante du système. Elle décide **comment** exécuter chaque tâche au moindre coût.

### Formule de durée ajustée

```typescript
const dur = Math.max(1, Math.round(t.avg * fac.sf * fac.cf * fac.mf))
```

- `t.avg` = durée moyenne de référence (en jours ouvrables)
- `fac.sf` = facteur de taille × transferts (0.8 à 1.44)
- `fac.cf` = facteur de complexité TI (1.0 à 1.5)
- `fac.mf` = facteur de maturité (0.7 à 1.5)

Le `max(1, ...)` garantit qu'aucune tâche ne dure 0 jour.

### Calcul des coûts bruts

```typescript
const costExt = Math.round(dur * r.e * t.res)  // taux externe × jours × ressources
const costInt = Math.round(dur * r.i * t.res)  // taux interne × jours × ressources
```

Les taux (`RATES`) viennent de `loi25.ts` et sont calibrés sur le marché québécois (ex. Juriste : 600 $/j externe, 450 $/j interne).

### Arbre de décision (4 options)

**Option A — Absorbé (coût = 0 $) :**
```typescript
const canAbsorb = !forceExt && !sizeForceExt && t.res === 1 &&
  availableInternally(t.role, skills) &&
  (sc === 'small' ? (t.type === 'simple' || t.type === 'analysis') : t.type === 'simple')
```

Conditions : la compétence existe en interne, une seule ressource suffit, la tâche est simple (ou d'analyse pour les petites orgs), et pas d'externalisation obligatoire. Résultat : la tâche est « absorbée » dans les attributions habituelles de l'employé.

**Option B — Externe obligatoire :**
Certaines tâches (audits ISACA, évaluations d'indépendance) doivent être faites par un tiers pour des raisons légales (Art. 12 Loi 25). D'autres sont recommandées en externe pour les organisations moyennes/grandes (expertise spécialisée).

**Option C — Compétence interne disponible, comparer les deux :**
Si l'organisation a la compétence, on compare `costInt` vs `costExt` et on prend le moins cher.

**Option D — Aucune compétence interne → externe par défaut.**

---

## Section 6 : `schedule` — ordonnancement RCPSP+CPM

```typescript
export function schedule(tasks: CostedTask[], maxEmp: number): ScheduledTask[] {
  const planTasks = tasks.map(t => ({ id: t.id, name: t.name, dur: Math.max(1, t.dur), dep: t.dep }))
  const { planning } = planifier(planTasks, maxParallel)
  // ...
}
```

**Logique :** Délègue à `planificateur.ts` qui implémente un algorithme RCPSP (Resource-Constrained Project Scheduling Problem) avec chemin critique (CPM). Respecte :
- Les **dépendances** entre tâches (une tâche ne démarre qu'après la fin de ses prédécesseurs)
- La **contrainte de ressources** (pas plus de `maxEmp` tâches en parallèle)

Chaque tâche reçoit un `start` et `end` en jours ouvrables.

---

## Section 7 : `monthlyBreakdown` — ventilation mensuelle des coûts

```typescript
export function monthlyBreakdown(sched: ScheduledTask[]): number[] {
  sched.forEach(t => {
    for (let m = 0; m < nm; m++) {
      const ms = m * WD, me = (m + 1) * WD
      const ov = Math.max(0, Math.min(t.end, me) - Math.max(t.start, ms))
      if (ov > 0 && t.dur > 0) costs[m] += t.cost * (ov / t.dur)
    }
  })
}
```

**Logique :** Pour chaque mois, calcule la fraction de chaque tâche qui tombe dans ce mois (prorata temporis). `WD` = jours ouvrables par mois (environ 22). Cela produit un profil de décaissement réaliste pour le graphique de trésorerie dans l'interface.

---

## Section 8 : `computeSuggestions` — recommandations d'optimisation

Génère jusqu'à 3 suggestions :

1. **Compétence manquante** — si ajouter un juriste/TI/RH ferait passer des tâches en mode absorbé (économie directe)
2. **Augmentation budgétaire** — le montant minimal pour couvrir les prochaines obligations légales exclues
3. **Étalement temporel** — +25 % de durée pour réduire le décaissement mensuel

Les suggestions sont calculées par simulation (on rejoue `tCost` avec les paramètres modifiés et on compare).

---

## Section 9 : `buildOptimalPlan` — point d'entrée principal

Orchestre les 6 étapes du pipeline :

### Étape 1 : Mode optimal de chaque tâche
```typescript
const costed = tasks.map(t => tCost(t, fac, 'auto', empSize, skills))
```

### Étape 2 : Tri selon la stratégie
```typescript
const sorted = [...costed].sort((a, b) => {
  if (strategy === 'obligations') {
    // Priorité légale (legal > cai > iso > rec), puis coût ASC
  }
})
```

### Étape 3 : Remplissage du budget (knapsack avec rebascule)

Parcourt les tâches triées et les inclut tant que le budget le permet. Si une tâche externe dépasse le budget restant mais que la compétence interne existe, elle est **rebasculée** en mode `interne_optimise` (moins cher). Sinon, elle est exclue.

### Étape 4 : Liste des exclusions

Les tâches non retenues sont documentées avec le montant manquant pour les inclure.

### Étape 5 : Ordonnancement RCPSP

Les tâches retenues sont ordonnancées avec le planificateur (dépendances + contrainte de parallélisme).

### Étape 6 : Métriques agrégées

Calcul des KPI : budget utilisé/restant, nombre de tâches par mode, couverture des obligations légales, gain de parallélisation (Gantt), économie vs tout-externe.

---

## Résumé des formules clés

| Formule | Description |
|---------|-------------|
| `dur = max(1, round(avg × sf × cf × mf))` | Durée ajustée d'une tâche |
| `costExt = dur × taux_ext × nb_ressources` | Coût si confié à un externe |
| `costInt = dur × taux_int × nb_ressources` | Coût si fait en interne |
| `economie = \|costExt - costInt\|` | Gain du mode choisi vs alternative |
| `monthly[m] = Σ(cost × overlap/dur)` | Ventilation prorata temporis |
| `gainJours = durée_séquentielle - durée_parallèle` | Gain de l'ordonnancement |

---

## Dépendances

- `loi25.ts` → référentiel de tâches, taux horaires, constantes
- `scores.ts` → calcul des facteurs sf, cf, mf
- `planificateur.ts` → algorithme RCPSP (ordonnancement sous contraintes)
