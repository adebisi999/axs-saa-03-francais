# Section 18 : EventBridge et Step Functions

## L'idée

Les applications AWS modernes sont événementielles : quelque chose se produit quelque part (« une commande a été passée », « il est 2 h du matin », « un ticket Zendesk a été créé »), et autre chose doit réagir. Deux services règnent ici, et l'examen aime les deux.

Imaginez une **salle de contrôle ferroviaire**. **EventBridge** est l'opérateur du standard : les trains (événements) arrivent de toutes les directions — services AWS, sociétés SaaS extérieures, vos propres applications — et l'opérateur lit le manifeste de chaque train et l'aiguille sur la bonne voie vers la bonne destination. **Step Functions** est le chef de gare avec son bloc-notes : il n'aiguille pas des trains au hasard, il conduit un *voyage planifié* du début à la fin — « arrêt ici, attente là, si le signal est rouge prendre la voie de dérivation, retenter le passage à niveau trois fois » — et note chaque étape dans un registre.

Posons le jargon : **EventBridge** (anciennement **CloudWatch Events** — même moteur, marque plus grande) est un **bus d'événements** serverless : un tuyau qui reçoit des événements JSON structurés et les confronte à des **règles** pour décider où ils vont. **Step Functions** est un **orchestrateur de workflows** : vous définissez une **state machine** (un organigramme en JSON) qui coordonne des fonctions Lambda et d'autres services étape par étape.

## EventBridge : le routeur d'événements d'AWS

Le flux est toujours le même, en trois temps :

```text
 SOURCES                    BUS + RÈGLES                CIBLES
┌──────────────┐          ┌──────────────┐          ┌──────────────┐
│ Services AWS │──event──▶│  Event bus   │──match──▶│ Lambda       │
│ Partenaires  │          │  Règle : le  │          │ SQS / SNS    │
│ SaaS (Zendesk│          │  pattern de  │          │ Step Functions│
│ Datadog...)  │          │  l'événement │          │ Kinesis      │
│ Apps perso   │          │  correspond ?│          │ ...20+ autres│
└──────────────┘          └──────────────┘          └──────────────┘
```

- **Sources** : presque tous les services AWS émettent des événements (« l'instance EC2 est passée à l'état stopped »), des **partenaires SaaS** comme Zendesk, Datadog, Auth0, Shopify livrent leurs événements directement sur un **partner event bus**, et vos propres applications peuvent envoyer des événements personnalisés via `PutEvents`.
- **Règles** : elles font du **filtrage sur le contenu** : correspondance sur **n'importe quel champ** du JSON de l'événement — source, detail-type, ou profondément dans la charge utile (du style « seulement les commandes où `amount > 1000` »). Ce filtrage riche est la marque de fabrique d'EventBridge.
- **Cibles** : Lambda, SQS, SNS, Step Functions, Kinesis, tasks ECS, un autre event bus... une règle peut distribuer vers plusieurs cibles.

Fonctionnalités supplémentaires sur lesquelles l'examen insiste :

- **Règles planifiées = cron serverless.** « Exécuter une Lambda chaque nuit à 2 h » → planification EventBridge (expression cron ou rate) → Lambda. **Pas d'instance EC2 avec un crontab** — c'est la mauvaise réponse à chaque fois.
- **Archive + replay** : enregistrer les événements d'un bus, puis les **rejouer** plus tard — parfait pour retraiter après un correctif de bug.
- **Schema registry** : EventBridge découvre les structures d'événements et génère des bindings de code, pour que les développeurs sachent quels champs attendre.
- **Event buses inter-comptes** : envoyer des événements du bus du compte A vers le bus du compte B — le pattern standard pour centraliser les événements dans une organisation multi-comptes.

**LE piège : EventBridge vs SNS.** Les deux « envoient des événements vers des cibles », donc les examens vous tendent des pièges. **EventBridge** = **filtrage riche sur le contenu, routage d'événements de services AWS et SaaS, planification, archive/replay**. **SNS** = **fan-out push massif** (millions d'abonnés, push mobile, SMS, e-mail). « Router des événements d'un fournisseur SaaS » ou « filtrer sur le contenu de l'événement » → EventBridge. « Diffuser un message à un très grand nombre d'abonnés » → SNS.

## Step Functions : l'orchestrateur de workflows

Une **state machine** est votre organigramme ; chaque case est un **état** (state) :

| État | Ce qu'il fait | Indice d'examen |
|---|---|---|
| **Task** | Fait le travail (invoque Lambda, ECS, DynamoDB, etc.) | l'étape ouvrière |
| **Choice** | Branchement if/else | « chemin différent selon le résultat » |
| **Wait** | Pause pendant une durée ou jusqu'à un horodatage | « attendre 3 jours puis... » |
| **Parallel** | Exécute des branches en même temps | « simultanément » |
| **Map** | For-each sur un tableau d'éléments | « traiter chaque élément d'une liste » |
| **Retry/Catch** | **Retries avec backoff exponentiel intégrés** | « réessayer avec backoff **sans code personnalisé** » |

