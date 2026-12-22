# Section 7 : Route 53

## L'idée

Vous tapez `www.example.com` dans votre navigateur. Votre ordinateur n'a aucune idée de ce que cela signifie : Internet fonctionne avec des adresses IP, pas avec des noms. Donc la toute première chose qui se passe, avant qu'un seul octet de votre site ne se charge, c'est une recherche : *« quelle est l'adresse IP de example.com ? »*

**Le DNS (Domain Name System) est l'annuaire téléphonique d'Internet.** Vous lui donnez un nom, il vous rend un numéro, et c'est terminé. Route 53 est le service DNS d'AWS, et la chose la plus importante à comprendre à son sujet est la suivante :

**Route 53 répond à la question, puis SORT. Il ne transporte jamais votre trafic.**

Comparez avec un load balancer, qui est un **portier placé sur le chemin de chaque requête** : chaque paquet passe par lui, en permanence. Route 53 ressemble plutôt à la réceptionniste du hall d'accueil, qui vous indique le bon bâtiment et ne vous revoit jamais.

Cette différence place les deux services à **des niveaux de zoom différents** :

```text
        "Quel SITE / quelle REGION ?"     "Quelle INSTANCE ?"
              Route 53          →      Load Balancer (ELB)
           (annuaire —                  (portier —
         hors du chemin)             toujours dans le chemin)
```

- **Route 53 choisit entre des REGIONS ou des sites** (us-east-1 vs eu-west-1, principal vs DR).
- **ELB choisit entre des instances** à l'intérieur d'une région.

Et comme les clients **mettent en cache** les réponses DNS (contrôlé par le **TTL — Time To Live**, le réglage « combien de temps avez-vous le droit de retenir cette réponse »), le failover de Route 53 est **lent** : les clients continuent d'utiliser l'ancienne IP en cache jusqu'à l'expiration du TTL. Le failover d'ELB est **instantané** car le portier est sur le chemin et cesse simplement d'envoyer vers l'instance morte. Ce seul fait décide de plusieurs questions d'examen.

Le « sandwich » d'architecture standard que vous verrez encore et encore :

```text
Utilisateur → Route 53 → choisit une REGION → ALB de cette région → choisit une INSTANCE
                (DNS)                          (load balancer)
```

## Types d'enregistrements

| Enregistrement | Associe | Remarques |
|---|---|---|
| **A** | nom → adresse IPv4 | Le pain quotidien |
| **AAAA** | nom → adresse IPv6 | « Quad-A » = IPv6 |
| **CNAME** | nom → **un autre nom** | **NE PEUT PAS exister à la racine/apex** (`example.com` lui-même), seulement sur des sous-domaines comme `www.example.com` |
| **Alias** | nom → **ressource AWS** | Extension AWS. **FONCTIONNE à l'apex**, requêtes **gratuites**, et **suit automatiquement les IP changeantes** de la ressource |

Les enregistrements Alias pointent vers des ALB, des distributions CloudFront, des sites statiques S3, API Gateway, etc. Les ressources AWS comme les ALB ont des IP qui changent en permanence : on ne peut donc jamais coder en dur un enregistrement A vers elles.

**LE piège :** *« faire pointer le domaine racine `example.com` vers un ALB »* → **enregistrement Alias, jamais CNAME** (CNAME est illégal à l'apex) **et jamais un enregistrement A simple** (les IP de l'ALB changent). Domaine racine + ressource AWS = **Alias**. À chaque fois.

## Hosted zones

Une **hosted zone** est un conteneur pour tous les enregistrements DNS d'un domaine.

- **Public hosted zone** : répond aux requêtes de tout Internet.
- **Private hosted zone** : répond aux requêtes **uniquement depuis l'intérieur des VPC auxquels vous l'avez associée**. C'est ainsi qu'on obtient des noms DNS internes comme `db.internal.company.com` qui ne se résolvent qu'au sein de votre réseau. Signal d'examen : *« noms DNS résolvables uniquement dans le VPC »* → private hosted zone.

## Politiques de routage (routing policies)

C'est le cœur de la matière Route 53 à l'examen. Apprenez les **phrases-signaux** :

| Politique | Ce qu'elle fait | Phrase-signal d'examen |
|---|---|---|
| **Simple** | Un enregistrement, une réponse, pas de health checks | La valeur par défaut ; rarement la bonne réponse |
| **Weighted** | Répartit le trafic selon le pourcentage que vous attribuez | *« A/B test »*, *« envoyer 10 % vers la nouvelle version »* — **canary** |
| **Latency** | Répond avec la région **la plus rapide pour cet utilisateur** | *« meilleure performance pour des utilisateurs mondiaux »*, *« latence la plus faible »* |
| **Failover** | Primaire + secondaire ; bascule quand le **health check** échoue | *« active-passive »*, *« site de reprise après sinistre »* |
| **Geolocation** | Route selon **l'endroit où se trouve l'utilisateur** — une règle stricte | *« les utilisateurs de l'UE doivent être servis depuis l'UE »* (conformité), sites par langue. **Nécessite un enregistrement Default** pour les localisations non couvertes |
| **Geoproximity** | Trace une frontière sur une carte entre **VOS ressources**, ajustable avec un cadran **BIAS** | *« augmenter/déplacer progressivement la part de trafic vers une région »*, le mot littéral **« bias »** |
| **Multi-Value** | Renvoie **jusqu'à 8 réponses saines** à la fois | *« load balancing simple via DNS »* — un load balancer du pauvre |

