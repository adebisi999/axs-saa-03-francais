# Section 14 : ECS, EKS et Fargate

## L'idée

Avant les conteneurs, livrer un logiciel était le chaos. Votre application fonctionnait sur votre portable, puis explosait sur le serveur parce qu'il avait une autre version de Python, une bibliothèque manquante, un autre OS. La phrase redoutée : **« mais ça marche sur ma machine ! »**

Les conteneurs règlent cela comme les conteneurs maritimes ont réglé le commerce mondial. Avant les boîtes d'acier standardisées, les dockers chargeaient à la main tonneaux, caisses et sacs — lent, fragile, différent pour chaque navire. Puis quelqu'un a dit : *mettez tout dans une boîte d'acier identique, et chaque grue, navire et camion du monde la manipulera de la même façon.* Un conteneur logiciel, c'est cette boîte d'acier : votre **application plus tout son environnement** (runtime, bibliothèques, configuration, dépendances d'OS) empaquetés dans une seule **image**. Si ça tourne dans le conteneur sur votre portable, ça tourne à l'identique partout.

Sur l'échelle du calcul, les conteneurs sont le **juste milieu entre Lambda et EC2** : plus de contrôle et des exécutions plus longues que Lambda (pas de limite de 15 minutes), moins de matériel à surveiller que l'EC2 brut.

