# Section 10 : DynamoDB

## L'idée

Imaginez le comptoir du vestiaire d'un immense stade. Vous remettez votre manteau, vous recevez le ticket **n°48291**. Plus tard, vous rendez le ticket et — instantanément — votre manteau apparaît. La préposée ne *cherche* jamais dans les portants ; le numéro du ticket lui indique exactement vers quel crochet aller. Peu importe que le stade contienne 500 personnes ou 5 millions : un ticket, un crochet, une prise. **C'est ça, DynamoDB.**

DynamoDB est la **base de données NoSQL serverless** d'AWS. Décortiquons :

- **Serverless** = vous ne voyez, ne patchez, ne dimensionnez ni ne vous connectez jamais à un serveur. Pas de types d'instance, pas de pools de connexions, pas de fenêtres de maintenance. Vous appelez simplement une API.
- **NoSQL** = les données vivent sous forme d'**items** (comme des lignes) avec des attributs flexibles (comme des colonnes, mais chaque item peut en avoir de différents). Pas de jointures, pas de schéma rigide.

Son super-pouvoir est la promesse affichée : **une latence à un chiffre en millisecondes, à N'IMPORTE QUELLE échelle**. Dix requêtes par seconde ou dix millions : même vitesse. C'est l'astuce du vestiaire : chaque lecture va directement à un crochet via une clé, jamais par une recherche.

### DynamoDB vs RDS — la première bifurcation de chaque question

| Le scénario dit... | Choisir |
|---|---|
| Jointures, requêtes complexes, application SQL existante, schéma relationnel | **RDS / Aurora** |
| Échelle massive, serverless, lectures clé-valeur, latence en millisecondes, croissance imprévisible | **DynamoDB** |

**LE piège :** *« migrer sans changement de code depuis MySQL »* → c'est **RDS/Aurora**, jamais DynamoDB. NoSQL signifie réécrire les requêtes.

### Clés et hot partitions

Chaque table a besoin d'une **partition key** (le ticket du vestiaire — détermine quelle partition physique stocke l'item), plus d'une **sort key** optionnelle (ordonne les items *au sein* d'une partition, pour qu'un client puisse avoir plusieurs commandes triées par date).

DynamoDB répartit les données entre partitions en hachant la partition key. Si la clé de tout le monde est `country = "USA"`, tout le trafic s'écrase sur une partition — une **hot partition** — et vous êtes throttlé pendant que le reste de la table reste inactif.

**Règle : choisissez une partition key à forte cardinalité** (beaucoup de valeurs distinctes : `user_id`, `order_id`), pas à faible cardinalité (`status`, `country`, `date`).

```text
Bonne clé (user_id) :          Mauvaise clé (country) :
[P1][P2][P3][P4]               [P1][P2][P3][P4]
 ▲▲  ▲▲  ▲▲  ▲▲                ████  .   .   .
 répartition égale              chaude ! inactives
```

### Modes de capacité — même logique que la tarification EC2

