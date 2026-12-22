# Section 20 : KMS et CloudHSM

## L'idée

Dire « chiffrer » est facile, le faire bien est difficile — et le plus dur n'est jamais le calcul, c'est la **gestion des clés** : où vivent les clés, qui peut les utiliser, comment les renouveler, comment prouver qui y a touché ?

Imaginez une **chambre forte de banque avec un registre de signatures**. **KMS** (**Key Management Service**) est la chambre forte partagée de la banque : vos clés sont dans des coffrets, le personnel de la banque (AWS) gère la chambre, presque tous les services AWS savent s'y présenter, et **chaque utilisation d'une clé est inscrite au registre** — ce registre, c'est **CloudTrail**, et cette piste d'audit est **le super-pouvoir de KMS**. **CloudHSM** est différent : vous louez **toute une salle forte privée** — matériel dédié, vos règles, et même le personnel de la banque **ne peut pas voir à l'intérieur**.

Le jargon : **KMS** stocke et gère centralement les **clés de chiffrement** ; il s'intègre à pratiquement tous les services AWS (S3, EBS, RDS, variables d'environnement Lambda…). **HSM** = **Hardware Security Module**, un dispositif physique inviolable qui effectue les opérations cryptographiques.

## Types de clés KMS

| Type | Coût | Rotation | Contrôle |
|---|---|---|---|
| **AWS-managed** (`aws/s3` etc.) | gratuit | automatique | aucun — AWS la gère |
| **Customer-managed key (CMK)** | **1 $/mois** | **rotation auto optionnelle (annuelle par défaut, période configurable)** | total : votre key policy, désactivation/suppression |
| **AWS-owned** | invisible | — | aucun ; partagée entre comptes, vous ne la voyez jamais |

Besoin de contrôle — votre propre key policy, des grants inter-comptes, une rotation démontrable en audit → **customer-managed key**.

**Key policies + IAM : la key policy est indispensable.** L'accès à une clé exige que la **key policy** l'autorise (directement, ou en déléguant à IAM, ce que fait la key policy par défaut) **et**, dans ce cas, que la **politique IAM** de l'appelant l'autorise aussi. Un utilisateur avec `kms:*` dans IAM est quand même refusé si la key policy ne le permet pas.

## Envelope encryption — la règle des 4 Ko

**KMS ne chiffre directement que des données jusqu'à 4 Ko.** Au-delà, utilisez le modèle **GenerateDataKey** (**envelope encryption**) :

```text
 Vous : « GenerateDataKey » ──▶ KMS
 KMS renvoie : ┌─ clé de données en clair   (chiffrez vos 100 Mo en local, puis jetez-la)
               └─ clé de données chiffrée   (stockez-la à côté du chiffré)
 Déchiffrer plus tard : envoyer la clé chiffrée ─▶ KMS la déballe ─▶ déchiffrement local
```

Les gros volumes de données ne voyagent jamais vers KMS ; KMS ne fait qu'emballer/déballer la petite **clé de données**. « Chiffrer un gros fichier avec KMS » → **envelope encryption / GenerateDataKey**, jamais « KMS le chiffre directement ».

## Suppression, multi-Region et Bucket Keys

**LE piège : il n'existe AUCUNE suppression immédiate de clé.** Planifier la suppression impose un **délai d'attente obligatoire de 7 à 30 jours** (30 par défaut). Toute réponse qui « supprime la clé KMS immédiatement » est fausse — supprimer une clé rend irrécupérable tout ce qu'elle a chiffré, donc AWS impose l'attente. Besoin d'arrêter l'usage *tout de suite* ? **Désactivez** la clé (instantané, réversible).

**Multi-Region keys** : le **même matériel de clé** répliqué dans d'autres Régions avec des identifiants de clé identiques — **chiffrer dans une Région, déchiffrer dans une autre**. Cas d'usage : **DynamoDB global tables, reprise après sinistre inter-Régions**, chiffrement côté client de données qui circulent dans le monde.