**Latency vs Geolocation** — le couple de confusion classique :
- **Latency** = une décision de **performance**. « Qu'est-ce qui est le PLUS RAPIDE pour cet utilisateur ? » (Un utilisateur à Londres peut être servi depuis us-east-1 si c'est réellement plus rapide à cet instant.)
- **Geolocation** = une **RÈGLE légale/de contenu**. « Les utilisateurs en Allemagne obtiennent le site allemand, point. » La localisation est la règle, pas la vitesse.

Demandez-vous : le scénario se soucie-t-il de la *vitesse* ou de *l'endroit où l'utilisateur se trouve physiquement* ? Vitesse → Latency. Règle → Geolocation.

**L'étiquette de Geoproximity :** si la question dit **« bias »** ou parle d'**augmenter la part de trafic d'une région** en tournant un cadran, c'est Geoproximity. Geolocation n'a pas de cadran ; Geoproximity n'est que cadran.

## Health checks

Les health checks de Route 53 sont réalisés par une flotte de **vérificateurs globaux (global checkers)** répartis sur Internet. Cela crée une limitation célèbre :

**Les global checkers vivent sur l'Internet public : ils NE PEUVENT PAS voir les endpoints privés** (instances dans des sous-réseaux privés, IP privées). La solution : créer une **alarme CloudWatch** qui surveille la ressource privée, puis créer un health check Route 53 **basé sur cette alarme**.

**LE piège :** *« health check d'un endpoint privé »* → les global checkers ne peuvent pas l'atteindre → **health check basé sur une alarme CloudWatch**.

Vous pouvez aussi construire des **calculated health checks** : combiner jusqu'à 256 checks enfants avec une logique AND/OR/NOT en un seul check parent (« sain uniquement si au moins 3 enfants sur 5 sont sains »).

## Failover : qui gère quoi

| Niveau de panne | Qui le résout | Vitesse |
|---|---|---|
| Une instance meurt dans une région | **ELB** cesse de router vers elle | Instantané (dans le chemin) |
| Toute la région/le site meurt | Politique de failover **Route 53** | Plutôt lent (cache du TTL DNS) |

Un corollaire pratique : si votre design DR est **une seule instance par région**, il n'y a rien à répartir pour un ELB — le Failover Route 53 pointant directement vers les instances suffit, et vous pouvez **vous passer complètement d'ELB** (économie ; l'examen aime ça).

## Patterns de questions

> *« Faire pointer le domaine apex/racine example.com vers un Application Load Balancer »* → **enregistrement Alias** (CNAME est interdit à l'apex ; Alias est la réponse AWS, gratuite et à suivi automatique).

> *« Architecture active-passive : envoyer le trafic vers la région de secours uniquement si la primaire tombe »* → **politique de routage Failover + health check** (« active-passive » est l'indice).

> *« Tester une nouvelle version de l'application en lui envoyant 10 % des utilisateurs »* → **Weighted routing** (canary = pourcentages = poids).

> *« Les utilisateurs en Allemagne doivent voir le site en allemand »* → **Geolocation** (la localisation de l'utilisateur est une RÈGLE, pas un choix de performance — et n'oubliez pas l'enregistrement Default).

> *« Servir des utilisateurs mondiaux avec la meilleure performance possible »* → **Latency routing** (« le plus rapide » = latence).

> *« Augmenter progressivement la part de trafic allant vers la nouvelle région »* → **Geoproximity avec bias** (« déplacer la part de trafic » / « bias » est l'étiquette de Geoproximity).

> *« Surveiller un endpoint ayant une IP privée dans un VPC »* → **health check basé sur une alarme CloudWatch** (les global checkers ne voient pas l'intérieur de votre VPC).

> *« Renvoyer plusieurs IP saines et laisser les clients choisir, sans load balancer »* → **Multi-Value answer routing** (jusqu'à 8 enregistrements sains).

> *« Une application multi-région nécessite un failover quasi INSTANTANÉ ; les retards du cache DNS sont inacceptables »* → **Global Accelerator à la place de Route 53** (tout ce qui est sur le chemin de la requête bat un annuaire quand les clients mettent d'anciennes réponses en cache).

## Carte de poche (pocket card)

| Mot-clé dans la question | Réponse |
|---|---|
| Domaine racine/apex → ALB/CloudFront/S3 | **Alias record** |
| nom → nom, PAS à l'apex | CNAME |
| « A/B test », « canary 10 % » | **Weighted** |
| « meilleure performance », « latence la plus faible » | **Latency** |
| « active-passive », « site DR » | **Failover** + health check |
| « les utilisateurs du pays X reçoivent le contenu X », conformité | **Geolocation** (+ enregistrement Default) |
| « bias », « déplacer la part de trafic entre régions » | **Geoproximity** |
| jusqu'à 8 réponses saines, LB au niveau DNS | **Multi-Value** |
| DNS uniquement dans un VPC | **Private hosted zone** |
| health check d'un endpoint privé | **Check basé sur alarme CloudWatch** |
| combiner plusieurs health checks | Calculated health check |
| failover multi-région instantané, sans délai DNS | **Global Accelerator** |

Route 53 distribue des adresses puis s'efface. Mais quand l'examen exige un failover global *instantané* avec des IP fixes, il faut quelque chose qui reste sur le chemin, et c'est précisément là que la Section 8 reprend avec Global Accelerator.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
