# Section 28 : CloudFormation

## L'idée

Imaginez que vous réussissiez un gâteau spectaculaire en improvisant — une pincée de ci, un tourbillon de ça. Maintenant, refaites-en un identique la semaine prochaine. Impossible : vous ne l'avez jamais écrit. Cliquer partout dans la console AWS, c'est cuisiner en improvisant. **CloudFormation, c'est la recette écrite** : vous décrivez toute votre infrastructure — VPC, EC2, RDS, rôles IAM, tout — dans un **template YAML ou JSON**, et AWS la « cuisine » pour vous. Une instance en fonctionnement d'une recette s'appelle une **stack**.

C'est de l'**Infrastructure as Code (IaC)** : les templates vivent dans le contrôle de version, se déploient à l'identique en dev/test/prod ou dans une nouvelle région, et se suppriment proprement en une commande. Si la création échoue en cours de route, CloudFormation **annule automatiquement (rollback) par défaut** — pas de gâteau à moitié cuit oublié dans le four.

```text
  Template (YAML/JSON) ──► CloudFormation ──► Stack
   Parameters                                   ├─ VPC
   Mappings                                     ├─ EC2
   Conditions                                   ├─ RDS
   Resources (obligatoire)                      └─ IAM Role
   Outputs ──(Export)──► autre stack via Fn::ImportValue
   Échec en cours de création ──► rollback automatique
```

## Anatomie d'un template (connaître les noms des sections)

| Section | Rôle |
|---|---|
| **Parameters** | Entrées au moment du déploiement (taille d'instance, nom d'environnement) |
| **Mappings** | Tables de correspondance, ex. le bon ID d'AMI par région |
| **Conditions** | Logique « ne créer ceci qu'en prod » |
| **Resources** | **La seule section OBLIGATOIRE** — ce qui est réellement construit |
| **Outputs** | Valeurs à exposer après création ; **Exportez**-les et une autre stack les lit avec **Fn::ImportValue** (références inter-stacks) |

Fonctions intrinsèques en une ligne : **!Ref** = référencer un paramètre/une ressource, **!GetAtt** = récupérer un attribut d'une ressource (comme le DNS d'une instance), **!Sub** = substituer des variables dans une chaîne.

## Fonctionnalités → scénarios (le cœur de l'examen)

- **Change Sets** — un **aperçu** exact de ce qu'une mise à jour créerait/modifierait/supprimerait *avant* de l'appliquer. « L'équipe veut voir d'abord ce que fera la mise à jour d'une stack » → Change Set.
- **Stack Policies** — protègent des ressources précises d'une stack **contre toute modification par les mises à jour de la stack**.
- **Drift Detection** — répond à « quelqu'un a-t-il modifié nos ressources à la main dans la console ? ». Compare la réalité au template. « Détecter des modifications manuelles » → Drift Detection.
- **StackSets** — déploient **un template dans de NOMBREUX comptes et régions** en une seule opération. « Déployer une base de sécurité sur toute l'organisation » → StackSets.
- **Nested Stacks** — des stacks dans des stacks ; empaquetez des patterns communs (un VPC standard, par exemple) en composants réutilisables.
- **DeletionPolicy** — instruction par ressource lors de la suppression de la stack : **Retain** (conserver la ressource) ou **Snapshot** (faire un snapshot d'abord — fonctionne pour RDS, EBS, etc.). « Garder la base de données quand la stack est supprimée » → DeletionPolicy: Retain.

LE piège : les modifications manuelles dans la console sur des ressources gérées par une stack ne mettent pas à jour le template — elles créent du *drift*, et la prochaine mise à jour de la stack peut les écraser. Le remède : la Drift Detection (pour le trouver) et la discipline (pour l'éviter).

**CDK en une ligne :** le Cloud Development Kit permet d'écrire l'infrastructure en **Python/TypeScript/Java**, ce qui est *compilé en templates CloudFormation*. « Les développeurs veulent définir l'infrastructure dans un vrai langage de programmation avec boucles et logique » → **CDK**.

**Contraste avec Elastic Beanstalk :** Beanstalk est une automatisation taillée pour les applis web — vous lui donnez du code, il construit la pile web standard (et utilise CloudFormation en dessous). CloudFormation lui-même peut construire **n'importe quelle** infrastructure, sous n'importe quelle forme. Beanstalk = menu du jour ; CloudFormation = tout le supermarché.

## Patterns de questions

> *« L'équipe doit examiner les changements qu'une mise à jour de template va produire avant de l'appliquer »* → **Change Sets** (aperçu = change set, toujours)

> *« Déployer des ressources de sécurité/conformité standardisées dans tous les comptes d'une organisation, sur plusieurs régions »* → **CloudFormation StackSets** (un template → plusieurs comptes/régions)

> *« S'assurer que la base RDS n'est pas supprimée quand la stack est démontée »* → **DeletionPolicy: Retain** (ou Snapshot si l'on veut une copie finale)

> *« Déterminer si quelqu'un a modifié manuellement des ressources de la stack via la console »* → **Drift Detection** (différence template vs réalité)

> *« Les développeurs préfèrent définir l'infrastructure en TypeScript/Python plutôt qu'en YAML »* → **AWS CDK** (du code qui compile en CloudFormation)

> *« Déployer des environnements identiques de façon répétée dans plusieurs régions sans étape manuelle »* → **Templates CloudFormation** (l'argument central de l'IaC)

> *« Empêcher les mises à jour accidentelles d'une ressource critique pendant les mises à jour de stack »* → **Stack Policy** (protection contre les mises à jour au sein d'une stack)

> *« Réutiliser un pattern VPC commun dans de nombreux templates »* → **Nested Stacks** (modulariser la recette)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Aperçu des changements avant mise à jour | Change Sets |
| Plusieurs comptes + régions, un template | StackSets |
| Garder les données à la suppression de la stack | DeletionPolicy Retain / Snapshot |
| Détecter des modifications manuelles en console | Drift Detection |
| Infra en Python/TypeScript | CDK |
| Protéger une ressource pendant les mises à jour | Stack Policy |
| Composants de template réutilisables | Nested Stacks |
| Partager des valeurs entre stacks | Outputs + Export / ImportValue |
| Seule section obligatoire du template | Resources |
| Création échouée | Rollback automatique (par défaut) |

Vous savez maintenant déployer de l'infrastructure sur de nombreux comptes — reste la question de qui gouverne tous ces comptes : c'est le territoire d'Organizations et Control Tower.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
