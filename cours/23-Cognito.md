# Section 23 : Cognito

## L'idée

Votre application mobile a un million de *clients* — pas d'employés, des clients. Ils doivent s'inscrire, se connecter, peut-être avec Google ou Facebook, puis… téléverser des photos dans S3. Deux problèmes très différents viennent d'entrer : **« qui êtes-vous ? »** et **« à quelles ressources AWS avez-vous droit ? »** Amazon Cognito répond aux deux, avec deux composants volontairement distincts.

Voici l'analogie qui porte toute la section : pensez à un immeuble de bureaux. À l'accueil, il y a une **boîte de connexion** — vous prouvez qui vous êtes et recevez un **badge visiteur** (c'est le **User Pool**, et le badge est un **jeton JWT**). Mais le badge seul n'ouvre aucune porte. Vous l'apportez au **guichet d'échange**, qui l'échange contre une **vraie carte-clé physique** qui ouvre des salles précises (c'est l'**Identity Pool**, et la carte-clé est un ensemble d'**identifiants AWS temporaires**).

Rappel de jargon avant de plonger :
- **JWT** = JSON Web Token — un bloc de texte signé prouvant « cet utilisateur s'est authentifié, voici qui il est ».
- **STS** = AWS Security Token Service — le service qui émet des identifiants AWS de courte durée.
- **IdP** = Identity Provider — tout ce qui atteste d'une identité (Google, Facebook, un serveur SAML d'entreprise).

### La distinction fondamentale (LE point à connaître)

