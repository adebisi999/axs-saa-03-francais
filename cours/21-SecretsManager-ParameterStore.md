# Section 21 : Secrets Manager et Parameter Store

## L'idée

Chaque application a des secrets — mots de passe de base de données, clés d'API, codes de licence — et le pire endroit pour les ranger est celui que les développeurs adorent : codés en dur dans le source. AWS offre deux coffres, et tout le jeu de l'examen consiste à vous faire choisir le bon.

Imaginez deux endroits où garder une clé de rechange. **Parameter Store** est un **tableau à crochets dans un placard fermé** : bon marché (gratuit, en fait), ordonné, des crochets étiquetés en rangées — prenez la clé qu'il vous faut. **Secrets Manager** est un **système de cartes d'hôtel** : il coûte de l'argent, mais il **réémet automatiquement les cartes selon un calendrier**, si bien qu'une carte volée devient périmée toute seule.

Le jargon : les deux sont des magasins gérés de valeurs de configuration et de secrets, les deux **chiffrent avec KMS**, les deux sont lus par les applications à l'exécution via API. **LA différence est la ROTATION AUTOMATIQUE** — et elle appartient à Secrets Manager seul.

## Secrets Manager — la rotation est tout l'intérêt

- **Rotation automatique native** : pour les identifiants **RDS, Redshift et DocumentDB**, Secrets Manager fait tourner le mot de passe avec une **Lambda intégrée** qu'il gère pour vous — zéro code. Pour le reste, vous fournissez une Lambda de rotation personnalisée. **Dès qu'une question dit « faire tourner automatiquement » → Secrets Manager. Toujours. Sans exception.**
- **0,40 $ par secret et par mois** (+ petite redevance par tranche de 10 000 appels API).
- Secrets jusqu'à **64 Ko**.
- **Partage inter-comptes** via des resource policies — « partager un secret avec un autre compte AWS » → Secrets Manager.
- Chiffré avec **KMS**, chaque accès journalisé dans **CloudTrail**.
- La rotation se fait **sans interruption** — l'application lit simplement la valeur courante au moment de se connecter.

## Parameter Store (SSM Parameter Store) — gratuit et hiérarchique

- **Le tier Standard est GRATUIT** : jusqu'à **4 Ko** par paramètre, **10 000 paramètres**.
- **Chemins hiérarchiques** : `/prod/db/password`, `/dev/db/password` — récupérez toute une branche avec un seul appel `GetParametersByPath`, et limitez les permissions IAM par chemin (« dev ne peut lire que `/dev/*` »).
- Le type **SecureString** = valeur **chiffrée par KMS** — oui, Parameter Store peut aussi stocker des secrets chiffrés.
- **Tier Advanced** : **8 Ko**, **politiques** de paramètres (p. ex. notification d'expiration), débit plus élevé — petit tarif.
- **PAS de rotation native.** Voilà la ligne de partage.

« Stocker de la config applicative / des feature flags / des clés de licence / des AMI IDs » ou « l'option **la moins chère** » → **Parameter Store**.

## Le tableau comparatif (à mémoriser)

| | **Secrets Manager** | **Parameter Store** |
|---|---|---|
| **Rotation automatique** | **OUI — native pour RDS/Redshift/DocumentDB** | **NON** |
| Coût | 0,40 $/secret/mois | **GRATUIT** (tier standard) |
| Taille max | 64 Ko | 4 Ko (8 Ko advanced) |
| Hiérarchie | noms plats | **chemins** `/prod/db/...` |
| Partage inter-comptes | **oui** | non (standard) |
| Chiffrement KMS | toujours | type SecureString |
| Conçu pour | secrets qui doivent tourner | config + secrets qui ne tournent pas |

```text
« rotation automatique » ? ──oui──▶ Secrets Manager
        │non
« le moins cher / config / hiérarchie » ? ──▶ Parameter Store
```

## Le modèle d'exécution (la réponse « corriger le mot de passe codé en dur »)

Les deux s'intègrent à **Lambda et à l'injection d'environnement ECS**, et l'architecture validée par l'examen est toujours la même :

```text
Application (EC2/Lambda/ECS)
  │  rôle IAM attaché — AUCUN identifiant dans le code ni les fichiers d'environnement
  ▼
GetSecretValue / GetParameter (à l'exécution)
  ▼
KMS déchiffre de façon transparente ──▶ l'application se connecte à la base
```

**LE piège :** toute réponse où les identifiants se trouvent dans le code, une AMI, un fichier de config du dépôt ou une simple variable d'environnement est fausse. La solution est de **lire à l'exécution via un rôle IAM** — et si la rotation est mentionnée, Secrets Manager, pour que le mot de passe change **sans interruption** et que l'application ne s'en aperçoive pas.

## Patterns de questions

> *« Faire tourner automatiquement le mot de passe de la base RDS tous les 30 jours. »* → **Secrets Manager** (rotation RDS native via Lambda intégrée).

> *« Stocker des valeurs de configuration applicative au coût le plus bas possible. »* → **Parameter Store tier standard** (gratuit).

> *« Organiser la config par environnement comme /prod/db/url et /dev/db/url, avec IAM limité par environnement. »* → **Chemins hiérarchiques Parameter Store**.

> *« Partager un secret de base de données avec une application d'un autre compte AWS. »* → **Secrets Manager, resource policy inter-comptes**.

> *« Les développeurs ont codé le mot de passe en dur — quelle correction ? »* → **Secrets Manager + rôle IAM, lecture à l'exécution** (jamais dans le code/les fichiers d'environnement).

> *« Stocker gratuitement une clé de licence chiffrée. »* → **Parameter Store SecureString** (chiffré KMS, toujours gratuit).

> *« Faire tourner les identifiants sans interruption de l'application. »* → **Secrets Manager** — l'application lit le secret courant à la connexion.

> *« Le secret fait 20 Ko de JSON d'identifiants. »* → **Secrets Manager** (limite 64 Ko ; Parameter Store plafonne à 4/8 Ko).

> *« Auditer qui a accédé au secret de la base. »* → **L'un ou l'autre service + CloudTrail** (tout accès API est journalisé).

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| « Rotation automatique » (toute formulation) | Secrets Manager |
| Identifiants RDS/Redshift/DocumentDB | Secrets Manager (Lambda de rotation intégrée) |
| Magasin de config le moins cher / gratuit | Parameter Store standard |
| Chemins hiérarchiques /prod/... | Parameter Store |
| Partage de secret inter-comptes | Secrets Manager |
| Paramètre chiffré, gratuit | Parameter Store SecureString |
| Secret > 8 Ko | Secrets Manager (64 Ko) |
| Correction d'un mot de passe en dur | Secrets Manager + lecture à l'exécution via rôle IAM |
| Rotation sans interruption | Secrets Manager |
| 0,40 $/secret/mois | Secrets Manager |

Les clés de la section 20 chiffrent ces secrets, CloudTrail de la section 19 audite chaque coup d'œil dessus — surveillance, clés et secrets s'emboîtent, et c'est exactement ainsi que l'examen vous testera.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
