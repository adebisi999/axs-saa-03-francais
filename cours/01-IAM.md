# Section 1 : IAM — Identity and Access Management

## L'idée

Tout ce qui se passe dans AWS — lancer un serveur, lire un fichier, supprimer une base de données — commence par les deux mêmes questions : **qui êtes-vous ?** et **avez-vous le droit de faire ça ?** IAM (Identity and Access Management) est le service qui répond aux deux. C'est la porte d'entrée, le contrôleur d'identité et le règlement intérieur à la fois — et il est **gratuit** et **global** (non rattaché à une région).

Voici l'analogie à garder en tête pour toute cette section : **AWS est un immense immeuble de bureaux.** IAM distribue les badges. Un **user** est le badge d'employé permanent avec votre nom dessus. Un **group** est un service — toute personne du service « Developers » reçoit ce que le service est autorisé à faire. Un **role** est un **costume temporaire** : un gilet de visiteur que n'importe qui (une personne, un serveur, une autre entreprise) peut enfiler un moment, dont il gagne les pouvoirs, puis qu'il retire. Et les **policies** sont les règles écrites affichées au mur, qui disent quels badges ouvrent quelles portes.

Cette idée de « costume temporaire » est le concept le plus testé de l'examen en IAM ; commençons donc par là.

## Users, groups, roles

| Identité | Ce que c'est | Quand l'utiliser |
|---|---|---|
| **User** | Identité permanente pour une personne (ou une application héritée), avec un mot de passe et/ou des clés d'accès de longue durée | Une personne précise qui a besoin d'accéder à AWS |
| **Group** | Un ensemble d'utilisateurs qui partagent des policies. Un group contient **uniquement des users** — jamais d'autres groups, jamais de roles | Gérer les permissions par équipe, pas par personne |
| **Role** | Une identité avec des permissions mais **sans mot de passe ni clés permanentes**. On l'*assume* — on l'enfile comme un costume — et il fournit des **identifiants temporaires** | Services, accès inter-comptes, humains fédérés |

**La règle d'or : ne jamais mettre de clés d'accès de longue durée sur du calcul.** Si une instance EC2 doit lire dans S3, vous ne créez PAS un user, ne générez PAS de clés d'accès et ne les collez PAS dans un fichier de configuration sur la machine. Des clés sur un serveur peuvent fuiter, ne se renouvellent jamais toutes seules, et apparaissent dans toutes les questions d'examen « qu'est-ce qui ne va pas dans cette architecture ? ». À la place :

- **EC2 → attacher un instance role** (livré via un *instance profile*). L'instance récupère des identifiants temporaires à rotation automatique depuis ses métadonnées — aucune clé ne touche jamais le disque.
- **Lambda → execution role.** Même idée : la fonction assume un role à chaque exécution.
- **Tâches ECS → task role.** Même schéma.

**LE piège :** toute réponse qui dit *« stocker les clés d'accès sur l'instance / dans l'AMI / dans des variables d'environnement / dans le code »* est fausse. La bonne réponse est toujours **le role**. Si l'examen dit « des identifiants codés en dur dans une application sur EC2 » — la correction est *attacher un IAM role à l'instance*.

## Anatomie d'une policy JSON