- **Provisioned** : vous déclarez la capacité de lecture/écriture à l'avance. **Moins cher pour un trafic stable et prévisible.** Ajoutez l'**auto scaling** pour fléchir dans des bornes. (C'est votre instinct Reserved Instance.)
- **On-Demand** : paiement par requête, aucune planification. **À choisir pour les charges en dents de scie, imprévisibles ou toutes neuves** — ventes flash, nouvelles applications au trafic inconnu. (C'est l'instinct EC2 On-Demand.)

**LE piège :** *« l'application est throttlée pendant des pics de trafic imprévisibles »* → passer en **mode On-Demand**. Ne sur-provisionnez pas.

### RCU / WCU — l'arithmétique de l'examen

| Unité | Vous offre |
|---|---|
| **1 RCU** | **1 lecture fortement cohérente (strongly consistent)**/s, item ≤ 4 KB — ou **2 lectures à cohérence éventuelle (eventually consistent)**/s |
| **1 WCU** | **1 écriture**/s, item ≤ **1 KB** |

La cohérence éventuelle coûte moitié prix car elle peut servir une copie légèrement périmée (d'un battement de cœur). **« Doit toujours lire la dernière écriture »** → demander une **lecture fortement cohérente** (la valeur par défaut est éventuelle).

### Le bestiaire des fonctionnalités → correspondance de scénarios

| Fonctionnalité | La phrase clé |
|---|---|
| **DAX** (DynamoDB Accelerator) | Cache en mémoire devant DynamoDB : lectures en **microsecondes**, **compatible API = ZÉRO changement de code**, fonctionne **uniquement** avec DynamoDB. (Besoin de cache pour autre chose, ou de flexibilité au niveau du code → ElastiCache.) |
| **Global Tables** | **Multi-région ACTIVE-ACTIVE** : les utilisateurs lisent *et écrivent* localement dans chaque région, DynamoDB réplique. Nécessite que **Streams soit activé**. Contraste : **Aurora Global Database = une seule région en écriture** (écritures active-passive). |
| **Streams** | Un **flux de changements** : chaque insert/update/delete est enregistré pendant **24 heures**, déclenchant typiquement **Lambda**. Mot-clé : *« réagir aux changements d'items »*. |
| **TTL** (Time To Live) | Mettez un attribut d'horodatage d'expiration sur les items → DynamoDB **les supprime automatiquement GRATUITEMENT** (aucun WCU). La suppression a lieu **quelque temps après** l'expiration (typiquement sous quelques jours), pas à la seconde exacte. Classique : données de session, jetons temporaires. |
| **GSI** (Global Secondary Index) | Interroger la table par un **autre attribut** (ex. par email quand la clé est user_id). Peut être ajouté **À TOUT MOMENT**, a **sa propre capacité**. |
| **LSI** (Local Secondary Index) | Sort key alternative, même partition key — mais ne peut être créé **qu'À LA CRÉATION de la table**. **LE piège :** si la table existe déjà, LSI est la mauvaise réponse ; choisir **GSI**. |
| **Transactions** | **ACID** sur plusieurs items/tables — tout ou rien. Coûte **2x** la capacité. Mot-clé : *« atomique »*, *« tout réussit ou rien »*. |
| **PITR** (Point-In-Time Recovery) | Sauvegarde continue, restauration à n'importe quelle seconde des **35** derniers jours. |

### Deux autres incontournables de l'examen

**La pile serverless emblématique** — mémorisez la chaîne :

```text
Utilisateur → CloudFront → API Gateway → Lambda → DynamoDB
                 (CDN)    (porte d'entrée) (code)  (données)
```

Toute question demandant une « architecture web/API entièrement serverless » assemble cela.

**Limite d'item de 400 KB.** Un item ne peut pas dépasser 400 KB. Vous stockez des images/documents ? **Mettez l'objet dans S3, stockez le pointeur S3 (clé/URL) dans DynamoDB.** Ce motif S3 + pointeur est une bonne réponse récurrente.

## Patterns de questions

> *« Une vente flash provoque des pics imprévisibles ; la table est throttlée »* → **mode de capacité On-Demand** (le paiement à la requête absorbe les pics)

> *« Réduire la latence de lecture à des microsecondes sans changer le code de l'application »* → **DAX** (cache compatible API, DynamoDB uniquement)

> *« Des utilisateurs mondiaux ont besoin de lectures ET d'écritures à faible latence dans chaque région »* → **Global Tables** (active-active ; Aurora Global n'a qu'un writer)

> *« Exécuter une logique personnalisée à chaque ajout ou modification d'item »* → **DynamoDB Streams + Lambda** (le flux de changements sur 24 heures déclenche des fonctions)

> *« Supprimer automatiquement les enregistrements de session après 30 minutes, sans frais »* → **TTL** (suppression automatique gratuite, délai non instantané)

> *« Table clé sur user_id, mais l'application doit aussi interroger par email »* → **GSI** (nouvel attribut de requête, ajoutable à tout moment — LSI est l'appât « uniquement à la création »)

> *« Débiter un compte et en créditer un autre — les deux ou aucun »* → **DynamoDB Transactions** (ACID, coût de capacité 2x)

> *« Stocker des documents de 2 MB par enregistrement »* → **S3 pour l'objet, DynamoDB garde le pointeur** (limite d'item de 400 KB)

> *« L'application doit toujours voir l'écriture la plus récente »* → **Lecture fortement cohérente** (1 RCU vs 2 lectures éventuelles)

> *« Le reporting nécessite des jointures sur de nombreuses tables »* → **RDS/Aurora**, pas DynamoDB (relationnel = SQL)

## Carte de poche (pocket card)

| Mot-clé | Réponse |
|---|---|
| NoSQL serverless, clé-valeur, toute échelle | DynamoDB |
| Jointures / SQL complexe | RDS ou Aurora à la place |
| Trafic en dents de scie / inconnu | Mode On-Demand |
| Trafic stable et prévisible | Provisioned (+ auto scaling) |
| Microsecondes, sans changement de code | DAX |
| Multi-région active-active | Global Tables (nécessite Streams) |
| Réagir aux changements d'items | Streams → Lambda |
| Expiration automatique gratuite d'items | TTL |
| Interroger par un autre attribut, table existante | GSI (LSI = piège de la création) |
| Atomique multi-items | Transactions (coût 2x) |
| Restaurer à n'importe quelle seconde, 35 jours | PITR |
| Item > 400 KB | S3 + pointeur |
| 1 RCU | 1 lecture forte ou 2 éventuelles ≤ 4 KB |
| 1 WCU | 1 écriture ≤ 1 KB |

DynamoDB vous donne des réponses en millisecondes pour toujours, mais quand même les millisecondes sont trop lentes, on se tourne vers la couche en mémoire, et c'est là qu'ElastiCache (Section 11) reprend l'histoire.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
