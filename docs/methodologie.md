# Methodologie d'estimation parametrique — Complyo

## Approche

Complyo utilise une methode d'estimation parametrique inspiree des modeles COCOMO II
et SLIM, adaptee au domaine de la conformite reglementaire. Plutot que d'estimer
les couts de developpement logiciel, le modele estime les **durees et couts de mise
en conformite** a la Loi 25 (Quebec) et ISO 27001:2022.

## Formule principale

```
Duree ajustee = Temps de base x Facteur taille x Facteur complexite TI x Facteur maturite
```

Ou :
- **Temps de base** (`avg`) : duree moyenne de reference en jours ouvrables, calibree
  sur les donnees empiriques de projets de conformite documentes par la CAI
- **Facteur taille** (`sf`) : combine la taille de l'organisation et la portee des
  transferts de donnees (sfMap x tfMap)
- **Facteur complexite TI** (`cf`) : reflete la complexite de l'infrastructure
  informatique (1.0 simple a 1.5 critique)
- **Facteur maturite** (`mf`) : inversement proportionnel au score de maturite
  organisationnelle (0.7 avance a 1.5 faible)

## Marge d'incertitude

Toutes les estimations sont presentees avec une marge de +/- 20 %, ce qui correspond
a un intervalle de confiance de type classe 3 selon la classification AACE.

## Optimisation cout-mode

Pour chaque tache, le systeme evalue 4 modes d'execution et choisit le moins couteux :
1. **Absorbe** — fait par un employe existant (cout = 0 $)
2. **Interne** — employe interne au taux interne
3. **Externe** — consultant au taux externe
4. **Externe obligatoire** — impose par la loi (audits ISACA, Art. 12 Loi 25)

## Ordonnancement

Les taches sont ordonnancees via un algorithme RCPSP (Resource-Constrained Project
Scheduling Problem) avec chemin critique (CPM), qui respecte les dependances entre
taches et la contrainte de ressources humaines disponibles.

## Reference

La methodologie complete est documentee dans le document :
"Methodologie Complyo v3 — Estimation parametrique de la conformite reglementaire"
joint au memoire de maitrise.