**Rappel S3 Bucket Key** : au lieu d'un appel KMS par objet, S3 utilise une clé de bucket de courte durée → **beaucoup moins d'appels API KMS → moins cher** (coûts de requêtes KMS réduits d'environ 99 %), au prix d'une **granularité d'audit CloudTrail plus grossière** (on voit des événements de bucket-key, pas un événement par objet).

## CloudHSM — quand la chambre forte partagée ne suffit pas

**CloudHSM** = modules de sécurité matériels **dédiés, mono-locataire (single-tenant)** dans votre VPC.

- **Vous gérez les clés ; AWS n'y a pas accès** — AWS gère uniquement le matériel.
- Cas d'usage : exigences **réglementaires/de conformité** strictes, garde totale des clés façon **BYOK**, **déchargement SSL/TLS (offload)**, exploitation de votre propre autorité de certification.
- Niveau de validation : CloudHSM est validé **FIPS 140-2 Level 3** (et FIPS 140-3 Level 3 pour les types récents). Les HSM de KMS sont aujourd'hui eux aussi validés au niveau 3 : la mention « Level 3 » seule ne départage donc plus les deux ; ce qui départage, c'est le **contrôle exclusif des clés et le matériel dédié**.

**Règle de décision :** « AWS ne doit pas pouvoir accéder aux clés » / « matériel dédié » / « single-tenant » → **CloudHSM**. Tout le reste — intégration, audit, faible coût, simplicité → **KMS**. (Si un énoncé d'examen ancien oppose « FIPS 140-2 Level 3 » à « Level 2 », retenez la réponse attendue : CloudHSM.)

## Patterns de questions

> *« L'équipe sécurité doit auditer chaque utilisation d'une clé de chiffrement. »* → **KMS + CloudTrail** (chaque usage de clé est journalisé — le super-pouvoir de KMS).

> *« Chiffrer un fichier de 100 Mo avec KMS. »* → **Envelope encryption via GenerateDataKey** (KMS ne chiffre directement que ≤ 4 Ko).

> *« Une clé compromise doit être supprimée immédiatement. »* → **Impossible — délai obligatoire de 7 à 30 jours ; la désactiver tout de suite à la place**.

> *« La conformité exige des modules validés FIPS 140-2 Level 3. »* → **CloudHSM** (réponse attendue à l'examen).

> *« Les clés doivent être inaccessibles même à AWS. »* → **CloudHSM** (single-tenant, contrôlé par le client).

> *« Chiffrer dans us-east-1, déchiffrer le même chiffré dans eu-west-1 (DR/global tables). »* → **KMS multi-Region keys**.

> *« Les clés doivent tourner automatiquement chaque année sous contrôle de l'entreprise. »* → **Customer-managed key avec rotation automatique activée**.

> *« Les coûts KMS ont explosé avec des millions d'objets S3 en SSE-KMS. »* → **Activer S3 Bucket Key** (moins d'appels KMS ; accepter un audit plus grossier).

> *« Un utilisateur a toutes les permissions KMS dans IAM mais reçoit AccessDenied sur une clé. »* → **La key policy ne l'autorise pas — la key policy doit permettre l'accès (directement ou via IAM), et IAM aussi**.

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| Auditer chaque usage de clé | KMS + CloudTrail |
| Clé gratuite, rotation par AWS | AWS-managed key |
| Vos politiques, 1 $/mois, rotation annuelle | Customer-managed key |
| Chiffrer > 4 Ko | Envelope encryption / GenerateDataKey |
| Supprimer une clé maintenant | Impossible — attente 7–30 j (désactiver à la place) |
| Chiffrer/déchiffrer entre Régions | Multi-Region keys |
| Réduire les coûts KMS sur S3 | S3 Bucket Key |
| FIPS 140-2 Level 3 (énoncé d'examen) | CloudHSM |
| « AWS ne peut pas voir les clés » / matériel dédié | CloudHSM |
| SSL offload / CA propre | CloudHSM |
| Accès = key policy ET IAM | La key policy doit autoriser ; IAM aussi si délégué |

Vous détenez maintenant les clés — ensuite, les coffres où les applications rangent leurs mots de passe : Secrets Manager et Parameter Store.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