Mais un nouveau problème apparaît : les vraies applications font tourner *des centaines* de conteneurs. Qui en redémarre un qui plante ? Qui les répartit sur les machines ? Qui les branche au load balancer ? Le faire à la main, c'est comme être un chef de port qui dirige chaque grue manuellement. Il vous faut un **orchestrateur** — un chef de port robotisé. AWS vous en donne deux : **ECS** (Elastic Container Service — celui d'AWS, simple) et **EKS** (Elastic Kubernetes Service — Kubernetes managé, le standard open source de l'industrie).

## Vocabulaire ECS — à connaître par cœur, quatre mots

| Terme ECS | Ce que c'est | Analogie |
|---|---|---|
| **Task Definition** | Plan JSON : quelle image, CPU/RAM, ports, variables d'env, rôles IAM | La recette |
| **Task** | Une copie en cours d'exécution de cette définition | Un plat cuisiné d'après la recette |
| **Service** | Maintient N tasks en marche, remplace celles qui plantent, les branche à un ALB | La baby-sitter |
| **Cluster** | Regroupement logique de l'infrastructure sur laquelle tournent les tasks | La cuisine |

## Types de lancement : EC2 vs Fargate

```text
                 ECS ou EKS (le cerveau orchestrateur)
                        /              \
             Lancement EC2          Lancement Fargate
             ----------------      ---------------------
             VOUS gérez les        Aucune instance visible.
             instances (patch,     Vous déclarez CPU + RAM
             scaling, type)        par task. AWS l'exécute.
             + GPU possibles       + zéro gestion de serveur
             + instances Spot      + Fargate Spot pour les
               pour économiser       charges interruptibles
                                   - PAS de GPU (!)
```

- **Type de lancement EC2** : les conteneurs tournent sur des instances EC2 que *vous* gérez. Vous choisissez les types d'instance, vous appliquez les correctifs, vous pouvez utiliser des **instances Spot** pour économiser et — point crucial — vous pouvez attacher des **GPU**.
- **Fargate** : **conteneurs serverless**. Vous déclarez CPU et mémoire par task ; AWS provisionne un calcul invisible. Dès qu'une question dit **« no server management »** ou « sans gérer d'infrastructure » pour des conteneurs → **Fargate**.

**LE piège : Fargate NE supporte PAS les GPU.** « Inférence ML conteneurisée nécessitant des GPU » → **type de lancement EC2**, jamais Fargate. Cette nuance est testée.

**Idée fausse à éliminer :** Fargate n'est **pas un troisième orchestrateur**. C'est une couche de calcul qui se branche sur **ECS ET EKS**. ECS/EKS décident *ce qui* tourne ; Fargate est une option pour *l'endroit* où ça tourne.

## Quand EKS ? Seulement deux signaux

Choisissez **ECS** par défaut, sauf si la question dit :
1. **« Already using Kubernetes »** (migration de k8s on-premises, outils/manifestes k8s existants), ou
2. **« Portabilité / multi-cloud / éviter le vendor lock-in »** (Kubernetes tourne partout ; ECS est propre à AWS).

Pas de mot-clé k8s ? **ECS.** Plus simple et natif AWS.

## ECR — l'entrepôt d'images

**ECR (Elastic Container Registry)** stocke vos images de conteneur (comme Docker Hub, mais privé et intégré à IAM). Fait bonus pour l'examen : ECR fait de l'**analyse de vulnérabilités des images** — « analyser les images de conteneur à la recherche de CVE » → **ECR scanning**.

## LA paire de pièges sur les rôles (points garantis)

Deux rôles IAM par task, constamment confondus :

| Rôle | Utilisé par | Pour | Symptôme si erroné |
|---|---|---|---|
| **Task Execution Role** | L'agent ECS (la tuyauterie) | **LANCER** : tirer l'image depuis ECR, écrire les logs dans CloudWatch | « La task ne démarre pas / **impossible de tirer l'image** » |
| **Task Role** | Votre code applicatif à l'intérieur | Ce que **l'application fait une fois lancée** : appels S3, DynamoDB, SQS | « **L'app reçoit AccessDenied** en appelant DynamoDB » |

Moyen mnémotechnique : **Execution = mettre le conteneur en marche. Task Role = ce que l'app fait une fois en marche.**

## Réseau et mise à l'échelle

- **Mode réseau awsvpc** : chaque task reçoit **sa propre ENI** (Elastic Network Interface — sa propre IP privée) et donc **son propre security group**. « Security group par conteneur » → awsvpc. (Mode obligatoire sur Fargate.)
- **ALB dynamic port mapping** : sur le type de lancement EC2, un Application Load Balancer peut router vers **plusieurs tasks du même service sur une seule instance**, chacune sur un port hôte aléatoire. Pas de jonglage manuel de ports.
- **Service Auto Scaling** : ajuste le nombre de tasks selon le **CPU, la mémoire, ou la profondeur de la file SQS**.
- **Fargate Spot** : Fargate à prix réduit pour les charges **tolérantes aux interruptions**.

## L'échelle du calcul (quel service pour quel travail)

| Signal dans la question | Réponse |
|---|---|
| Événementiel, dure **< 15 min** | Lambda |
| Conteneurs, **aucune gestion d'infrastructure** | Fargate |
| Conteneurs nécessitant **GPU / contrôle fin des instances / Spot** | ECS sur EC2 |
| **Kubernetes** / portabilité multi-cloud | EKS |
| Application web classique, « déployez juste mon code » | Elastic Beanstalk |
| Contrôle total de l'OS, tout sur mesure | EC2 |

Schéma de décision rapide :

```text
Du code à exécuter ?
 ├─ événement, < 15 min ───────────────▶ Lambda
 ├─ juste du code web, déploiement simple ▶ Elastic Beanstalk
 ├─ conteneurs
 │    ├─ « Kubernetes » / multi-cloud ──▶ EKS (+ EC2 ou Fargate)
 │    └─ sinon ─▶ ECS ─┬─ pas de serveur à gérer ─▶ Fargate
 │                     └─ GPU / Spot / contrôle ──▶ lancement EC2
 └─ contrôle total de l'OS ────────────▶ EC2
```

## Patterns de questions

> *« Exécuter des conteneurs sans gérer aucun serveur ni cluster d'instances »* → **Fargate** (l'expression « no server management » est le déclencheur)
> *« L'entreprise fait tourner Kubernetes on-premises et veut migrer vers AWS avec un minimum de changements »* → **EKS** (« déjà Kubernetes » est l'un des deux seuls signaux EKS)
> *« La task ECS ne démarre pas ; erreur au tirage de l'image depuis ECR »* → **Task Execution Role** (tuyauterie de lancement = execution role)
> *« L'application dans le conteneur reçoit AccessDenied en appelant DynamoDB »* → **Task Role** (permissions de l'app une fois lancée)
> *« Inférence ML conteneurisée sur GPU, en minimisant la gestion »* → **ECS sur type de lancement EC2** (Fargate n'a PAS de GPU)
> *« Analyser automatiquement les images de conteneur à la recherche de vulnérabilités »* → **ECR image scanning** (intégré au registre)
> *« Attribuer un security group dédié à chaque conteneur/task »* → **mode réseau awsvpc** (ENI par task = SG par task)
> *« Éviter le vendor lock-in / portable entre clouds »* → **EKS** (Kubernetes est le choix de la portabilité)
> *« Optimiser le coût de jobs batch conteneurisés tolérants aux pannes sur Fargate »* → **Fargate Spot** (interruptible = Spot)
> *« Faire varier le nombre de conteneurs selon les messages en attente dans une file »* → **ECS Service Auto Scaling sur la profondeur de la file SQS**

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| « No server management » + conteneurs | Fargate |
| « Already using Kubernetes » / « multi-cloud » | EKS |
| GPU pour conteneurs | Type de lancement EC2 (jamais Fargate) |
| Impossible de tirer l'image / d'écrire les logs | Task Execution Role |
| App en AccessDenied vers un service AWS | Task Role |
| Recette / plan | Task Definition |
| Maintient N copies + ALB | Service |
| Stockage d'images + scan CVE | ECR |
| ENI + security group par task | Mode awsvpc |
| Fargate bon marché interruptible | Fargate Spot |
| Plusieurs tasks du même service, une instance | ALB dynamic port mapping |

Une fois vos conteneurs en marche, la question suivante est : et si vous ne voulez même pas penser aux conteneurs — juste confier votre code à AWS ? C'est Elastic Beanstalk, prochainement.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