Une policy est un document JSON. Vous n'aurez pas à en écrire une à l'examen, mais vous devez savoir en *lire* une. Quatre éléments essentiels :

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowReadReports",
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:ListBucket"],
    "Resource": "arn:aws:s3:::finance-reports/*",
    "Condition": {
      "Bool": { "aws:MultiFactorAuthPresent": "true" }
    }
  }]
}
```

- **Effect** — `Allow` ou `Deny`. C'est tout, deux valeurs.
- **Action** — quels appels d'API (`s3:GetObject`, `ec2:*`...). Préfixe du service + verbe.
- **Resource** — quelles ressources, désignées par leur **ARN** (Amazon Resource Name — l'identifiant unique mondial qu'AWS donne à chaque objet qu'il gère).
- **Condition** — clauses optionnelles « seulement si » : seulement avec MFA, seulement depuis cette plage d'IP, seulement en HTTPS.

Les resource-based policies (nous les voyons ensuite) ajoutent un champ **Principal** — *à qui* s'applique l'instruction — car la policy n'est pas attachée à une identité, elle doit donc en nommer une.

## Comment AWS décide oui ou non

Mémorisez cette logique d'évaluation — elle vaut plusieurs questions d'examen :

1. **Par défaut, c'est un implicit deny.** Rien n'est autorisé tant que quelque chose ne l'autorise pas.
2. Un **Allow** dans une policy applicable ouvre la porte.
3. Un **explicit Deny l'emporte TOUJOURS.** Sur n'importe quel Allow, où que ce soit, sans exception, point final.

Et pour qu'une requête réussisse, elle doit franchir **toutes les barrières applicables** :

```text
Requête ──► SCP (plafond de l'org) ──► Resource policy ──► Permission
            autorise ?                 autorise ?*          boundary autorise ?
                                                                │
                                              Identity policy autorise ? ──► ✔ Autorisé
   tout Deny explicite, où que ce soit ─────────────────────────────────────► ✘ Refusé
```

*(Détail que vous n'avez pas besoin de connaître pour l'examen : dans un même compte, un Allow dans une resource policy peut suffire à lui seul. Le schéma qu'il FAUT connaître : une SCP ou un Deny explicite bloque tout ce qui suit.)*

**LE piège :** *« La policy d'un user dit clairement Allow, mais l'action échoue. »* La réponse est toujours l'une de celles-ci : **un Deny explicite quelque part**, **une SCP sur le compte** (courant quand la question mentionne AWS Organizations), ou **une permission boundary** qui rogne l'identity policy. Allow + Deny = Deny. À chaque fois.

## Le tableau des types de policies

| Type de policy | Attachée à | Ce qu'elle fait |
|---|---|---|
| **Identity-based** | User, group ou role | Le classique « que peut faire cette identité » |
| **Resource-based** | La ressource elle-même (bucket policy S3, queue policy SQS...) | « Qui peut me toucher » — a un `Principal`, permet les octrois inter-comptes |
| **Permission boundary** | Un user ou un role | Un **plafond maximal** pour cette seule identité. N'accorde rien par elle-même — permissions effectives = identity policy ∩ boundary |
| **SCP** (Service Control Policy) | Comptes/OUs dans **AWS Organizations** | Un **plafond pour toute l'organisation**. N'accorde rien ; plafonne tout le monde dans le compte — **y compris l'utilisateur root du compte** |
| **Session policy** | Passée lors de l'assomption d'un role | Réduit encore davantage les permissions de cette seule session |
| **ACL** (Access Control List) | Buckets/objets S3 | Mécanisme **hérité**, propre à S3. Pas de conditions JSON ; AWS recommande de l'éviter et d'utiliser les bucket policies. Ne pas confondre avec les **Network ACLs** (pare-feu de sous-réseau VPC — sans aucun rapport) |

Plafonds contre octrois, en une ligne : **boundary = plafond pour une identité ; SCP = plafond pour tout un compte ; aucune n'accorde quoi que ce soit par elle-même.**

Scénario d'examen pour les boundaries : *« Les développeurs peuvent créer leurs propres IAM roles, mais ne doivent jamais pouvoir créer de roles plus puissants que X »* → **permission boundary** (à exiger sur chaque role qu'ils créent).

## STS et les roles : comment on enfile le costume

**STS (Security Token Service)** est le vestiaire qui distribue les costumes. Quand quelque chose appelle **`sts:AssumeRole`**, STS renvoie des **identifiants temporaires** — une access key, une secret key et un session token — valables un temps limité (de 15 minutes à 12 heures, **1 heure par défaut**), puis ils expirent d'eux-mêmes. Temporaires, à expiration automatique, rien à renouveler ni à voir fuiter à long terme : c'est pourquoi les roles battent les users pour tout ce qui est automatisé.

Chaque role a DEUX policies, et l'examen adore ça :

- **Permissions policy** — ce que le costume vous permet de faire.
- **Trust policy** — **qui a le droit d'enfiler le costume.** C'est une resource-based policy sur le role lui-même, qui nomme le principal de confiance (un service comme `ec2.amazonaws.com`, un autre compte, un fournisseur SAML).

**LE piège :** *« Le role a les bonnes permissions mais l'utilisateur/le service ne peut pas l'assumer »* → vérifiez la **trust policy**. Les permissions disent ce que le role peut faire ; la confiance dit qui peut le porter.

## Accès inter-comptes (cross-account)

Les auditeurs de l'entreprise A doivent lire le bucket S3 de l'entreprise B. La recette canonique :

1. **Le compte B (la cible)** crée un role avec les permissions nécessaires.
2. B configure la **trust policy** du role pour faire confiance au compte A (et peut exiger le MFA ou un `ExternalId` — une chaîne secrète convenue avec des tiers pour empêcher le problème du « confused deputy »).
3. **Les users du compte A** reçoivent la permission d'appeler `sts:AssumeRole` sur l'ARN de ce role.
4. Ils l'assument, obtiennent des identifiants temporaires, font le travail, les identifiants expirent.

Pas de mots de passe partagés, pas d'utilisateurs dupliqués, pas de clés envoyées par e-mail. *« Donner accès à un autre compte AWS »* → **cross-account role + trust policy**, presque toujours.

## IAM Identity Center (anciennement AWS SSO)

Une personne, douze comptes AWS, douze mots de passe ? Non. **IAM Identity Center** donne à votre personnel le **single sign-on (SSO) : une seule connexion, un portail, et l'accès à plusieurs comptes AWS** (plus des applications métier) — en coulisses, il assume simplement des roles dans chaque compte pour vous.

Il **fédère** aussi : connectez votre fournisseur d'identité d'entreprise existant — **Okta, Azure AD / Microsoft Entra ID, ou Active Directory sur site** — via **SAML 2.0** (Security Assertion Markup Language, la poignée de main XML standard qui permet à un système de certifier à un autre « oui, c'est bien Alice »). Les employés gardent leur mot de passe d'entreprise ; AWS ne le stocke jamais ; quand quelqu'un quitte l'entreprise, on le désactive une fois dans l'IdP et toutes les portes AWS se ferment.

**Décodage du signal :** *« les employés ont déjà des identifiants Active Directory / Okta et ne doivent pas recevoir d'IAM users séparés »* ou *« single sign-on sur de nombreux comptes AWS »* → **IAM Identity Center**. (Pour fédérer des *clients d'application* — connexion avec Google/Facebook — c'est **Amazon Cognito**, un autre sujet.)

## MFA et le compte root

Le **MFA (multi-factor authentication)** = mot de passe *plus* un second facteur (application d'authentification, clé matérielle). Les policies peuvent l'exiger via la clé de condition **`aws:MultiFactorAuthPresent`** — par exemple, refuser `s3:DeleteObject` sauf si elle vaut `true`. *« Exiger le MFA pour les actions destructrices/sensibles »* → cette clé de condition.

Le **compte root** (l'adresse e-mail avec laquelle vous avez créé le compte) peut tout faire et ne peut pas être restreint par des IAM policies (seule une SCP peut le plafonner, et jamais dans le compte de gestion de l'organisation). Bonnes pratiques, testées mot pour mot à l'examen :

- **Activer le MFA sur root** immédiatement.
- **Supprimer les clés d'accès de root** (ne jamais en créer).
- **Ne pas utiliser root au quotidien** — créer plutôt une identité IAM administrateur.
- Root uniquement pour la poignée de tâches réservées à root (fermer le compte, changer le plan de support...).

Deux outils rapides qui méritent une flashcard : **IAM Access Analyzer** trouve les ressources partagées avec des entités externes ; le **credentials report / access advisor** montrent les users inactifs et les permissions inutilisées (les réponses « nettoyage du moindre privilège »).

## Modèles de questions

> *« Une application sur EC2 doit écrire dans DynamoDB. Quelle est la façon LA PLUS sécurisée de fournir les identifiants ? »* → **IAM role attaché à l'instance (instance profile)** — jamais de clés d'accès sur la machine.

> *« Une fonction Lambda doit lire dans un bucket S3. Comment doit-elle s'authentifier ? »* → **Lambda execution role** avec les permissions de lecture S3 — même schéma du costume, version serverless.

> *« Des utilisateurs du compte A ont besoin d'un accès temporaire aux ressources du compte B. »* → **Créer un role dans le compte B avec une trust policy faisant confiance au compte A ; les users font AssumeRole via STS** — « temporaire » + « autre compte » = cross-account role.

> *« La policy d'identité d'un user autorise s3:PutObject, mais les téléversements échouent avec Access Denied. »* → **Chercher un Deny explicite — bucket policy, SCP ou permission boundary** — un Deny explicite bat toujours un Allow.

> *« Une action fonctionne dans un compte autonome mais échoue dans un compte au sein d'AWS Organizations. »* → **Une Service Control Policy la bloque** — « Organizations » est l'indice.

> *« Les développeurs peuvent créer des IAM roles pour leurs applications, mais la sécurité veut la garantie que ces roles ne dépasseront jamais un ensemble de permissions défini. »* → **Permission boundaries** — « permissions maximales » / « ne peut pas dépasser » est le signal.

> *« 5 000 employés avec des identifiants Active Directory existants ont besoin d'accéder à plusieurs comptes AWS sans créer d'IAM users. »* → **IAM Identity Center avec fédération SAML vers AD** — « annuaire d'entreprise existant » + « plusieurs comptes » + « pas d'IAM users ».

> *« Une application a besoin d'identifiants de courte durée qui expirent automatiquement. »* → **STS AssumeRole** — « identifiants temporaires/de courte durée » est littéralement le produit de STS.

> *« Exiger que les users ne puissent terminer des instances EC2 que s'ils se sont connectés avec le MFA. »* → **Condition de policy avec `aws:MultiFactorAuthPresent`** — action sensible + MFA = cette clé de condition.

> *« Un nouveau compte AWS vient d'être créé. Que faut-il faire EN PREMIER pour le sécuriser ? »* → **Activer le MFA sur l'utilisateur root, supprimer/éviter les clés d'accès root, créer un utilisateur admin pour le travail quotidien.**

## Carte de poche

| Mot-clé dans la question | Réponse |
|---|---|
| EC2/application a besoin d'accéder à AWS, « le plus sécurisé » | Instance role (instance profile), jamais de clés |
| Lambda a besoin de permissions | Execution role |
| Clés d'accès codées en dur / stockées | Faux — remplacer par un role |
| Identifiants temporaires / de courte durée | STS AssumeRole |
| Accès entre comptes AWS | Role dans le compte cible + trust policy |
| Un tiers assume votre role en toute sécurité | ExternalId dans la trust policy |
| Le role existe mais « ne peut pas être assumé » | Corriger la trust policy |
| Un Allow existe mais l'action est refusée | Deny explicite / SCP / permission boundary |
| Restriction à l'échelle de l'org, s'applique même à root | SCP (AWS Organizations) |
| Plafonner les permissions max d'UN user/role | Permission boundary |
| Policy sur la ressource, avec un Principal | Resource-based policy (ex. bucket policy) |
| Mécanisme d'octroi S3 hérité, à éviter | S3 ACL (≠ Network ACL) |
| SSO, une connexion → plusieurs comptes AWS | IAM Identity Center |
| Fédérer Okta / Azure AD / AD d'entreprise | IAM Identity Center + SAML 2.0 |
| Fédérer des clients d'application (connexion Google/Facebook) | Cognito |
| Exiger le MFA pour une action | Condition : aws:MultiFactorAuthPresent |
| Compte root | MFA activé, pas de clés d'accès, pas d'usage quotidien |
| Avec qui ma ressource est-elle partagée en externe ? | IAM Access Analyzer |
| Trouver les users inutilisés / permissions obsolètes | Credentials report / access advisor |

IAM est la couche « qui peut agir » sous tout le reste — place maintenant à S3, où vous retrouverez ces mêmes policies côté ressource sous forme de bucket policies.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
