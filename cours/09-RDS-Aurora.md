# Section 9 : RDS & Aurora

## L'idée

Faire tourner son propre serveur de base de données, c'est patcher l'OS, appliquer les mises à jour du moteur, faire des sauvegardes à 2 h du matin et tout reconstruire quand le matériel meurt. **RDS (Relational Database Service) = AWS gère la base de données pour vous.** Vous choisissez un moteur — **MySQL, PostgreSQL, MariaDB, Oracle ou SQL Server** — et AWS s'occupe de la mécanique en dessous.

Le prix de ce confort : **vous n'avez AUCUN accès à l'OS**. Vous ne pouvez pas vous connecter en SSH, ni installer d'extensions au niveau de l'OS, ni toucher aux binaires du moteur. Si une question exige une **configuration personnalisée du moteur ou un accès au niveau de l'OS**, RDS est exclu : la réponse est **base de données sur EC2** (contrôle total, toute la corvée) ou **RDS Custom** (un compromis pour Oracle/SQL Server).

Voici maintenant **LA distinction centrale — le fait sur les bases de données le plus testé de tout l'examen.** RDS possède deux fonctionnalités impliquant toutes deux « des copies supplémentaires de votre base », et elles existent pour des raisons complètement différentes. Pensez à votre voiture :

- **Multi-AZ est la roue de secours.** Elle existe pour le jour où quelque chose tourne mal. Vous ne roulez jamais dessus dans la vie normale.
- **Les Read Replicas sont des caisses supplémentaires au supermarché.** Elles existent pour servir plus de clients à la fois, tous les jours ordinaires.

| | **Multi-AZ** (disponibilité) | **Read Replicas** (performance) |
|---|---|---|
| Réplication | **Synchrone** (le standby est toujours exactement à jour) | **Asynchrone** (léger décalage) |
| Où | Standby dans **une autre AZ** | **Même AZ, inter-AZ ou inter-RÉGIONS** |
| Combien | 1 standby | **Jusqu'à 15** |
| Peut-on lire dessus ? | **NON — ZÉRO lecture sur le standby** | **Oui — c'est tout l'intérêt** (endpoints en lecture seule) |
| Failover | **Automatique, 60–120 secondes**, par **bascule DNS** (même endpoint, nouvelle machine derrière) | **Aucun automatique — promotion manuelle uniquement** |
| Résout | Panne d'AZ, mort du matériel | Charges à forte lecture, reporting |

> **Précision (correction) :** le tableau décrit le déploiement classique « Multi-AZ DB instance » (1 standby non lisible). AWS propose aussi **Multi-AZ DB cluster** (MySQL/PostgreSQL) : 2 standbys **lisibles**, failover typiquement ~35 s. Sans mention explicite d'un « DB cluster », la règle de l'examen reste « le standby ne sert aucune lecture ». Par ailleurs, la limite de 15 replicas vaut pour MySQL/MariaDB/PostgreSQL ; Oracle et SQL Server en admettent 5.

**LE piège :** *« utiliser le standby Multi-AZ pour servir du trafic de lecture »* → **impossible**. Le standby est invisible jusqu'au failover : la roue de secours reste dans le coffre.

**LE piège (image miroir) :** *« le read replica fournit un failover automatique »* → **non**. La promotion est une décision **manuelle**, ce qui fait aussi d'un replica inter-régions un plan de **DR à petit budget** correct, mais pas automatique.

Et notez : **la production utilise LES DEUX** — Multi-AZ pour survivre aux pannes, replicas pour faire monter la lecture en charge. Ce ne sont pas des concurrents.

## Sauvegardes et chiffrement

- **Automated backups** (sauvegardes automatiques) → activez **PITR (Point-In-Time Recovery)**, rétention **maximum 35 jours**. Supprimées quand l'instance est supprimée.
- **Manual snapshots** (instantanés manuels) → conservés **pour toujours**, jusqu'à ce que vous les supprimiez. **« Conserver les sauvegardes 5 ans / 7 ans / conformité » → manual snapshot**, toujours : 35 jours est le mur que les sauvegardes automatiques ne peuvent pas franchir.

