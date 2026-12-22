# Section 31 : Outils de gestion des coûts

## L'idée

Les outils de facturation AWS se ressemblent tous. Pensez donc à votre facture AWS comme à un budget de ménage. Un outil est l'**appli bancaire** où l'on regarde où est parti l'argent (Cost Explorer). Un autre est l'**alarme de dépenses** sur votre téléphone (Budgets). Un autre est la **boîte à chaussures de tous les tickets de caisse bruts** (Cost & Usage Report). Un autre est votre **conjoint méfiant** qui remarque que vous avez dépensé le triple de d'habitude en plats à emporter (Anomaly Detection). Un autre est le **coach sportif** qui vous dit que votre abonnement à la salle est trop gros pour votre usage (Compute Optimizer). L'examen ne vous demande jamais de maîtriser l'un d'eux : il vous demande de **choisir le bon outil à partir d'un verbe**.

## Le zoo des outils

| Outil | En une phrase | Mots-signaux |
|---|---|---|
| **Cost Explorer** | Visualiser et filtrer les dépenses **passées**, **prévoir ~12 mois** à l'avance, obtenir des **recommandations d'achat de RI/Savings Plans** | "analyze," "visualize," "which service drives the bill" |
| **AWS Budgets** | Définir des seuils de coût ou d'usage ; **alerter** (ou déclencher des actions) quand le réel/prévu les franchit | "notify," "alert at 80%," "exceeds" |
| **Cost & Usage Report (CUR)** | Les données de facturation **les plus détaillées** (ligne par ligne), livrées **dans S3**, interrogées avec **Athena** (ou QuickSight) | "granular," "most detailed," "line items," "SQL" |
| **Cost Anomaly Detection** | Le **machine learning** surveille les dépenses et alerte sur les **pics inhabituels** — aucun seuil nécessaire | "unexpected," "unusual," "anomaly" |
| **Compute Optimizer** | **Recommandations de dimensionnement (rightsizing)** par ML pour EC2, volumes EBS, Lambda, ASG | "overprovisioned," "rightsize," "recommend instance size" |
| **Cost Allocation Tags** | Étiqueter les ressources (équipe/projet), puis découper les coûts par tag — doivent être **activés dans la console Billing** | "cost per team/department/project," "chargeback" |

Deux notes de bas de page :
- Les **Savings Plans / Reserved Instances** sont les *remises d'engagement* elles-mêmes (vues avec la tarification EC2) — Cost Explorer est l'endroit où AWS **recommande** de les acheter d'après votre historique.
- **Billing Conductor** — petite phrase de niche : construire des vues/tarifs de facturation *personnalisés* (pro forma) pour présenter les coûts à des groupes internes ou à des clients.

LE piège : **Budgets alerte, Explorer analyse.** Si le scénario veut une *notification quand les dépenses atteignent X %*, Cost Explorer est le leurre — il a des prévisions mais ne vous prévient pas. Dans l'autre sens, Budgets ne donnera pas de jolies ventilations historiques.

Seconde nuance à retenir : les tags n'aident pas la facturation **rétroactivement ni automatiquement** — un cost allocation tag n'apparaît dans les données de facturation **qu'après son activation**, et seulement pour l'usage à partir de ce moment.

**La ligne de décision :** **VOIR** les dépenses → Cost Explorer. **ALERTER** sur les dépenses → Budgets. **Détail BRUT** → CUR + Athena. Dépenses **INHABITUELLES** → Anomaly Detection. **DIMENSIONNER** → Compute Optimizer. **Refacturation par équipe** → Cost Allocation Tags.

```text
 Ma facture AWS
   |
   +-- je veux VOIR / prévoir ------------> Cost Explorer
   +-- je veux être PRÉVENU (seuil) ------> AWS Budgets
   +-- je veux le détail BRUT (SQL) ------> CUR --> S3 --> Athena
   +-- je veux détecter l'INHABITUEL -----> Cost Anomaly Detection (ML)
   +-- je veux DIMENSIONNER -------------> Compute Optimizer
   +-- je veux répartir par ÉQUIPE ------> Cost Allocation Tags (activer !)
```

## Patterns de questions

> *"Recevoir une notification quand les dépenses prévues atteignent 80 % du budget mensuel"* → **AWS Budgets** (seuil + notification = Budgets, à chaque fois)

> *"La finance doit attribuer les coûts AWS à des équipes et projets individuels"* → **Cost Allocation Tags** (taguer, activer dans billing, découper la facture)

> *"Les analystes ont besoin des données de facturation les plus granulaires, interrogeables en SQL standard"* → **CUR + Athena** (les lignes détaillées arrivent dans S3 ; Athena fournit le SQL)

> *"Identifier les instances EC2 surdimensionnées et obtenir des recommandations de taille"* → **Compute Optimizer** (rightsizing par ML)

> *"Être alerté des pics de dépenses inattendus sans définir de seuils"* → **Cost Anomaly Detection** (le ML apprend le 'normal', signale l'étrange)

> *"Comprendre quel service a causé la hausse de la facture du mois dernier et prévoir le prochain trimestre"* → **Cost Explorer** (visualiser l'historique + prévision à 12 mois)

> *"Décider quel montant d'engagement Savings Plan acheter"* → **Recommandations Cost Explorer** (basées sur votre usage historique)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Visualiser / analyser les dépenses, prévoir | Cost Explorer |
| Alerte à X % du budget | AWS Budgets |
| Le plus détaillé / lignes / SQL | CUR + Athena |
| Pic inhabituel, détection ML | Cost Anomaly Detection |
| Rightsizing EC2/EBS/Lambda | Compute Optimizer |
| Coût par équipe / refacturation | Cost Allocation Tags (activer d'abord) |
| Conseil d'achat RI / Savings Plan | Cost Explorer |
| Vues de facturation internes personnalisées | Billing Conductor |

Cela clôt le coin gouvernance-et-coûts de l'examen — à partir de là, tout scénario sur « qui paie, qui voit, qui est prévenu » doit ressembler à associer des verbes à des distributeurs automatiques.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
