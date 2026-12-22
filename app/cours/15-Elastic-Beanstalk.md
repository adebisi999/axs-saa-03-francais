# Section 15 : Elastic Beanstalk

## L'idée

Elastic Beanstalk, c'est AWS qui dit : **« voici mon code, débrouillez-vous pour le reste. »**

Voyez cela comme emménager dans un **appartement entièrement meublé**. Vous pourriez acheter un terrain, couler des fondations et tirer l'électricité vous-même (EC2 brut + ASG + ALB montés à la main) — ou vous pourriez simplement arriver avec votre valise (votre code) alors que tout est déjà prêt. Mais voici la différence clé avec un hôtel : **vous gardez les clés de toutes les pièces**. Vous pouvez déplacer les meubles, changer les appareils — rien n'est verrouillé.

Concrètement : vous téléversez votre code — **Java, Python, Node.js, .NET, Go, Ruby, PHP ou Docker** — et Beanstalk provisionne automatiquement des **instances EC2, un Auto Scaling Group, un Load Balancer et la supervision CloudWatch**. Vous n'en avez configuré aucun, mais vous *pouvez* les voir et les ajuster tous.

Deux faits d'identité essentiels pour l'examen :

- **EB est un orchestrateur, PAS une boîte noire.** Vous conservez le **plein contrôle des ressources sous-jacentes**. La formule que l'examen adore : *« déployer rapidement une application web sans gérer l'infrastructure MAIS en gardant le contrôle des ressources. »* Cette phrase = Beanstalk.
- **EB lui-même est gratuit** — vous ne payez que les ressources qu'il crée (EC2, ALB, etc.).

Les ajustements de configuration vivent dans **`.ebextensions`** — des fichiers YAML/JSON dans votre bundle de code qui personnalisent l'environnement (paquets, variables d'env, ressources).

Il existe aussi un **environnement Worker** : au lieu de servir du trafic web, il récupère des tâches dans une **file SQS** — la couche de traitement en arrière-plan de votre application.

## LE tableau testé : les politiques de déploiement

Ce tableau est le fait Beanstalk le plus testé. Apprenez à associer contrainte → ligne.