**Le chiffrement est une décision de naissance.** On ne peut chiffrer une base RDS **qu'à la création**. Pour chiffrer une base existante non chiffrée, on fait la « danse du snapshot » (cette question est quasi garantie) :

```text
base non chiffrée → snapshot → COPIER le snapshot (en activant le chiffrement) → restaurer depuis la copie chiffrée → repointer l'application
```

On ne peut pas activer le chiffrement sur place, et on ne peut pas chiffrer directement le snapshot d'origine : on chiffre la **copie**.

## RDS Proxy

Les bases de données détestent être prises d'assaut. Chaque connexion coûte de la mémoire, et **Lambda** — qui peut monter à des milliers d'exécutions simultanées en quelques secondes — ouvrira volontiers des milliers de connexions et fera tomber votre base. **RDS Proxy = un pool de connexions** placé devant RDS, qui permet à des milliers de clients de partager un petit ensemble chaud de connexions à la base.

- **Lambda + RDS = RDS Proxy. Toujours.** Si ces deux-là apparaissent dans la même phrase avec « too many connections » ou « connection errors », vous avez fini de lire.
- Bonus : le proxy **réduit aussi le temps de failover** (il conserve les connexions clientes et les redirige, au lieu que tout le monde re-résolve le DNS).

À retenir aussi : le **storage autoscaling** — RDS peut agrandir automatiquement son stockage quand il s'épuise (« la base manque sans cesse d'espace disque avec une croissance imprévisible » → activer le storage autoscaling).

## Aurora

Aurora est le moteur cloud-native d'AWS, **compatible MySQL et PostgreSQL** (votre application se connecte de la même façon). L'astuce d'architecture : Aurora **sépare le calcul du stockage**.

```text
   [Noeud writer]  [Reader]  [Reader] ...   ← calcul : jetable, enfichable
        │             │         │
   ═════╧═════════════╧═════════╧═════════
     Stockage partagé : 6 copies sur 3 AZ, auto-réparateur,
     croissance automatique jusqu'à 128 TiB
     (256 TiB sur les versions Aurora récentes)
```

Comme chaque noeud se branche sur le **même stockage partagé**, un writer défaillant est remplacé en promouvant simplement un reader qui voit déjà toutes les données :

- **Failover en moins de 30 secondes** (vs 60–120 s pour RDS Multi-AZ)
- **Jusqu'à 15 replicas avec un décalage de ~quelques millisecondes** (vs secondes en asynchrone sur RDS)
- **Le stockage grandit automatiquement jusqu'à 128 TiB** (256 TiB sur les versions récentes — voir corrections) — pas de provisionnement
- **Deux endpoints** : le **writer endpoint** (pointe vers le writer actuel, survit au failover) et le **reader endpoint** (répartit la charge entre tous les replicas). Les applications envoient les écritures à l'un et les lectures à l'autre — ne codez jamais en dur les adresses d'instances.

**Fonctionnalités spéciales d'Aurora — fonctionnalité → scénario :**

| Fonctionnalité | Le scénario auquel elle répond |
|---|---|
| **Serverless v2** | Charges **en dents de scie, imprévisibles ou inactives** — bases dev/test utilisées quelques heures par jour, la capacité s'ajuste seule, on paie ce qu'on consomme |
| **Global Database** | **DR inter-régions avec RPO ~1 seconde, RTO < 1 minute**, plus des lectures locales à faible latence sur d'autres continents. (Un simple read replica inter-régions = réplication plus lente, promotion plus lente — le distracteur « petit budget ») |
| **Cloning** | **Copie instantanée en copy-on-write** d'une base de production — une copie de staging/test de pleine taille en quelques minutes sans dupliquer le stockage |
| **Backtrack** | **Remonter le temps de la base sur place** (Aurora MySQL) — *« annuler un delete accidentel/une mauvaise migration RAPIDEMENT, sans restaurer depuis une sauvegarde »*, pas de nouvelle instance, pas d'attente de restauration |

