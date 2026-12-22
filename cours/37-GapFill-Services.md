# Section 37 : Les services de comblement (petits mais testés)

## L'idée

Vous avez construit les gratte-ciel — EC2, S3, VPC, RDS. Cette section est le **présentoir d'épices** : des dizaines de petits pots que vous n'utiliserez chacun qu'une fois, mais quand la recette demande du safran, seul le safran convient. Chacun de ces services apparaît à l'examen **une ou deux fois**, presque toujours comme une question de pure **correspondance de mots-clés**. Pas besoin de profondeur ; il faut entendre le mot-signal et coller la bonne étiquette. C'est la section au meilleur rapport points/minute — des points faciles cachés à la vue de tous.

Lisez chaque entrée ainsi : *mot-clé signal → service*. C'est vraiment comme cela que fonctionnent les questions.

## Migration et messagerie

**Amazon MQ** — broker de messages managé **ActiveMQ / RabbitMQ**. Signal : *« l'application existante utilise **MQTT / AMQP / JMS** (protocoles de messagerie standard) et doit migrer avec **une réécriture minimale**. »* LE piège : pour les **nouvelles** applications, AWS veut **SQS/SNS** — MQ ne sert qu'à migrer telles quelles des applications existantes basées sur un broker.

**Application Migration Service (MGN)** — l'outil de **lift-and-shift (rehost)**. Installe un agent sur vos serveurs sur site, fait une **réplication continue au niveau bloc** vers AWS, puis vous **basculez** vers EC2 avec quelques minutes d'indisponibilité. Signal : *« migrer des serveurs vers AWS avec un minimum de changements. »*

**Elastic Disaster Recovery (DRS)** — le jumeau de MGN, mais pour la **DR au lieu de la migration** : même réplication continue, mais vous ne lancez les instances de récupération qu'en cas de sinistre. **RPO en secondes, RTO en minutes**, et peu coûteux au repos. Signal : *« reprise après sinistre économique pour serveurs physiques/virtuels/cloud. »*

**DMS + SCT** — **Database Migration Service** déplace des bases de données (et peut faire de la **réplication continue**, la source reste active pendant la migration). Si les moteurs diffèrent — Oracle → Aurora — c'est une migration **hétérogène** et vous ajoutez d'abord le **Schema Conversion Tool (SCT)**. Même moteur = DMS seul ; **moteur différent = DMS + SCT**.

**Les 7 R de la migration** — une ligne chacun :

| R | Signification |
|---|---|
| **Rehost** | Lift-and-shift, sans changement (MGN) |
| **Replatform** | Lift-and-tinker (p. ex. MySQL auto-géré → RDS) |
| **Repurchase** | L'abandonner, acheter du SaaS à la place |
| **Refactor** | Ré-architecturer pour le cloud (p. ex. monolithe → serverless) |
| **Relocate** | Déplacer VMware en bloc (VMware Cloud on AWS) |
| **Retain** | Le laisser sur site pour l'instant |
| **Retire** | L'éteindre, personne ne l'utilisait de toute façon |

## Certificats et petits éléments réseau

**ACM (AWS Certificate Manager)** — **certificats TLS/SSL publics gratuits** avec **renouvellement automatique**, attachables à ALB, CloudFront, API Gateway. Deux faits d'examen : un certificat pour **CloudFront DOIT se trouver dans us-east-1** (n'importe quelle région convient pour un ALB régional), et **les certificats publics ACM classiques ne s'exportent pas pour être installés sur une instance EC2** — ACM ne s'attache qu'aux services intégrés. (Depuis 2025, ACM propose en option des certificats publics *exportables*, payants ; à l'examen, la réponse attendue reste « non exportable ».)

**Egress-only Internet Gateway** — le « NAT gateway » **IPv6**. Les adresses IPv6 sont toutes publiques, donc le NAT ne s'applique pas ; cette passerelle permet aux instances IPv6 d'établir des connexions **sortantes uniquement** tout en bloquant l'entrant. Signal : *« les instances IPv6 ont besoin d'un accès internet sortant, pas d'entrant. »*