| Politique | Fonctionnement | Interruption ? | Capacité pendant le déploiement | Surcoût ? | Rollback | À choisir quand... |
|---|---|---|---|---|---|---|
| **All at once** | Met à jour toutes les instances simultanément | **OUI** | Tombe brièvement à zéro | Non | Redéployer l'ancienne version (lent) | Le plus rapide ; **dev/test, interruption acceptable** |
| **Rolling** | Met à jour par lots, lot après lot | Non | **Réduite** (un lot est toujours à l'arrêt) | **Non** | Lent (re-dérouler les lots) | **Pas d'interruption + pas de surcoût** |
| **Rolling with additional batch** | Lance d'abord un lot supplémentaire, puis déroule | Non | **Pleine capacité MAINTENUE** | Faible (un lot en plus) | Lent | Impossible d'accepter une capacité réduite |
| **Immutable** | Construit une **flotte entièrement neuve** à côté de l'ancienne, bascule quand elle est saine | Non | Pleine | Double, brièvement | **Le plus sûr : supprimer la nouvelle flotte** | Production, **rollback le plus sûr** |
| **Blue/Green** | Clone tout l'**environnement**, le teste, puis **échange les CNAME DNS** | Non | Pleine | Double tant que les deux existent | **Instantané : rééchanger le CNAME** | Tester la nouvelle version sur une vraie URL, bascule instantanée |

Fiche contrainte → réponse :
- « Le plus rapide, interruption acceptable » → **All at once**
- « Pas d'interruption, pas de coût supplémentaire » → **Rolling**
- « Doit maintenir la pleine capacité » → **Rolling with additional batch**
- « Le plus sûr / rollback le plus simple si des instances échouent » → **Immutable**
- « Tester la nouvelle version, puis bascule instantanée / rollback instantané via DNS » → **Blue/Green (échange de CNAME)**

```text
Impact sur la capacité pendant un déploiement (4 instances)

All at once   : [■■■■] → [□□□□] → [■■■■]   (coupure totale)
Rolling       : [■■■■] → [■■■□] → [■■□■]…  (capacité réduite)
Rolling + lot : [■■■■] + [■] → … capacité ≥ 100 % tout du long
Immutable     : [■■■■] + [□□□□ nouvelle flotte] → bascule → ancienne supprimée
Blue/Green    : Env bleu [■■■■]   Env vert [■■■■]  → échange CNAME → retour possible
```

## LE piège RDS

Si vous créez une base RDS **à l'intérieur** d'un environnement Beanstalk, son cycle de vie est **lié à l'environnement** — terminez ou reconstruisez l'environnement, et **la base meurt avec lui**.

```text
DEV :  [ Environnement EB ]          PROD : [ Environnement EB ]     [ RDS ]
       |  EC2 + ASG + ALB  |                |  EC2 + ASG + ALB  | -->(variables d'env :
       |  RDS  <-- meurt   |                |                   |    chaîne de connexion)
       |  avec l'env !     |                +-------------------+   vit indéfiniment
       +-------------------+
```

**Règle de production : RDS vit HORS de l'environnement**, et l'application reçoit la **chaîne de connexion via des variables d'environnement**.

Chemin de migration si l'erreur est déjà faite : prendre un **snapshot RDS → le restaurer comme instance RDS autonome** → pointer l'environnement vers elle via les variables d'env → activer la protection contre la suppression (deletion protection).

## Quand Beanstalk est le leurre

EB est souvent une mauvaise réponse placée à côté de la bonne :

| Ce que veut vraiment la question | Bonne réponse |
|---|---|
| **Infrastructure as code** fine et reproductible | **CloudFormation** |
| **Microservices à grande échelle** / orchestration de conteneurs | **ECS / EKS** |
| Fonctions **événementielles** de moins de 15 min | **Lambda** |

EB sert pour : *une application web classique, des développeurs qui veulent de la vitesse, le contrôle conservé.*

## Patterns de questions

> *« Les développeurs veulent déployer du code rapidement sans gérer l'infrastructure mais doivent conserver le plein contrôle des ressources sous-jacentes »* → **Elastic Beanstalk** (c'est sa formule d'identité mot pour mot)
> *« Déployer la nouvelle version le plus vite possible ; une brève interruption est acceptable (environnement de dev) »* → **All at once** (vitesse + interruption OK = la seule raison de le choisir)
> *« Déployer sans interruption et sans coût supplémentaire »* → **Rolling** (les lots réutilisent les instances existantes, la capacité baisse mais rien de neuf n'est facturé)
> *« Déployer sans interruption tout en maintenant la pleine capacité »* → **Rolling with additional batch** (le lot supplémentaire comble le manque)
> *« Le déploiement doit être le plus sûr possible, avec un rollback rapide si les health checks échouent »* → **Immutable** (mauvais déploiement ? supprimez la nouvelle flotte, l'ancienne est intacte)
> *« Tester la nouvelle version sur une URL séparée, puis basculer tout le trafic instantanément avec rollback instantané »* → **Blue/Green avec échange de CNAME** (échange DNS dans les deux sens)
> *« La base de données d'une application Beanstalk a été perdue à la suppression de l'environnement — l'empêcher en production »* → **Créer RDS en dehors de l'environnement ; connexion par variables d'environnement** (découpler les cycles de vie)
> *« Sortir une base de données d'un environnement Beanstalk existant »* → **Snapshot de l'instance RDS → restauration en RDS autonome** (puis reconnecter via variables d'env)
> *« Tâches de fond longues issues d'une file, à côté d'une application web Beanstalk »* → **Worker environment** (la couche qui consomme SQS)
> *« Personnaliser les paquets et la configuration des instances Beanstalk au déploiement »* → **.ebextensions** (fichiers de config dans le bundle source)

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| « Déployer vite, pas de gestion d'infra, GARDER le contrôle » | Elastic Beanstalk |
| Déploiement le plus rapide, interruption OK | All at once |
| Pas d'interruption, pas de surcoût | Rolling |
| Pas d'interruption, pleine capacité | Rolling + additional batch |
| Rollback le plus sûr (supprimer la nouvelle flotte) | Immutable |
| Échange de CNAME DNS, rollback instantané | Blue/Green |
| La BD est morte avec l'environnement | Créer RDS HORS de l'env (variables d'env) |
| Sortir la BD de l'env | Snapshot → RDS autonome |
| Couche d'arrière-plan pilotée par SQS | Worker environment |
| Fichiers de personnalisation instance/env | .ebextensions |
| Tarification de Beanstalk | Gratuit — on paie seulement les ressources |
| IaC fine à la place | CloudFormation |

Beanstalk place automatiquement un load balancer devant votre application — mais quand votre « application » est une API consommée par d'autres programmes, il vous faut une porte d'entrée plus intelligente : API Gateway, section suivante.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
