# Section 13 : Lambda

## L'idée

Imaginez un entrepreneur qui **se matérialise sur votre pas de porte à l'instant où la sonnette retentit**, fait exactement un travail, disparaît — et ne vous facture que les minutes pendant lesquelles il a existé. Pas de salaire, pas de temps mort, pas de bureau. Vous sonnez mille fois en même temps ? Mille entrepreneurs se matérialisent en parallèle. **Voilà Lambda : du code sans ordinateur.**

Posons les mots : Lambda est du **calcul serverless**. Vous téléversez une **fonction** (votre code), vous dites à AWS quel **événement** la déclenche (un dépôt S3, un appel d'API, un planning), et AWS l'exécute — le provisionnement, la mise à l'échelle et les correctifs vous sont invisibles. Vous payez **à la milliseconde d'exécution**, et le service **s'adapte automatiquement à chaque événement**. Pas de trafic = pas de coût. C'est l'architecture *événementielle* (event-driven) : il se passe quelque chose, du code réagit.

### Limites strictes — là où se cache la moitié des pièges

| Limite | Valeur |
|---|---|
| **Durée d'exécution max** | **15 MINUTES** |
| Mémoire | **128 Mo – 10 Go** |
| CPU | **évolue AVEC la mémoire** (pas de réglage CPU séparé) |
| Stockage éphémère `/tmp` | jusqu'à **10 Go** |
| Package de déploiement | **50 Mo zippé / 250 Mo décompressé** |
| Image de conteneur | jusqu'à **10 Go** |
| Concurrence par défaut par région | **1 000** (relevable) |

**LE piège :** *« un traitement vidéo de 2 heures »* → **PAS Lambda** — plafond de 15 minutes. Réponse : **AWS Batch** ou **ECS/Fargate**. **Step Functions** n'est correct que si le travail peut être **découpé en morceaux de moins de 15 minutes chacun**.

**LE piège (le favori contre-intuitif) :** *« une fonction Lambda limitée par le CPU est lente — comment l'accélérer ? »* → **augmenter la mémoire**. Il n'existe pas de réglage CPU ; **plus de mémoire = plus de CPU**. Ça ressemble à une mauvaise réponse. C'est la bonne.

### Trois façons d'invoquer une Lambda

Pensez à la façon dont le courrier vous parvient : quelqu'un **vous le remet en main propre et attend** une réponse, quelqu'un **le glisse dans la fente** et s'en va, ou **vous allez à la boîte postale** chercher un lot.

1. **Synchrone** (remis en main propre) : l'appelant **attend** le résultat. Classique : **API Gateway** → Lambda. Les erreurs remontent directement à l'appelant.
2. **Asynchrone** (par la fente) : la source **POUSSE** l'événement et repart — **S3, SNS, EventBridge**. Lambda le met en file, et en cas d'échec **réessaie deux fois**, puis l'événement est **perdu** — sauf si vous configurez une **DLQ (dead-letter queue, file de lettres mortes) ou une destination d'échec**. **LE piège :** *« les événements invoqués de façon asynchrone sont perdus en cas d'échec »* → **ajouter une DLQ / une destination on-failure**.
3. **Event Source Mapping** (boîte postale) : pour **SQS, Kinesis et DynamoDB Streams**, la source ne frappe pas à la porte — **Lambda TIRE (pull)**, interroge le flux/la file et récupère les enregistrements **par lots**. Les lots en échec **retournent dans la file** puis, à terme, vers la **DLQ propre à la file**. Push contre pull : ceux qui frappent (S3/SNS/EventBridge) contre les boîtes qu'il faut aller relever (SQS/Kinesis/Streams).

```text
Synchrone    Client ──requête──▶ API Gateway ──▶ Lambda ──▶ réponse (le client attend)
Asynchrone   S3/SNS/EventBridge ──push──▶ [file interne] ──▶ Lambda
                                                │ échec : 2 retries, puis DLQ / destination on-failure
Event Source SQS / Kinesis / DDB Streams ◀──pull (lots)── Lambda
Mapping                                          │ échec : le lot retourne dans la file (puis DLQ de la file)
```

### Démarrages à froid et les deux « concurrences »

À la première invocation après une période d'inactivité, AWS doit matérialiser l'entrepreneur — charger le runtime et le code. Cette pause est un **cold start** (démarrage à froid), et il apparaît dans les énoncés sous la forme *« pics de latence sporadiques après des périodes d'inactivité »*.

Deux réglages aux noms proches, aux rôles opposés — moyen mnémotechnique : **P = Pre-warmed (préchauffé), R = Restricted (restreint)** :

- **Provisioned Concurrency** = instances **Pre-warmed** toujours prêtes → **supprime les cold starts**. Réponse aux questions de latence.
- **Reserved Concurrency** = un plafond **Restricted** sur le nombre de copies pouvant tourner simultanément → **protège les systèmes en aval** (p. ex. une base legacy fragile qui meurt au-delà de 50 connexions).

### Lambda dans un VPC

Par défaut, Lambda s'exécute hors de votre VPC : elle peut joindre Internet mais pas vos ressources privées. Placez-la **dans le VPC** (elle reçoit une **ENI** — Elastic Network Interface — dans votre sous-réseau) et elle peut joindre une RDS privée... mais **elle PERD l'accès à Internet**. Besoin des deux ? **NAT Gateway** (ou des VPC endpoints pour les services AWS).

Et dès que **Lambda parle à RDS** : des centaines de fonctions éphémères ouvrant chacune leur propre connexion épuiseront la base. La réponse est **RDS Proxy** — un pooleur de connexions qui partage un pool de connexions chaudes. Lambda + RDS dans la même phrase → **RDS Proxy**, toujours.

### Les à-côtés que l'examen saupoudre

- **Execution role** : le **rôle IAM attaché à la fonction** EST ses permissions. « Lambda ne peut pas écrire dans DynamoDB » → corriger l'execution role.
- **Layers** : empaqueter **bibliothèques/dépendances partagées** une fois, les réutiliser dans plusieurs fonctions.
- **Images de conteneur** : déployer Lambda sous forme de conteneur jusqu'à **10 Go** — la réponse quand les dépendances dépassent la limite de 250 Mo du zip.
- **Variables d'environnement** : la configuration hors du code ; chiffrer les secrets avec **KMS**.
- **Règle planifiée EventBridge → Lambda** = **cron serverless**. Tout *« exécuter une tâche chaque nuit à 2 h sans serveur »* → ceci.

### Du code en périphérie : Lambda@Edge vs CloudFront Functions

Les deux exécutent du code dans les edge locations CloudFront ; la différence est muscle contre vitesse :

| | **Lambda@Edge** | **CloudFront Functions** |
|---|---|---|
| Runtime | Node.js/Python, jusqu'à quelques secondes | JavaScript uniquement, **sous la milliseconde** |
| **Appels réseau** | **OUI** | **NON** |
| Points d'accroche | requête/réponse **viewer + origin** | requête/réponse **viewer** uniquement |
| Coût | référence | **~1/6 du prix** |
| Usage | **validation JWT/auth, sélection d'origine**, vraie logique | **manipulation d'en-têtes, réécritures/redirections d'URL** — retouches triviales à très grande échelle |

Règle : *appels externes ou vraie logique* → **Lambda@Edge** ; *retouche triviale d'en-tête/URL sur chaque requête* → **CloudFront Functions**.

## Patterns de questions

> *« Un traitement de transcodage vidéo de 90 minutes peut-il tourner sur Lambda ? »* → **Non — AWS Batch / Fargate** (limite stricte de 15 minutes ; Step Functions seulement si divisible en étapes < 15 min)
> *« Générer une miniature chaque fois qu'une image arrive dans S3 »* → **notification d'événement S3 → Lambda** (le déclencheur asynchrone canonique)
> *« L'API est rapide d'habitude mais a des pics de latence après des périodes d'inactivité »* → **Provisioned Concurrency** (Pre-warmed = pas de cold starts)
> *« La montée en charge de Lambda submerge une base legacy qui ne gère que 50 connexions »* → plafond **Reserved Concurrency** (Restricted) — et mentionner **RDS Proxy**
> *« Lambda doit interroger une base RDS dans un sous-réseau privé »* → **attacher Lambda au VPC + RDS Proxy** (ajouter un NAT si elle a encore besoin d'Internet)
> *« Une fonction gourmande en CPU est trop lente »* → **augmenter la mémoire** (le CPU évolue avec la mémoire — la contre-intuitive)
> *« Exécuter un script de nettoyage chaque nuit à 2 h, sans serveur »* → **planification EventBridge → Lambda** (cron serverless)
> *« Valider des jetons JWT / appeler un service d'authentification externe en périphérie »* → **Lambda@Edge** (appels réseau permis ; CF Functions ne peut pas)
> *« Réécrire des URL ou ajouter des en-têtes de sécurité sur des millions de requêtes, au moindre coût »* → **CloudFront Functions** (sub-ms, ~1/6 du prix, pas de réseau)
> *« Une fonction invoquée de façon asynchrone échoue et les événements disparaissent »* → **DLQ / destination on-failure** (l'asynchrone réessaie deux fois, puis abandonne)
> *« Lambda doit traiter des messages SQS »* → **Event Source Mapping** (Lambda tire par lots ; les échecs retournent dans la file)

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| Tâche > 15 minutes | PAS Lambda → Batch / Fargate |
| Divisible en étapes < 15 min | Step Functions |
| Fonction lente liée au CPU | Augmenter la mémoire |
| Latence de cold start | Provisioned Concurrency (Pre-warmed) |
| Protéger l'aval / plafonner les invocations | Reserved Concurrency (Restricted) |
| Lambda + RDS | RDS Proxy (+ config VPC) |
| Lambda en VPC sans Internet | NAT Gateway / VPC endpoints |
| Échecs asynchrones perdus | DLQ / destination d'échec |
| SQS / Kinesis / DDB Streams | Event Source Mapping (pull, lots) |
| S3 / SNS / EventBridge | Push asynchrone (2 retries) |
| Cron serverless | Planification EventBridge → Lambda |
| Dépendances partagées | Layers |
| Dépendances > 250 Mo | Image de conteneur (10 Go) |
| Permissions de la fonction | Execution role |
| Edge + appels réseau / JWT | Lambda@Edge |
| Edge, retouche en-tête/URL, au moindre coût | CloudFront Functions |
| Runtime / mémoire / concurrence max | 15 min / 10 Go / 1 000 par défaut |

Lambda est la colle de tous les schémas serverless que vous avez construits jusqu'ici — CloudFront vers API Gateway vers Lambda vers DynamoDB — et avec ces quatre sections, vous maîtrisez désormais toute cette pile de bout en bout.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