**Route 53 Resolver endpoints** — plomberie DNS hybride. **Inbound endpoint** : requêtes DNS **site → VPC** (votre datacenter résout les noms privés AWS). **Outbound endpoint** : requêtes DNS **VPC → site** (AWS résout vos noms d'entreprise). Retenez-le du point de vue du VPC : dans quel sens arrivent les *requêtes* ?

```text
 Site (on-prem)                         VPC
   | --- requêtes DNS --> [Inbound endpoint]  --> noms privés AWS
   | <-- requêtes DNS --- [Outbound endpoint] <-- noms d'entreprise
```

## Infrastructure edge et hybride

| Service | En une phrase | Mot-clé signal |
|---|---|---|
| **Outposts** | Racks gérés par AWS installés physiquement **DANS votre datacenter** | "data residency," "must stay on-premises but use AWS APIs" |
| **Local Zones** | Extension AWS dans une **métropole** proche de vos utilisateurs | "**single-digit millisecond** latency to users in Los Angeles" |
| **Wavelength** | Calcul AWS intégré aux **réseaux télécoms 5G** | "5G," "mobile edge" |

## Famille analytique

| Service | En une phrase | Mot-clé signal |
|---|---|---|
| **Glue** | **ETL serverless** (extract-transform-load) + **Data Catalog** + crawlers qui découvrent automatiquement les schémas | "serverless data preparation/catalog" |
| **EMR** | Cluster **Hadoop/Spark** managé ; utilisez **Spot pour les task nodes** pour réduire le coût | "**Apache Spark**," "big data frameworks" |
| **MSK** | **Apache Kafka** managé | le mot « **Kafka** » — c'est tout |
| **Athena** | Requêtes SQL directement sur S3, paiement par requête (vous connaissez) | "query S3 with SQL" |
| **QuickSight** | **Tableaux de bord BI** et visualisations | "business dashboards for management" |
| **Lake Formation** | Construire un **data lake** vite + **contrôle d'accès fin (lignes/colonnes)** | "central data lake with granular permissions" |
| **AppFlow** | Déplacer des données d'**applications SaaS (Salesforce, Slack) → S3/Redshift**, sans code | "Salesforce data into S3" |

LE piège : « streaming » seul → Kinesis ; mais « **Kafka** » nommé explicitement → **MSK**. AWS respecte le nom propre.

## ML en une ligne (pure correspondance de mots-clés)

| Service | Fait | Signal |
|---|---|---|
| **Rekognition** | Analyse d'**images/vidéo** | face detection, content moderation |
| **Transcribe** | **Parole → texte** | call transcripts, subtitles |
| **Polly** | **Texte → parole** | "app reads articles aloud" |
| **Translate** | Traduction de langues | "localize to 12 languages" |
| **Comprehend** | Analyse **NLP / sentiments** | "customer review sentiment" |
| **Textract** | **Extrait texte + données de formulaires/factures scannés** — comprend tableaux et champs, **au-delà du simple OCR** | "process scanned documents/forms" |
| **Kendra** | **Recherche documentaire intelligente** (réponses en langage naturel depuis vos documents) | "enterprise search across wikis/manuals" |
| **Personalize** | Moteur de **recommandations** | "customers also bought" |
| **Forecast** | **Prédictions** de séries temporelles | "predict inventory demand" |
| **Lex** | **Chatbots** (la technologie derrière Alexa) | "conversational bot" |
| **SageMaker** | Construire/entraîner/déployer des **modèles ML personnalisés** | "data scientists need to train models" |

LE piège : extraction de factures/formulaires scannés → **Textract**, pas Rekognition (images ≠ documents) ni Comprehend (c'est le sens, pas l'extraction).

## La suite Systems Manager (SSM)

Un service, plusieurs fonctions favorites de l'examen :

- **Session Manager** — accès shell aux instances **sans clés SSH, sans bastion, sans port 22 ouvert**, tout journalisé. Signal : *« accès sécurisé aux instances sans ouvrir de ports entrants. »*
- **Run Command** — exécuter des scripts **sur toute une flotte** d'un coup, sans SSH.
- **Patch Manager** — **correctifs OS automatisés** selon un calendrier (maintenance windows).
- **Hybride** : installez l'agent SSM sur des **serveurs sur site** et gérez-les à côté d'EC2.

## Services pour développeurs et applications

**AWS Batch** — exécute de **longs jobs batch** comme conteneurs Docker ; les planifie sur EC2/Spot pour vous. Signal : *« le job tourne pendant des heures »* — la porte de sortie de la **limite de 15 minutes de Lambda**.

**AppSync** — API **GraphQL** managée. Mots-signaux : « **GraphQL** », « **real-time subscriptions** », « **offline sync** » pour le mobile. L'un des trois → AppSync.

**Amplify** — **démarrage rapide** d'applications web/mobiles full-stack : hébergement, authentification, backend reliés. Signal : *« l'équipe front-end veut construire et déployer vite sans gérer d'infrastructure. »*

**SES (Simple Email Service)** — envoie des **e-mails d'application** à grande échelle (reçus, notifications, marketing). Signal : *« l'application doit envoyer des e-mails. »* (Les e-mails SNS sont des alertes texte brut pour l'exploitation ; SES sert aux vrais e-mails.)

**S3 Batch Operations** — exécute une opération sur **des milliards d'objets EXISTANTS** : copier, taguer, restaurer, ou — le favori de l'examen — **« chiffrer tous les objets existants du bucket »**. Le chiffrement par défaut du bucket ne couvre que les *nouveaux* envois ; Batch Operations répare l'historique.

**Aurora cloning** (rappel) — **clone copy-on-write** d'une BD Aurora de production en minutes, sans copie complète, bon marché. Signal : *« tester sur les données de production rapidement sans impacter la production. »*

**X-Ray** — **traçage distribué** : suivre une requête à travers les microservices pour trouver le maillon lent/défaillant. Signal : *« identifier les goulots de performance entre microservices. »* (CloudWatch = métriques/logs ; X-Ray = le voyage de la requête.)

**AWS Artifact** — portail en libre-service pour télécharger les **rapports de conformité AWS** (SOC, PCI, ISO). Signal : *« les auditeurs ont besoin d'une preuve de la conformité d'AWS. »* Aucun agent, aucune configuration — juste le guichet de téléchargement des papiers.

## Patterns de questions

> *"Une application sur site existante utilise RabbitMQ avec AMQP ; migrer avec un minimum de changements de code"* → **Amazon MQ** (mots-clés de protocoles = MQ ; SQS imposerait de réécrire)

> *"HTTPS sur CloudFront avec un domaine personnalisé — où est le certificat ?"* → **ACM dans us-east-1** (CloudFront ne lit que les certificats de N. Virginia)

> *"Des instances IPv6 ont besoin d'un accès internet sortant mais doivent bloquer l'entrant"* → **Egress-only Internet Gateway** (la réponse IPv6 ; le NAT gateway est IPv4)

> *"Extraire automatiquement champs et tableaux de factures scannées"* → **Textract** (formulaires/documents, au-delà de l'OCR — pas Rekognition)

> *"Migrer un cluster Apache Kafka auto-géré sans changer les applications"* → **MSK** (le mot Kafka fait tout le travail)

> *"Une application mobile a besoin d'une API GraphQL avec synchronisation de données en temps réel"* → **AppSync** (GraphQL/subscriptions/offline = AppSync à chaque fois)

> *"Appliquer automatiquement les correctifs de sécurité OS à 500 instances EC2 chaque mois"* → **SSM Patch Manager** (patch de flotte selon calendrier)

> *"Chiffrer tous les objets déjà stockés dans un bucket S3"* → **S3 Batch Operations** (le chiffrement par défaut ne couvre que les nouveaux objets)

> *"L'équipe data a besoin d'Apache Spark managé pour un traitement nocturne à bas coût"* → **EMR avec task nodes Spot** (Spark = EMR ; Spot = pas cher)

> *"La réglementation exige d'exécuter les charges dans le datacenter de l'entreprise avec des services AWS"* → **Outposts** (racks AWS dans vos locaux — data residency)

> *"Accès shell à des instances privées sans clés SSH ni bastions"* → **SSM Session Manager** (pas de port 22, entièrement audité)

> *"Migrer Oracle vers Aurora PostgreSQL"* → **DMS + SCT** (moteurs différents = hétérogène = ajouter le Schema Conversion Tool)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| MQTT / AMQP / JMS, réécriture minimale | Amazon MQ |
| Lift-and-shift de serveurs (rehost) | MGN |
| Réplication DR, RPO secondes | Elastic Disaster Recovery (DRS) |
| Migration BD, moteurs différents | DMS + SCT |
| Certificats TLS gratuits à renouvellement auto | ACM |
| Région du certificat CloudFront | us-east-1 (toujours) |
| IPv6 sortant uniquement | Egress-only Internet Gateway |
| DNS site → VPC | Resolver inbound endpoint |
| DNS VPC → site | Resolver outbound endpoint |
| Racks AWS dans votre datacenter | Outposts |
| Quelques ms vers une métropole | Local Zones |
| Edge 5G | Wavelength |
| ETL serverless + catalogue | Glue |
| Spark / Hadoop | EMR |
| Kafka | MSK |
| Tableaux de bord BI | QuickSight |
| Data lake + accès fin | Lake Formation |
| SaaS → S3 | AppFlow |
| Analyse images/vidéo | Rekognition |
| Parole → texte / texte → parole | Transcribe / Polly |
| Sentiment | Comprehend |
| Formulaires/factures scannés | Textract |
| Recherche documentaire intelligente | Kendra |
| Recommandations / prévisions / chatbots | Personalize / Forecast / Lex |
| ML personnalisé | SageMaker |
| Accès sans SSH / scripts de flotte / patch auto | Session Manager / Run Command / Patch Manager |
| Jobs batch > 15 min, Docker | AWS Batch |
| GraphQL, synchro hors ligne | AppSync |
| Démarrage rapide full-stack | Amplify |
| E-mails d'application | SES |
| Opérations en masse sur objets S3 existants | S3 Batch Operations |
| Copie instantanée de BD prod pour tests | Aurora cloning |
| Traçage distribué | X-Ray |
| Rapports de conformité pour auditeurs | AWS Artifact |

C'est le dernier pot du présentoir d'épices — vous avez maintenant parcouru toute la cuisine du SAA-C03. Dormez bien, lisez d'abord la dernière phrase, et allez chercher votre certification.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
