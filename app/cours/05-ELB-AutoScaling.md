# Section 5 : Elastic Load Balancing et Auto Scaling

## L'idée

Imaginez un restaurant populaire avec une seule porte d'entrée et un maître d'hôtel qui s'y tient. Les clients n'entrent pas au hasard pour choisir leur table — ils s'approchent du maître d'hôtel, qui les installe à la table libre de son choix. Si une table est cassée (pied bancal, soupe renversée partout), le maître d'hôtel cesse simplement d'y installer des gens jusqu'à ce qu'elle soit réparée. Les clients ne savent pas et ne se soucient pas de la table qu'ils ont obtenue ; ils connaissent seulement l'adresse unique du restaurant.

Ce maître d'hôtel, c'est un **load balancer**. Vos serveurs (instances EC2) sont les tables. Le load balancer donne aux clients **un seul nom DNS** (une seule porte d'entrée), **répartit le trafic entrant** sur de nombreux serveurs, et exécute en permanence des **health checks** — de petits pings « ça va ? » — pour cesser d'envoyer du trafic vers un serveur malade. Quand le serveur se rétablit, le trafic y revient.

Auto Scaling est le directeur du restaurant qui surveille l'affluence et **ajoute ou retire des tables** pour suivre la demande. Mettez les deux ensemble et vous obtenez l'architecture AWS classique : un Elastic Load Balancer (ELB) devant, un Auto Scaling Group (ASG) derrière, qui grandit et rétrécit avec la charge et se répare tout seul quand des instances meurent.

## Les couches OSI en 60 secondes (nécessaire pour choisir le bon LB)

Le réseau se décrit en « couches » — le modèle OSI — et l'examen attend que vous connaissiez les couches 3, 4 et 7. Pensez-y comme au **courrier** :

- **Couche 3 (Réseau)** = **l'adresse sur l'enveloppe**. Juste une adresse IP — vers quel immeuble cela va-t-il ?
- **Couche 4 (Transport)** = l'adresse de l'enveloppe **plus le numéro d'appartement** — le **port** (comme le port TCP 443 ou UDP 3000). Quel immeuble, ET quelle porte à l'intérieur ?
- **Couche 7 (Application)** = le facteur **ouvre l'enveloppe et lit la lettre**. On peut alors voir les détails HTTP : le chemin d'URL (`/api/orders`), les en-têtes, les cookies, les noms d'hôte.

**La couche à laquelle travaille un load balancer = la profondeur à laquelle il regarde le trafic = les décisions qu'il PEUT prendre.** Un équilibreur L4 n'ouvre jamais l'enveloppe, il ne peut donc pas router selon les chemins d'URL — il y est aveugle. Mais ne pas ouvrir les enveloppes le rend *rapide*. Ce compromis est toute l'histoire ALB contre NLB.

## Les quatre load balancers

| | Couche | Protocoles | Superpouvoir | Odeur d'examen |
|---|---|---|---|---|
| **ALB** (Application) | 7 | HTTP, HTTPS, gRPC | Routage intelligent par chemin/hôte/en-tête | « router /api vers... », microservices, WAF |
| **NLB** (Network) | 4 | TCP, UDP, TLS | Vitesse + **IP statique** | « millions de requêtes », UDP, « liste blanche d'IP » |
| **GLB** (Gateway) | 3 | Paquets IP (GENEVE) | Fait passer le trafic *à travers* des flottes d'appliances | « pare-feu/IDS/IPS tiers » |
| **CLB** (Classic) | 4/7 | Ancien | Aucun — **hérité** | Si CLB est une option de réponse, elle est fausse |

### ALB — le maître d'hôtel intelligent (couche 7)

L'ALB ouvre chaque enveloppe. Parce qu'il lit le HTTP, il peut prendre des décisions de **routage basé sur le contenu** :

- **Routage par chemin** : `/api/*` → le target group de l'API, `/images/*` → les serveurs d'images
- **Routage par hôte** : `app.example.com` → un groupe, `admin.example.com` → un autre
- **Routage par en-tête / query-string** : router selon un en-tête personnalisé ou `?version=beta`

Faits clés à verrouiller :

- Les cibles peuvent être des **instances EC2, des IP privées, des fonctions Lambda ou des conteneurs (ECS)** — regroupées en **target groups**.
- L'ALB termine la connexion du client et en ouvre une nouvelle vers la cible ; la cible voit donc l'IP de l'ALB. L'IP réelle du client est transmise dans l'en-tête **X-Forwarded-For**. *« L'application a besoin de l'IP du client derrière un ALB »* → lire X-Forwarded-For.
- **AWS WAF s'attache à l'ALB** (un pare-feu applicatif web inspecte le HTTP — il lui faut la couche 7, il ne peut donc pas s'attacher à un NLB).
- **Sticky sessions** : un cookie épingle un utilisateur à la même cible — pour les applications héritées qui stockent l'état de session localement. (Meilleure conception : externaliser la session vers ElastiCache/DynamoDB, mais « sticky sessions » est la réponse de correction rapide.)
- **Dynamic port mapping** avec ECS : plusieurs conteneurs de la même application sur une instance, chacun sur un port aléatoire — l'ALB les suit et route vers eux. C'est ainsi qu'on entasse densément les conteneurs.
- L'ALB vous donne un **nom DNS, pas une IP statique**. LE piège : *« les clients doivent mettre en liste blanche une IP fixe »* → l'ALB **ne peut pas** le faire → placer un **NLB** devant, ou utiliser **Global Accelerator**.

### NLB — le maître d'hôtel rapide qui ne pose pas de questions (couche 4)

Le NLB n'ouvre jamais les enveloppes. Il voit IP + port et transmet, à une vitesse fulgurante :

- Gère **des millions de requêtes par seconde** avec une **latence ultra-faible** — la réponse au mot-clé « performance extrême ».
- Parle **n'importe quel TCP ou UDP** — serveurs de jeu, IoT, MQTT, protocoles binaires personnalisés. L'ALB ne sait pas faire de l'UDP ; le NLB si.
- **Une IP statique par AZ**, et vous pouvez lui assigner vos propres **Elastic IP**. C'est LA réponse « liste blanche ».
- **Préserve l'IP source du client** par défaut — les cibles voient le vrai client, sans astuce d'en-tête.
- **Requis en frontal d'un PrivateLink endpoint service** — quand vous exposez votre application en privé à d'autres VPC, un NLB (ou un ALB derrière un NLB) se place devant. (Plus de détails en Section 6.)

### GLB — le plombier des appliances de sécurité (couche 3)

Le Gateway Load Balancer a exactement **un seul travail** : pousser de façon transparente tout le trafic **à travers une flotte d'appliances de sécurité tierces** — systèmes de détection/prévention d'intrusion (IDS/IPS), pare-feu de nouvelle génération, inspecteurs de paquets en profondeur — avant qu'il n'atteigne votre application. C'est un « bump in the wire » : le trafic entre d'un côté, traverse les appliances, ressort de l'autre, et personne n'a à changer d'adresses IP.

- Utilise le **protocole GENEVE sur le port 6081** (un fait d'examen reconnaissable).
- La correspondance de mots-clés est mécanique : *« inspecter le trafic avec des appliances de sécurité tierces/partenaires »* → **GLB**. À chaque fois.

### CLB — le maître d'hôtel à la retraite

Le Classic Load Balancer est la génération héritée. Il n'a aucun superpouvoir moderne. **À l'examen, CLB est toujours la mauvaise réponse.** Voilà.

## Fonctions ELB communes qui rapportent des points

- **Cross-zone load balancing** : sans lui, chaque nœud du LB n'envoie du trafic qu'aux cibles de *sa propre* AZ — si AZ-a a 2 instances et AZ-b en a 8, la paire d'AZ-a est matraquée. Le cross-zone répartit uniformément sur TOUTES les cibles de TOUTES les AZ. **ALB : activé par défaut, gratuit. NLB : désactivé par défaut, des frais de transfert inter-AZ s'appliquent une fois activé.**
- **Connection draining / deregistration delay** : quand une cible est retirée (ou que l'ASG réduit — scale-in), le LB cesse d'envoyer de NOUVELLES requêtes mais laisse les requêtes en cours **se terminer proprement** (300 s par défaut). *« Les utilisateurs obtiennent des erreurs pendant le scale-in »* → ajuster le deregistration delay.
- **SNI (Server Name Indication)** : permet à un seul load balancer d'héberger **plusieurs certificats TLS** — le client indique quel nom d'hôte il veut pendant la poignée de main TLS, et le LB présente le certificat correspondant. *« Héberger de nombreux domaines HTTPS sur un ALB »* → SNI.
- **TLS termination** : le LB déchiffre lui-même le HTTPS (le certificat vit sur le LB, généralement issu d'ACM) et peut parler en HTTP simple aux cibles — déchargeant vos instances du travail cryptographique. (TLS = Transport Layer Security, le chiffrement derrière le « s » de https.)

## Auto Scaling Groups

Un ASG est une règle qui dit : « garde en vie une flotte d'instances, dimensionnée entre ces bornes, construite à partir de cette recette ».

```text
   Launch Template  ──►  ┌──────────── ASG ────────────┐
   (AMI, type, SG,       │  min : 2   désiré : 4  max : 10│
    user data, clé)      │  [EC2] [EC2] [EC2] [EC2]     │
                         │   AZ-a   AZ-a   AZ-b   AZ-b  │
                         └──────────────┬───────────────┘
                                        ▲
                       l'ELB répartit le trafic et fait les health checks
```

- **Launch template** = la recette (AMI, type d'instance, security group, user data). Les *launch configurations* sont la version héritée — préférez les templates. (AWS ne permet d'ailleurs plus d'en créer pour les nouveaux comptes — voir les corrections.)
- **min / désiré / max** : l'ASG pilote toujours le nombre réel vers **désiré**, borné entre min et max. Les scaling policies agissent en modifiant le désiré.
- Si une instance meurt, l'ASG la **remplace automatiquement** — auto-réparation gratuite.

### Scaling policies — associez le mot-clé

| Policy | Ce qu'elle fait | Mot-clé d'examen |
|---|---|---|
| **Target Tracking** | « Maintenir cette métrique à cette valeur » (ex. CPU à 40 %) — AWS fait le calcul | **La plus simple**, « maintenir X % » |
| **Step Scaling** | Ajouter/retirer N instances à des seuils de métrique que vous définissez | Seuils fins |
| **Scheduled** | Mettre à l'échelle à des heures connues | « **chaque lundi à 9 h** », « traitement de fin de mois », prévisible |
| **Predictive** | Le machine learning prévoit la charge et met à l'échelle **en avance** | Schémas récurrents, « de façon proactive » |

- **Warm-up / cooldown** (par défaut **300 secondes**) : après une action de scaling, l'ASG attend avant de réagir à nouveau aux métriques — pour ne pas compter une instance en cours de démarrage comme « encore surchargée » et sur-dimensionner. *« L'ASG lance trop d'instances par rafales »* → cooldown/warm-up.

### LE piège des health checks (il SERA à votre examen)

Par défaut, un ASG utilise **uniquement les EC2 status checks** — la VM elle-même tourne-t-elle ? Mais une instance peut parfaitement *tourner* alors que l'application dessus a planté, est bloquée ou renvoie des 500. L'ASG hausse les épaules : « la VM est vivante, ça me semble bon ».

LE piège : *« le load balancer marque des instances comme unhealthy mais l'ASG ne les remplace jamais »* → **activer les ELB health checks sur l'ASG**. L'ASG se fie alors au verdict applicatif du LB et termine + remplace les instances dont l'application est morte.

### Le schéma ASG + SQS

Architecture de découplage classique : des workers dans un ASG consomment des jobs dans une file SQS. On scale sur la métrique de la file — idéalement une **métrique personnalisée d'arriéré par instance** (`ApproximateNumberOfMessagesVisible` ÷ nombre d'instances) avec target tracking. *« Mettre à l'échelle les workers selon les jobs en attente »* → **la profondeur de la file SQS pilote l'ASG**, pas le CPU.

### Termination policy (scale-in : qui meurt en premier ?)

Comportement par défaut : choisir l'AZ ayant le plus d'instances (pour **garder les AZ équilibrées**), puis dans celle-ci préférer l'instance avec le **launch template/la configuration la plus ancienne**, puis celle la plus proche de l'heure de facturation suivante. Il suffit surtout de savoir : *le scale-in par défaut garde les AZ équilibrées et retire d'abord la configuration la plus ancienne.*

## Le tableau de la haute disponibilité en couches

Deux outils différents survivent à deux catastrophes différentes :

```text
Route 53 (DNS)  ──►  survit à la mort d'une RÉGION   (failover DNS — minutes, lié au TTL)
     │
     ▼
   ELB          ──►  survit à la mort d'une INSTANCE (dans le chemin, reroutage quasi instantané)
     │
     ▼
   ASG          ──►  REMPLACE l'instance morte (capacité auto-réparatrice)
```

**L'ELB est rapide, dans le chemin, au sein d'une région. Le failover Route 53 est basé sur le DNS, plus lent, entre régions.** Les architectures sérieuses utilisent les deux — c'est la réponse de haute disponibilité en couches que l'examen adore.

## Modèles de questions

> *« Router `/api/*` vers un ensemble de serveurs et `/images/*` vers un autre »* → **Routage par chemin de l'ALB** (seule la L7 voit les URL)

> *« Un jeu multijoueur basé sur UDP a besoin d'une faible latence et d'une IP statique »* → **NLB** (l'ALB ne fait ni UDP ni IP statique)

> *« Inspecter tout le trafic avec une flotte d'appliances pare-feu/IDS tierces »* → **Gateway Load Balancer** (GENEVE 6081, bump-in-the-wire)

> *« Le LB marque des instances unhealthy, mais l'ASG ne les remplace pas »* → **activer les ELB health checks sur l'ASG** (le défaut est les EC2 status checks seuls)

> *« Le trafic de paie explose chaque fin de mois à une heure connue »* → **Scheduled scaling** (prévisible = planifié)

> *« Maintenir le CPU moyen à 40 % avec un minimum de configuration »* → **Target Tracking** (« maintenir une métrique à une valeur » + « le plus simple »)

> *« Servir de nombreux domaines HTTPS avec des certificats différents sur un seul ALB »* → **SNI** (plusieurs certificats TLS, un seul listener)

> *« Des clients d'entreprise doivent mettre en liste blanche des adresses IP fixes pour votre load balancer »* → **NLB avec Elastic IP** (ou Global Accelerator devant un ALB)

> *« Une application derrière un ALB a besoin de l'IP d'origine du client »* → **En-tête X-Forwarded-For** (un NLB la préserverait nativement)

> *« Mettre à l'échelle des workers selon le nombre de jobs non traités »* → **Scaling de l'ASG sur la profondeur de la file SQS** (arriéré par instance)

> *« Des millions de requêtes TCP par seconde, performance extrême »* → **NLB** (« millions » + « latence ultra-faible » = L4)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Routage par chemin / hôte / en-tête | ALB |
| HTTP, microservices, conteneurs, cible Lambda | ALB |
| WAF sur un load balancer | ALB (L7 uniquement) |
| UDP, performance extrême, millions de req/s | NLB |
| IP statique / Elastic IP / liste blanche | NLB (ou Global Accelerator) |
| Frontal d'un PrivateLink endpoint service | NLB |
| Appliances de sécurité tierces, GENEVE 6081 | GLB |
| Classic Load Balancer | Mauvaise réponse |
| Plusieurs certificats TLS, un LB | SNI |
| Erreurs pendant le scale-in | Deregistration delay (draining) |
| Trafic inégal entre AZ | Cross-zone LB (ALB gratuit/activé, NLB payant/désactivé) |
| IP du client derrière un ALB | X-Forwarded-For |
| « Maintenir le CPU à X % » simplement | Target Tracking |
| Pics à heures connues | Scheduled scaling |
| Scaling prévu par ML | Predictive scaling |
| L'ASG ignore les pannes au niveau applicatif | Activer les ELB health checks sur l'ASG |
| Scaler sur l'arriéré de jobs | Métrique de profondeur de file SQS |
| Failover au niveau instance | ELB (dans le chemin, instantané) |
| Failover au niveau région | Route 53 (DNS, plus lent) |

Une couche sous le load balancer se trouve le réseau dans lequel tout cela vit — sous-réseaux, passerelles et pare-feu — c'est exactement là que la Section 6 (VPC) reprend.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
