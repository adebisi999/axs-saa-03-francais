# AWS SAA-C03 en français

Site de révision pour la certification **AWS Certified Solutions Architect – Associate (SAA-C03)**, entièrement en français, conçu pour le téléphone (thème sombre, fonctionne hors ligne).

**👉 Le site : https://adebisi999.github.io/axs-saa-03-francais/**

> Les noms de services AWS et les mots-clés d'examen restent en anglais, comme dans l'examen. Le site est un outil de révision personnel : il ne remplace ni la documentation AWS ni le guide d'examen officiel.

## Ce que contient le site

| Section | Contenu |
|---|---|
| **Planning** (page d'accueil) | 15 jours, du 3 au 17 janvier 2027 : chaque jour, 2 modules, l'Anki du jour, 3 séries de 10 QCM et 1 mini-jeu. Les cases se cochent toutes seules. Un jour manqué est reporté. Tableau de bord : jours restants, score par domaine, sujets faibles (< 72 %). |
| **2 examens blancs** | 65 questions chacun, 130 minutes, en français. Répartition Sécurité 30 % · Résilience 26 % · Performance 24 % · Coûts 20 %, dont des questions à 2 réponses. Correction détaillée : pourquoi la bonne réponse, pourquoi chaque autre est fausse, le mot décisif, un lien vers la documentation AWS. |
| **Séries par module** | 14 modules (1.1 à 4.4) × 20 questions = **280 questions**, en 2 séries de 10. Les questions ratées reviennent dans les séries suivantes et dans le carnet d'erreurs. |
| **Mini-jeux** | « Le bon service », « Différence d'un mot » et « Répare l'architecture » (toucher l'élément fautif sur le schéma, puis choisir la correction). Par service ou par domaine, avec score et points faibles. |
| **Flashcards** | 280 cartes (20 par module) en répétition espacée façon Anki : des cartes « notion » avec tableau ou schéma, et des cartes « Problème » avec le schéma de la panne puis le schéma corrigé. |
| **Guides par service** | 37 guides traduits en français, avec schémas (voir ci-dessous). |
| **Carnet d'erreurs** | Chaque erreur est gardée avec le mot-clé manqué et le service confondu. |

## Les modules

Les intitulés suivent les *task statements* du guide d'examen SAA-C03.

| Domaine | Modules |
|---|---|
| **1 · Architectures sécurisées** (30 %) | 1.1 Accès sécurisé aux ressources · 1.2 Charges de travail et applications sécurisées · 1.3 Contrôles de sécurité des données |
| **2 · Architectures résilientes** (26 %) | 2.1 Architectures scalables et faiblement couplées · 2.2 Haute disponibilité et tolérance aux pannes |
| **3 · Architectures performantes** (24 %) | 3.1 Stockage · 3.2 Calcul · 3.3 Bases de données · 3.4 Réseau · 3.5 Ingestion et transformation des données |
| **4 · Architectures optimisées en coûts** (20 %) | 4.1 Stockage · 4.2 Calcul · 4.3 Bases de données · 4.4 Réseau |

## Les cours : 37 guides par service

Chaque guide suit la même trame : une analogie pour comprendre, les notions clés, des tableaux comparatifs, des schémas, les **pièges d'examen**, les patterns « besoin → service » et une carte de poche. Ils sont **traduits sans résumé** depuis les guides de Ronit Sachdev (CC BY 4.0), avec les noms de services et les mots-clés en anglais, puis **vérifiés et corrigés** quand AWS a changé (par exemple : S3 Object Lock peut être activé sur un bucket existant). Toutes les corrections sont listées dans [CORRECTIONS.md](CORRECTIONS.md).

### Sécurité et accès

- [01 · IAM — Identity and Access Management](app/cours/01-IAM.md)
- [19 · CloudWatch, CloudTrail et AWS Config](app/cours/19-CloudWatch-CloudTrail-Config.md)
- [20 · KMS et CloudHSM](app/cours/20-KMS-CloudHSM.md)
- [21 · Secrets Manager et Parameter Store](app/cours/21-SecretsManager-ParameterStore.md)
- [22 · WAF, Shield et le zoo des services de sécurité](app/cours/22-WAF-Shield-SecurityServices.md)
- [23 · Cognito](app/cours/23-Cognito.md)
- [24 · Directory Services](app/cours/24-Directory-Services.md)

### Stockage et transfert de données

- [02 · S3 — Simple Storage Service](app/cours/02-S3.md)
- [04 · EBS, EFS et Instance Store](app/cours/04-EBS-EFS-InstanceStore.md)
- [25 · Storage Gateway, DataSync et Transfer Family](app/cours/25-StorageGateway-DataSync-TransferFamily.md)
- [26 · la famille FSx](app/cours/26-FSx.md)
- [27 · la Snow Family](app/cours/27-Snow-Family.md)

### Calcul, réseau et distribution

- [03 · EC2 — Elastic Compute Cloud](app/cours/03-EC2.md)
- [05 · Elastic Load Balancing et Auto Scaling](app/cours/05-ELB-AutoScaling.md)
- [06 · VPC — Virtual Private Cloud](app/cours/06-VPC.md)
- [07 · Route 53](app/cours/07-Route53.md)
- [08 · CloudFront & Global Accelerator](app/cours/08-CloudFront-GlobalAccelerator.md)
- [32 · Direct Connect et VPN](app/cours/32-DirectConnect-VPN.md)
- [33 · Transit Gateway](app/cours/33-Transit-Gateway.md)

### Bases de données

- [09 · RDS & Aurora](app/cours/09-RDS-Aurora.md)
- [10 · DynamoDB](app/cours/10-DynamoDB.md)
- [11 · ElastiCache](app/cours/11-ElastiCache.md)
- [12 · Les autres bases de données (bestiaire de mots-clés)](app/cours/12-Other-Databases.md)

### Applications sans serveur, conteneurs et messagerie

- [13 · Lambda](app/cours/13-Lambda.md)
- [14 · ECS, EKS et Fargate](app/cours/14-ECS-EKS-Fargate.md)
- [15 · Elastic Beanstalk](app/cours/15-Elastic-Beanstalk.md)
- [16 · API Gateway](app/cours/16-API-Gateway.md)
- [17 · SQS, SNS et Kinesis — le bloc messagerie](app/cours/17-SQS-SNS-Kinesis.md)
- [18 · EventBridge et Step Functions](app/cours/18-EventBridge-StepFunctions.md)

### Gouvernance, coûts et architecture

- [28 · CloudFormation](app/cours/28-CloudFormation.md)
- [29 · AWS Organizations et Control Tower](app/cours/29-Organizations-ControlTower.md)
- [30 · Service Catalog et Trusted Advisor](app/cours/30-ServiceCatalog-TrustedAdvisor.md)
- [31 · Outils de gestion des coûts](app/cours/31-Cost-Management.md)
- [34 · Well-Architected Framework](app/cours/34-Well-Architected.md)
- [35 · Reprise après sinistre (Disaster Recovery)](app/cours/35-Disaster-Recovery.md)
- [36 · Pièges classiques et combinaisons à connaître](app/cours/36-Exam-Traps-KeyPatterns.md)
- [37 · Les services de comblement (petits mais testés)](app/cours/37-GapFill-Services.md)

Les guides sont lisibles ici, sur GitHub, et dans le site (page *Guides par service*).

## Comment les questions sont fabriquées

- Questions **originales** : scénario de 2 à 6 phrases, puis une question finale séparée (« la PLUS économique », « le MOINS d'effort opérationnel »…). Aucune question recopiée d'un dépôt, d'un dump ou d'un site de QCM.
- Options de construction et de longueur proches ; chaque mauvaise option paraît réalisable mais viole **une** contrainte précise de l'énoncé.
- Contrôles automatiques (structure, longueur des options, ressemblance avec les autres questions) puis **relecture à l'aveugle** : des sous-agents résolvent chaque lot sans le corrigé. Résultat : 130/130 sur les examens blancs et 280/280 sur les séries par module.
- Les liens de documentation des examens blancs ont tous été testés (HTTP 200).

**Limites connues** (voir aussi [AVANCEMENT.md](AVANCEMENT.md)) :

- Les questions, jeux, cartes et corrections ont été rédigés avec l'aide d'une IA ; une partie des faits n'a pas été recoupée ligne à ligne avec la documentation AWS. En cas de doute, la documentation AWS fait foi.
- Dans les séries par module, la bonne réponse est la plus longue dans 41 % des questions (25 % au hasard) : ne vous fiez pas à la longueur.
- Quelques questions ont été jugées ambiguës par un relecteur ; elles n'ont pas été réécrites.

## Utiliser le site

Ouvrez le lien en haut de la page, puis « Ajouter à l'écran d'accueil » (iPhone : Partager → *Sur l'écran d'accueil* ; Android : menu ⋮ → *Installer l'application*). Après une première visite avec Internet, il fonctionne hors ligne.

La progression est enregistrée **dans le navigateur** (localStorage) ; le bouton *Sauvegarder* exporte un fichier à réimporter.

## Structure du dépôt

```
app/                    le site (HTML, CSS, JavaScript sans dépendance)
  cours/                les 37 guides traduits + corrections par lot
  data/                 questions, examens, jeux, flashcards (JSON)
tools/                  scripts Python : construction et contrôle des questions
  serie_src/            sources des 280 questions par module (m_X_Y.py)
  blanc_src/            sources des deux examens blancs
  fc_src/               sources des flashcards
sources/                dépôts de référence (non versionnés, lus comme des données)
publication/            copie générée pour l'hébergement (branche gh-pages)
CORRECTIONS.md          corrections apportées aux guides d'origine
AVANCEMENT.md           journal d'avancement et limites connues
```

Reconstruire les questions et contrôler le tout :

```powershell
python tools/construire_serie.py       # séries par module -> app/data/questions/
python tools/construire_blanc.py 1     # examen blanc 1 (idem pour 2)
python tools/preparer_pages.py         # copie vérifiée vers publication/
```

## Crédits et licences

- **Guides** : traduits et modifiés à partir de [RonitSachdev/aws-saa-c03-guides](https://github.com/RonitSachdev/aws-saa-c03-guides), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Références** : [ChathurangaVKD/AWS-Certified-Solutions-Architect-Associate-SAA-C03](https://github.com/ChathurangaVKD/AWS-Certified-Solutions-Architect-Associate-SAA-C03), licence MIT (texte complet dans la page *Crédits* du site).
- Les questions, jeux et cartes de ce dépôt sont des créations originales. « AWS » et « Amazon Web Services » sont des marques d'Amazon ; ce projet n'est ni affilié à AWS ni approuvé par AWS.

## Architecte 3D

Jeu d'architecture (`app/architecte.html`, lien dans l'onglet Jeux) : un client énonce un besoin, tu places les services sur un plan 3D (Région, VPC, zones de disponibilité), tu envoies des paquets et chaque erreur est expliquée. 70 problèmes, 7 scénarios « Identité et gouvernance » (SCP, rôles, politiques, limites de permissions, IAM Identity Center) et une page « Mes services ».
Les 128 services du guide d'examen officiel sont tous couverts (liste dans `couverture.md`, générée par `python tools/verifier_architecte.py --ecrire`).
Limite connue : les solutions ont été relues par des agents contre la documentation AWS, mais pas toutes page par page ; relis le lien « Doc » affiché après chaque problème en cas de doute.