| | **User Pools** | **Identity Pools** |
|---|---|---|
| Question traitée | **AUTHENTIFICATION** — *qui êtes-vous ?* | **AUTORISATION vers AWS** — *à quelles ressources AWS avez-vous droit ?* |
| Ce que c'est | Un **annuaire d'utilisateurs** : inscription, connexion, réinitialisation de mot de passe | Un **guichet d'échange d'identifiants** |
| Ce qu'il renvoie | **Jetons JWT** | **Identifiants AWS temporaires** (via **STS**) |
| Extras | **Hosted UI** (pages de connexion prêtes à l'emploi), **MFA**, **connexion sociale** (Google/Facebook/Apple), IdP d'entreprise **SAML** | **Accès invité / non authentifié**, permissions IAM fines par utilisateur |
| S'intègre à | **API Gateway** et **ALB** comme **authorizer** | S3, DynamoDB, toute API AWS — directement depuis l'application |

LE piège : l'examen dit *« les utilisateurs doivent accéder à S3 directement depuis l'application mobile »* et propose « Cognito User Pools » comme réponse tentante. Un JWT ne peut pas appeler S3 — **seuls des identifiants AWS le peuvent**. Accès direct aux ressources AWS → **Identity Pools**.

### Le flux classique (dessinez-le dans votre tête)

```text
 L'utilisateur se connecte (email / Google / SAML)
        │
        ▼
 ┌──────────────┐  jeton JWT  ┌────────────────┐  échange via STS  ┌───────────────────┐
 │  User Pool    │ ──────────▶ │ Identity Pool   │ ────────────────▶ │ Identifiants AWS   │
 │ (boîte login) │             │ (guichet échange)│                  │ temporaires        │
 └──────────────┘             └────────────────┘                   └───────────────────┘
                                                                          │
                                                                          ▼
                                                    L'app appelle S3 / DynamoDB DIRECTEMENT
```

Notez que l'Identity Pool est généreux sur ce qu'il accepte : jetons d'un **User Pool**, de **fournisseurs sociaux** directement, ou de **SAML** — c'est un guichet d'échange pour *n'importe quel* badge reconnu.

### Les subtilités qui rapportent des points

- **Authorizers** : un **Cognito User Pool authorizer sur API Gateway** valide le JWT avant même que votre backend ne s'exécute — « authentifier les utilisateurs d'une API sans écrire de code d'authentification » → User Pool authorizer. L'ALB peut aussi authentifier via Cognito avant de transmettre les requêtes.
- **Accès invité** : les Identity Pools gèrent les **identités non authentifiées** — « laisser les utilisateurs parcourir du contenu *avant* de s'inscrire » → accès invité de l'Identity Pool.
- **Permissions par utilisateur avec variables de politique** : une politique IAM attachée via l'Identity Pool peut utiliser `${cognito-identity.amazonaws.com:sub}` pour que chaque utilisateur n'atteigne que `s3://bucket/${son-propre-id}/*`. **« Chaque utilisateur n'accède qu'à son propre dossier »** → Identity Pool + **variables de politique IAM**. Une politique, un million d'utilisateurs, zéro configuration par utilisateur.

### Cognito vs IAM Identity Center — ne pas confondre les publics

LE piège : *« les employés ont besoin d'un single sign-on vers les comptes AWS »* → c'est votre **personnel (workforce)**, et la réponse est **IAM Identity Center** (successeur d'AWS SSO), *pas* Cognito. La règle :

- **Clients de votre application** (millions d'utilisateurs externes) → **Cognito**
- **Employés / workforce** se connectant à des comptes AWS et applications métier → **IAM Identity Center**

Si les humains de la question touchent un salaire de l'entreprise, Cognito est la mauvaise réponse.

## Patterns de questions

> *« Une application mobile a besoin d'inscription, de connexion, et de login avec Google et Facebook »* → **Cognito User Pools** (annuaire + connexion sociale + hosted UI).

> *« Des utilisateurs authentifiés doivent téléverser des fichiers directement dans S3 depuis l'appareil »* → **Cognito Identity Pools** (JWT → STS → identifiants AWS temporaires ; seuls des identifiants peuvent appeler S3).

> *« Permettre aux utilisateurs de parcourir un contenu limité sans créer de compte »* → **Accès invité (non authentifié) d'Identity Pool**.

> *« Authentifier les utilisateurs d'une API REST sur API Gateway sans code personnalisé »* → **Cognito User Pool authorizer** (API Gateway valide le JWT pour vous).

> *« Chaque utilisateur ne peut lire et écrire que les objets de son propre préfixe S3 »* → **Identity Pool + variables de politique IAM** (`${cognito-identity...:sub}` : une politique pour tous).

> *« Les employés de l'entreprise ont besoin d'un SSO vers plusieurs comptes AWS »* → **IAM Identity Center, PAS Cognito** (workforce = Identity Center ; clients = Cognito).

> *« Des clients entreprise doivent se connecter à votre SaaS avec leur fournisseur d'identité SAML d'entreprise »* → **User Pools avec fédération SAML** (toujours de l'authentification — toujours la boîte de connexion).

> *« Ajouter la MFA aux connexions clients de votre application »* → **User Pools** (la MFA vit là où vit l'authentification).

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| Inscription / connexion / annuaire d'utilisateurs | User Pools |
| Jetons JWT | User Pools |
| Connexion sociale (Google/Facebook/Apple), SAML | User Pools (fédération) |
| Hosted UI, MFA | User Pools |
| Authorizer API Gateway / ALB | User Pool authorizer |
| Identifiants AWS temporaires pour les utilisateurs de l'app | Identity Pools (via STS) |
| Accès direct de l'app à S3/DynamoDB | Identity Pools |
| Accès invité / non authentifié | Identity Pools |
| Chaque utilisateur seulement son dossier | Identity Pool + variables de politique IAM |
| SSO des employés vers les comptes AWS | IAM Identity Center (jamais Cognito) |
| Moyen mnémotechnique | User Pool = boîte de connexion (JWT) ; Identity Pool = guichet d'échange (identifiants) |

Cognito gère les *clients* de votre application — mais quand les identités vivent dans un Active Directory d'entreprise, vous entrez sur le terrain de la section suivante : Directory Services.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