RPO (Recovery Point Objective) = combien de données vous pouvez perdre ; RTO (Recovery Time Objective) = combien de temps avant d'être de nouveau opérationnel. Le couple « ~1 s / < 1 min » d'Aurora Global Database est un chiffre à mémoriser.

## Patterns de questions

> *« La base de données doit survivre à une panne d'AZ sans intervention manuelle »* → **Multi-AZ** (« survivre à une panne » + « automatique » = roue de secours, bascule DNS en 60–120 s).

> *« Les requêtes de reporting/analytique ralentissent la base de production »* → **Read Replica** (décharger les lectures vers une caisse supplémentaire — mais si les requêtes sont *toujours les mêmes*, **ElastiCache** l'emporte ; le replica est pour les requêtes **variées/complexes**).

> *« Des fonctions Lambda épuisent les connexions de la base »* → **RDS Proxy** (Lambda + RDS = Proxy, à chaque fois).

> *« Chiffrer une base RDS existante non chiffrée »* → **snapshot → copie avec chiffrement → restauration** (le chiffrement n'est possible qu'à la création ; c'est la danse du snapshot).

> *« Une application globale a besoin d'une DR inter-régions avec une reprise en moins d'1 minute »* → **Aurora Global Database** (RPO ~1 s, RTO < 1 min — rien d'autre n'en approche).

> *« La base de dev reste inactive les nuits et week-ends ; minimiser le coût »* → **Aurora Serverless v2** (en dents de scie/inactif/imprévisible = serverless).

> *« Besoin d'une copie complète de la base de production pour des tests, rapidement et à bas coût »* → **Aurora Cloning** (copy-on-write = instantané, quasi gratuit tant qu'il n'y a pas divergence).

> *« Un développeur a lancé un mauvais DELETE ; restaurer la base à il y a 5 minutes aussi vite que possible »* → **Aurora Backtrack** (remonter sur place — pas de restauration, pas de nouvelle instance).

> *« La conformité exige que les sauvegardes de la base soient conservées 7 ans »* → **Manual snapshots** (les sauvegardes automatiques plafonnent à 35 jours).

> *« L'application a besoin d'un accès au niveau de l'OS / d'un moteur de base personnalisé »* → **EC2** (ou RDS Custom pour Oracle/SQL Server) — RDS standard n'offre aucun accès à l'OS.

## Carte de poche (pocket card)

| Mot-clé dans la question | Réponse |
|---|---|
| survivre à une panne d'AZ, failover auto | **Multi-AZ** (sync, 60–120 s, bascule DNS) |
| le standby sert des lectures | **PIÈGE — jamais** |
| faire monter la lecture en charge, décharger le reporting | **Read Replica** (async, jusqu'à 15, promotion manuelle) |
| failover auto du replica | **PIÈGE — la promotion est manuelle** |
| mêmes requêtes encore et encore | ElastiCache (pas un replica) |
| connexions Lambda + RDS | **RDS Proxy** |
| sauvegardes > 35 jours / « conserver X ans » | **Manual snapshot** |
| restaurer à n'importe quel instant (≤ 35 jours) | Automated backups / PITR |
| chiffrer une base existante | **Snapshot → copie chiffrée → restauration** |
| accès OS / moteur personnalisé | EC2 ou RDS Custom |
| failover < 30 s, 15 replicas à faible décalage, croissance auto jusqu'à 128 TiB (256 TiB récent) | **Aurora** |
| charge en dents de scie / inactive / imprévisible | **Aurora Serverless v2** |
| DR inter-régions, RPO ~1 s, RTO < 1 min | **Aurora Global Database** |
| copie instantanée de la prod pour le staging | **Aurora Cloning** |
| annuler une erreur vite, sans restauration | **Aurora Backtrack** |

Vous savez maintenant maintenir la base debout et rapide. Mais quand le trafic de lecture de l'examen concerne *les mêmes* données chaudes des milliers de fois par seconde, même quinze replicas sont la mauvaise réponse, et c'est là que le caching avec ElastiCache prend le relais.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
