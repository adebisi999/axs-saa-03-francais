# Section 11 : ElastiCache

## L'idée

Imaginez une bibliothécaire à qui l'on pose sans cesse la même question : *« À quelle heure fermez-vous ? »* La première fois, elle va au bureau du fond, consulte le classeur du règlement, revient — trente secondes. À la centième fois, elle colle un post-it sur le comptoir : **« Nous fermons à 21 h. »** Désormais chaque réponse prend une demi-seconde. Elle n'a pas rendu le classeur plus rapide : elle a cessé de le consulter pour des questions déjà traitées. **Ce post-it, c'est un cache.**

Un **cache** garde les réponses aux questions répétées en **RAM** (mémoire) plutôt que de refaire calculer la réponse par la base de données. La RAM est environ **1000x plus rapide** qu'une requête sur une base sur disque : vos temps de réponse passent de millisecondes à **microsecondes**, et votre base cesse de transpirer.

**ElastiCache** est le service de cache managé d'AWS. Il exécute pour vous l'un de deux moteurs open source — **Redis** ou **Memcached** — en gérant patching, monitoring et failover. Un fait crucial d'emblée : **ElastiCache EXIGE des changements dans le code de l'application.** Votre application doit être écrite pour consulter d'abord le cache. (À comparer à **DAX**, qui est compatible API avec DynamoDB et nécessite **zéro** changement de code — une distinction que l'examen adore.)

Le flux que votre application implémente :

```text
Requête de l'app
    │
    ▼
[Consulter ElastiCache] ──hit──► réponse en MICROSECONDES ✔
    │
   miss
    │
    ▼
[Interroger la base] ──► obtenir le résultat ──► l'écrire dans le cache ──► répondre
                                                 (le prochain demandeur a le post-it)
```

### Redis vs Memcached — le seul tableau qu'il vous faut

| Capacité | **Redis** | **Memcached** |
|---|---|---|
| Persistance (survit à un redémarrage) | ✔ | ✘ |
| Réplication + **failover automatique Multi-AZ** | ✔ | ✘ |
| Sauvegarde et restauration | ✔ | ✘ |
| **Sorted sets** (classements) | ✔ | ✘ |
| Messagerie pub/sub | ✔ | ✘ |
| Multi-thread, ultra simple | ✘ | ✔ |

Règle générale : si la question demande **N'IMPORTE QUELLE** fonctionnalité « adulte » — durabilité, failover, sauvegarde, leaderboard, pub/sub — la réponse est **Redis**. Si elle dit *« cache le plus simple possible, la perte de données est acceptable, multi-thread »* → **Memcached**. Redis l'emporte dans environ 90 % des apparitions à l'examen.

> **Note (correction) :** ElastiCache propose aujourd'hui aussi **Valkey** (fork open source de Redis, soutenu par la Linux Foundation) en plus de Redis OSS et Memcached. Pour l'examen, tout ce qui est dit de « Redis » s'applique pareillement à Valkey ; il existe aussi ElastiCache Serverless.

**Question gratuite :** *« leaderboard de jeu avec classement en temps réel »* → **Redis sorted sets**. Les sorted sets maintiennent les membres ordonnés par score automatiquement : les lectures du top 10 sont instantanées. Si vous voyez « leaderboard », vous avez fini de lire.

### Le pattern du session store

Imaginez une couche web derrière un **ALB et un Auto Scaling Group**. Un utilisateur se connecte ; le serveur n°3 retient sa session — dans sa propre mémoire. Puis l'ASG réduit, termine le serveur n°3, et la voilà soudain déconnectée. C'est la phrase-indice de l'examen : **« les utilisateurs sont déconnectés quand des instances sont terminées/réduites »**.

La solution : rendre la couche web **stateless** en déplaçant les sessions vers un store partagé et rapide hors des instances — **ElastiCache for Redis** (ou DynamoDB). N'importe quel serveur peut désormais traiter n'importe quelle requête.

```text
Utilisateurs → ALB → [EC2] [EC2] [EC2]  ← stateless, jetables
                       └─────┴─────┘
                             ▼
                    ElastiCache (Redis)  ← les sessions vivent ici
```