Cette dernière ligne est de l'or : *« réessayer les étapes en échec avec un backoff exponentiel sans écrire de code de retry »* → **Step Functions**, point final.

**LE piège : le Lambda-chaining.** Le scénario : un processus multi-étapes où Lambda A appelle Lambda B qui appelle Lambda C, et c'est fragile, ou l'ensemble doit durer **plus de 15 minutes** (le timeout strict de Lambda), ou le métier exige **une gestion d'erreurs et un audit de chaque étape**. La réponse n'est **jamais** « des Lambdas qui appellent des Lambdas » — c'est **Step Functions qui orchestre les Lambdas**. Vous obtenez gratuitement un workflow visuel, un retry par étape et un historique complet d'exécution.

```text
À ÉVITER :  Lambda A ──▶ Lambda B ──▶ Lambda C    (fragile, 15 min max au total, pas d'audit)

À FAIRE  :  Step Functions
              Task(A) ──▶ Choice ─┬─▶ Task(B) ──Retry/Catch──▶ Task(C)
                                  └─▶ Wait / Parallel / Map …
              (historique de chaque étape, workflow > 15 min possible)
```

**Workflows Standard vs Express** — mémorisez ce tableau :

| | **Standard** | **Express** |
|---|---|---|
| Durée max | **1 AN** | **5 minutes** |
| Tarification | par **transition d'état** | par exécution/durée (moins cher à fort volume) |
| Historique d'exécution | **historique d'audit** complet dans la console | CloudWatch Logs uniquement |
| Usage | longue durée, **approbation humaine**, orienté audit | **fort volume, court** (ingestion IoT, streaming) |

« Le workflow comprend une **étape d'approbation humaine** » ou « dure des jours » → **Standard**. « **Des centaines de milliers de courts événements IoT par seconde**, sensible au coût » → **Express**.

## Patterns de questions

> *« Exécuter une Lambda de nettoyage chaque nuit à 2 h sans gérer de serveurs. »* → **Règle planifiée EventBridge → Lambda** (cron serverless, pas de crontab EC2).

> *« Ingérer des événements de Zendesk/Datadog dans AWS et les router vers Lambda. »* → **EventBridge partner event bus** (l'intégration SaaS est le terrain exclusif d'EventBridge).

> *« Le workflow de commande nécessite des retries, une gestion d'erreurs et une approbation manuelle qui peut prendre des jours. »* → **Step Functions Standard** (jusqu'à 1 an + humain dans la boucle).

> *« Un pipeline de données multi-étapes de Lambdas dépasse 15 minutes de bout en bout. »* → **Step Functions** (orchestrer, ne pas chaîner — le plafond de 15 min de Lambda s'applique par fonction, le workflow peut durer bien plus).

> *« Traiter chaque élément d'un tableau d'enregistrements comme une étape distincte. »* → **état Map** (for-each intégré).

> *« Besoin d'une piste d'audit montrant l'entrée/sortie de chaque étape de chaque exécution. »* → **historique d'exécution Step Functions Standard**.

> *« Router seulement les événements dont un champ JSON précis correspond à une valeur, vers différentes cibles. »* → **règle EventBridge avec filtrage sur le contenu**.

> *« Des millions d'exécutions de workflows courtes et très fréquentes au moindre coût. »* → **Step Functions Express**.

> *« Retraiter les événements de la semaine dernière après correction d'un bug. »* → **EventBridge archive + replay**.

> *« Réessayer une étape en échec avec un backoff exponentiel, sans code de retry personnalisé. »* → **Retry de Step Functions** (intégré à la définition de l'état).

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| Cron serverless / « tâche de nuit » | Règle planifiée EventBridge |
| Événements SaaS (Zendesk, Datadog) | EventBridge partner event bus |
| Filtrage d'événements sur le contenu | Règle EventBridge |
| Rejouer des événements passés | EventBridge archive + replay |
| Routage d'événements inter-comptes | Bus EventBridge inter-comptes |
| Énorme fan-out push / SMS / mobile | SNS (pas EventBridge) |
| Workflow multi-étapes, retries, audit | Step Functions |
| Workflow > 15 min | Step Functions (pas une chaîne de Lambdas) |
| Approbation humaine / jusqu'à 1 an | Workflow Standard |
| IoT court à fort volume / < 5 min | Workflow Express |
| For-each sur des éléments | État Map |
| Logique de branchement | État Choice |
| Retries avec backoff, sans code | Retry intégré |

EventBridge décide *quel* travail doit avoir lieu quand un événement arrive ; Step Functions s'assure que le travail en plusieurs étapes *se termine correctement* — et ensuite nous rencontrons les services qui surveillent tout le reste : CloudWatch, CloudTrail et Config.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
