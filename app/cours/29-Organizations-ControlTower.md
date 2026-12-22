# Section 29 : AWS Organizations et Control Tower

## L'idée

Les vraies entreprises n'utilisent pas un seul compte AWS — elles en ont des dizaines : un par équipe, par environnement, par projet, car les comptes sont la frontière d'isolation la plus forte qu'AWS propose. **AWS Organizations** sert à les rassembler : un **compte de gestion** (management account) au sommet, et tous les autres comptes (**comptes membres**) suspendus à un arbre : **Root → OU (Organizational Units) → comptes**.

Pensez à un immeuble de bureaux. Le compte de gestion est le propriétaire de l'immeuble. Chaque OU est un étage (étage Production, étage Sandbox), chaque compte est un bureau sur cet étage. Le propriétaire peut afficher des règles sur n'importe quel étage — « pas de flamme nue à l'étage 3 » — et chaque bureau de cet étage doit les respecter, *quelle que soit la politique de son propre bureau*. Ces règles d'immeuble sont les **SCP**.

```text
 Root
  ├─ Compte de gestion (SCP ne s'y appliquent PAS)
  ├─ OU Production ── SCP: interdit régions hors eu-west-1
  │     ├─ Compte App-A
  │     └─ Compte App-B
  └─ OU Sandbox ───── SCP: interdit de désactiver CloudTrail
        └─ Compte Dev-1

 Permission effective = SCP autorise  ET  IAM autorise
```

## Concepts de base

**Consolidated billing (facturation consolidée)** — toute l'organisation reçoit **une seule facture**, payée par le compte de gestion. Mieux : l'usage est **mutualisé pour les remises de volume**, et les **Reserved Instances et Savings Plans sont partagés entre comptes** par défaut : si le compte A a acheté une RI qu'il n'utilise pas, l'instance correspondante du compte B bénéficie de la remise. « Plusieurs comptes, une seule facture et des remises partagées » → facturation consolidée d'Organizations.

**SCP (Service Control Policies)** — le favori de l'examen. Trois faits à graver :

- Les SCP sont des **PLAFONDS de permissions**, pas des octrois. Elles définissent le *maximum* de ce que les identités d'un compte **peuvent possiblement faire** — elles **ne donnent jamais** de permission. Un utilisateur a toujours besoin d'une politique IAM qui autorise l'action.
- **Permission effective = la SCP l'autorise ET IAM l'autorise.** Un seul refus = refusé.
- Elles s'attachent au **Root, aux OU ou à des comptes individuels** et se propagent vers le bas de l'arbre. Usage classique : garde-fous en refus explicite — « empêcher chaque compte d'utiliser des régions hors eu-west-1 », « empêcher quiconque de désactiver CloudTrail ».

LE piège : **les SCP ne s'appliquent PAS au compte de gestion.** Le propriétaire de l'immeuble est exempté des règles de l'immeuble. Si une question dit « la restriction doit aussi s'appliquer au compte de gestion », une SCP seule ne peut pas le faire — c'est précisément ce qui est testé. (Corollaire de bonne pratique : ne pas faire tourner de charges de travail dans le compte de gestion.)

Un second schéma sournois : *« Un utilisateur a AdministratorAccess dans un compte membre mais reçoit Access Denied. »* Rien n'est cassé — **vérifiez la SCP** de son compte ou de son OU.

**Control Tower** — Organizations fournit l'arbre brut ; **Control Tower est la mise en place automatisée et opinionnée par-dessus**. Il construit une **landing zone** (un environnement multi-comptes pré-architecturé avec journalisation, comptes d'audit, SSO), et fournit :

| Élément | Ce qu'il fait |
|---|---|
| **Account Factory** | Création en libre-service de **nouveaux comptes standardisés et préconfigurés** |
| **Garde-fous préventifs** | Implémentés comme des **SCP** — *bloquent* les actions interdites |
| **Garde-fous détectifs** | Implémentés comme des **règles AWS Config** — *détectent et signalent* les violations après coup |

> **Note de mise à jour :** AWS appelle désormais ces garde-fous des « contrôles » (controls), avec trois comportements : préventif (SCP, et aussi RCP), détectif (règles Config) et proactif (CloudFormation Hooks, avant le déploiement). L'examen utilise encore souvent « guardrails ».

Phrase signal : « mettre en place / automatiser un **environnement multi-comptes gouverné et sécurisé** avec les bonnes pratiques » → **Control Tower**. Si la question ne parle que de regrouper des comptes ou de facturation, Organizations seul suffit.

**RAM (Resource Access Manager)** — partage de vraies **ressources** entre comptes sans les dupliquer : **sous-réseaux VPC** (plusieurs comptes lançant dans un VPC partagé), **Transit Gateways**, **règles Route 53 Resolver**, configurations License Manager. « Éviter de reconstruire le même réseau dans chaque compte » → RAM.

## Patterns de questions

> *« Empêcher tous les comptes de l'organisation de lancer des ressources hors des régions approuvées »* → **SCP sur le root/une OU** (plafond à l'échelle de l'organisation = SCP)

> *« Une SCP refuse une action, pourtant le compte de gestion peut quand même l'effectuer — pourquoi ? »* → **Les SCP ne s'appliquent pas au compte de gestion** (le piège de l'exemption)

> *« De nouvelles équipes ont besoin de comptes AWS livrés préconfigurés avec des bases de sécurité, en libre-service »* → **Control Tower Account Factory** (distribution de comptes standardisés)

> *« L'entreprise veut une facture unique et partager les remises Reserved Instance entre comptes »* → **Facturation consolidée d'Organizations** (usage mutualisé, RI/SP partagés)

> *« Plusieurs comptes doivent utiliser les mêmes sous-réseaux VPC / un Transit Gateway central »* → **AWS RAM** (partager, ne pas dupliquer)

> *« Un utilisateur IAM a une politique admin complète dans un compte membre mais est refusé — que vérifier ? »* → **La SCP** (le plafond l'emporte sur l'autorisation IAM)

> *« Mettre en place automatiquement un environnement multi-comptes suivant les bonnes pratiques AWS »* → **Control Tower** (landing zone + garde-fous)

> *« Garde-fou qui signale les ressources non conformes mais n'empêche pas la création »* → **Garde-fou détectif** (règle Config ; préventif = SCP = bloque)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Bloquer des actions à l'échelle de l'org / par OU | SCP |
| Une SCP accorde des permissions ? | Jamais — plafond seulement (il faut aussi une autorisation IAM) |
| SCP vs compte de gestion | Ne s'applique pas — exempté |
| Une facture, remises RI/SP partagées | Facturation consolidée |
| Mise en place multi-comptes gouvernée et automatisée | Control Tower |
| Nouveaux comptes standardisés en libre-service | Account Factory |
| Garde-fou préventif | SCP (bloque) |
| Garde-fou détectif | Règle Config (signale) |
| Partager sous-réseaux / TGW / règles resolver | RAM |
| Admin refusé dans un compte membre | Vérifier la SCP |

La gouvernance dit quels comptes peuvent faire quoi — la couche suivante consiste à laisser les équipes lancer en sécurité uniquement de l'infrastructure pré-approuvée, ce qui est le travail de Service Catalog.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