### Stratégies de caching — quand écrit-on le post-it ?

- **Lazy loading** (cache-aside) : alimenter le cache **lors d'un read miss**. Comme écrire une fiche *pendant* l'examen : vous ne notez que les réponses aux questions réellement posées. Efficace (seules les données chaudes sont en cache), mais les données peuvent être **périmées** si la base change en dessous, et chaque miss paie une pénalité.
- **Write-through** : mettre à jour le cache **à chaque ÉCRITURE** dans la base. Le cache n'est **jamais périmé**, les lectures tombent toujours sur un hit — mais on fait des écritures doubles et on met en cache beaucoup de données que personne ne lit.
- Le **TTL** (time-to-live) sur les entrées en cache est le compromis : les données périmées expirent automatiquement au bout de N secondes.

**LE piège :** *« les données périmées sont inacceptables »* (prix, stocks) → **write-through**, pas lazy loading.

### Le triangle du décharge-lecture

Trois services prétendent tous « réduire la charge de lecture de la base » : le scénario vous dit lequel :

| Schéma de lecture | Réponse |
|---|---|
| Lectures **répétées, identiques** (la même page produit 10 000x) | **ElastiCache** |
| Requêtes **variées / complexes / analytiques** (chacune différente — le cache n'aide pas) | **Read Replica** |
| DynamoDB + **« aucun changement de code »** | **DAX** |

**LE piège :** *« les requêtes de reporting de fin de mois ralentissent l'application »* → ces requêtes sont toutes *différentes*, donc un cache n'a jamais de hit. Dirigez-les vers un **Read Replica**.

## Patterns de questions

> *« Les pages produit populaires génèrent des milliers de lectures identiques qui surchargent RDS »* → **ElastiCache** (les lectures répétées appartiennent à la mémoire)

> *« Leaderboard de jeu en temps réel avec classement des joueurs »* → **Redis sorted sets** (le classement est intégré — points gratuits)

> *« Les utilisateurs sont déconnectés quand l'Auto Scaling Group termine des instances »* → **stocker les sessions dans ElastiCache for Redis** (rendre la couche web stateless)

> *« Le cache doit survivre à la panne d'un noeud sans perte de données »* → **Redis** (réplication + failover Multi-AZ ; Memcached n'a ni l'un ni l'autre)

> *« Cache le plus simple, multi-thread, perdre les données en cache n'est pas grave »* → **Memcached** (le seul cas où il gagne)

> *« Les prix en cache ne doivent jamais être périmés »* → **write-through** (cache mis à jour à chaque écriture ; le lazy loading peut servir des données périmées)

> *« De longues requêtes analytiques/de reporting ralentissent la base de production »* → **Read Replica**, pas un cache (des requêtes variées ne tombent jamais sur le cache)

> *« Accélérer les lectures DynamoDB sans modifier l'application »* → **DAX** (ElastiCache exigerait des changements de code)

> *« Messagerie publish/subscribe entre composants de l'application via la couche de cache »* → **Redis** (pub/sub est exclusif à Redis)

## Carte de poche (pocket card)

| Mot-clé | Réponse |
|---|---|
| Lectures identiques répétées martelant la base | ElastiCache |
| Leaderboard / classement | Redis sorted sets |
| Sessions / couche web stateless | Redis (ou DynamoDB) |
| Durabilité, failover, sauvegarde, pub/sub | Redis |
| Le plus simple, multi-thread, perte acceptable | Memcached |
| Cache jamais périmé | Write-through |
| Tolère le périmé, ne cacher que les données chaudes | Lazy loading (+ TTL) |
| Décharge de lectures variées/analytiques | Read Replica |
| DynamoDB + aucun changement de code | DAX |
| Microsecondes | N'importe quel cache en mémoire (ElastiCache/DAX) |

Vous possédez maintenant la boîte à outils « rendre les lectures rapides ». Ensuite, la Section 12 vous remet le bestiaire de mots-clés des bases spécialisées, où chaque moteur existe pour gagner exactement un type de question.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
