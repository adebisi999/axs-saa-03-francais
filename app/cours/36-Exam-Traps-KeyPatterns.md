# Section 36 : Pièges classiques et combinaisons à connaître

## L'idée

Le SAA-C03 ne cherche pas à voir si vous avez *entendu parler* des services — il vérifie si vous savez où sont les **fils piégés**. Pensez à cette section comme à la **carte du champ de mines** : chaque piège ci-dessous est une mauvaise réponse qui *sonne* juste et revient encore et encore à l'examen, associée à la vérité qui la désamorce. Parcourez cette liste deux fois avant le jour J et vous sentirez les fils avant de marcher dessus.

## La liste des pièges les plus fréquents

| LE piège | La vérité |
|---|---|
| « Lire depuis le standby RDS Multi-AZ pour décharger les requêtes » | **NON** — le standby est invisible ; utilisez des **read replicas** pour les lectures |
| « Enregistrement CNAME à l'apex de la zone (example.com) » | Un CNAME ne peut pas être à l'apex — utilisez un **Alias record** |
| « Ajouter une règle de refus au security group » | Les security groups n'ont **aucune règle de refus** (autorisation seule, stateful) — le refus vit dans les **NACLs** |
| « Un sous-réseau privé atteint S3 via NAT Gateway » | Fonctionne mais coûte de l'argent — le **Gateway VPC Endpoint** est gratuit et privé |
| « Exécuter le job de 20 minutes dans Lambda » | Lambda plafonne à **15 minutes** — utilisez Fargate/Batch/Step Functions |
| « Monter EFS sur des instances Windows » | EFS est réservé à Linux — stockage partagé Windows = **FSx for Windows File Server** |
| « Snowball importe directement dans Glacier » | Non — Snowball atterrit dans **S3**, puis une **lifecycle policy** le déplace vers Glacier |
| « Peering A↔B et B↔C permet à A d'atteindre C » | Le peering est **non transitif** — il faut **Transit Gateway** (ou un peering direct A↔C) |
| « Chiffrer sur place le RDS/EBS existant non chiffré » | Impossible sur place — **snapshot → copie du snapshot avec chiffrement → restauration** |
| « KMS pour clés mono-locataire / HSM dédié » | C'est **CloudHSM** (KMS est multi-locataire ; les HSM de KMS sont validés FIPS 140-2 Level 3 depuis 2023, mais seul CloudHSM vous donne un HSM dédié à vous seul) |
| « Shield Standard arrête les attaques applicatives de couche 7 » | Standard ne couvre que L3/L4 — protection L7 = **WAF / Shield Advanced** |
| « Appliquer une SCP pour restreindre le compte de gestion » | Les SCP **n'affectent jamais le compte de gestion** |
| « Rejouer les données DynamoDB Streams du mois dernier » | Les Streams conservent **24 heures** — rétention plus longue → **Kinesis Data Streams** |
| « Donner une IP statique à l'ALB » | Les ALB n'ont pas d'IP statiques — le **NLB** a des IP statiques/Elastic IP (ou NLB devant ALB) |
| « Ajouter un LSI à la table DynamoDB existante » | **LSI seulement à la création de la table** — après, ajoutez un **GSI** |
| « Accélérer le trafic UDP avec CloudFront » | CloudFront est HTTP(S) uniquement — accélération UDP/TCP = **Global Accelerator** |
| « Parameter Store fait tourner le mot de passe BD automatiquement » | Pas de rotation native — rotation automatique = **Secrets Manager** |
| « Un NAT Gateway sert toutes les AZ, hautement disponible » | Une panne d'AZ le tue — déployez **un NAT Gateway par AZ** |
| « SNS seul garantit que les consommateurs ne ratent jamais de messages » | SNS ne persiste pas pour les consommateurs hors ligne — fan-out durable = **SNS → SQS** |
| « Direct Connect est chiffré parce qu'il est privé » | **Non chiffré** — faites un **VPN sur DX** pour le chiffrement |

## Combinaisons à connaître (les jeux de Lego préférés de l'examen)

| Besoin | La combinaison |
|---|---|
| Application web serverless | **CloudFront + S3 (statique) + API Gateway + Lambda + DynamoDB** |
| Fan-out fiable | **SNS → plusieurs files SQS** (durable, chaque consommateur a sa file) |
| BD globale hautement disponible | **Aurora Global Database** (SQL) / **DynamoDB Global Tables** (NoSQL) |
| Protéger une application web | **CloudFront + WAF + Shield + ALB** |
| Pipeline de streaming temps réel | **Kinesis Data Streams → Lambda → DynamoDB/S3** |
| Analytique sur data lake | **S3 + Glue (catalogue/ETL) + Athena (requêtes) + QuickSight (tableaux de bord)** |
| Boîte à outils de migration | **DataSync (fichiers) + DMS (bases de données) + DX/famille Snow (transport)** |
| Pile de DR | **Route 53 failover + Aurora Global + S3 CRR** |
| Authentification d'application | **Cognito User Pools (connexion) + Identity Pools (identifiants AWS)** |

```text
 Fan-out durable              Serverless web
 Producteur -> SNS            Client -> CloudFront -> S3 (statique)
               |-> SQS 1 -> inventaire              \-> API Gateway -> Lambda -> DynamoDB
               |-> SQS 2 -> facturation
               \-> SQS 3 -> expédition
```

## Technique d'examen (le méta-jeu)

- **Lisez d'abord la dernière phrase** — c'est là que se trouvent la vraie question et le qualificatif ; l'histoire au-dessus n'est que du décor.
- **Éliminez-en deux** — presque chaque question a deux réponses manifestement fausses. Éliminez-les, puis comparez les survivantes.
- **Le qualificatif tranche** entre deux réponses valides : **coût** → la moins chère qui fonctionne ; **moins de charge opérationnelle** → la plus gérée/serverless ; **hautement disponible** → Multi-AZ ; **survivre à une panne de région** → multi-région.
- **~2 minutes par question** (130 min, 65 questions). Bloqué à 90 secondes ? **Marquez-la et passez** — les questions suivantes réveillent souvent la mémoire.
- **Répondez à tout.** Pas de pénalité pour les mauvaises réponses ; deviner vaut mieux que laisser vide.

## Patterns de questions

> *"Router example.com (apex) vers un ALB"* → **Alias record** (CNAME illégal à l'apex)

> *"Bloquer une adresse IP malveillante précise"* → **Règle de refus NACL** (les security groups ne peuvent pas refuser)

> *"Un sous-réseau privé a besoin d'accéder à S3 sans frais"* → **Gateway VPC Endpoint** (NAT Gateway est le leurre payant)

> *"Chiffrer une instance RDS existante non chiffrée"* → **Snapshot → copie chiffrée → restauration** (la case « activer le chiffrement » n'existe pas)

> *"Diffuser les commandes vers inventaire, facturation, expédition — aucune ne doit être perdue"* → **Topic SNS → trois files SQS** (durabilité par consommateur)

> *"L'équipe pare-feu exige des IP statiques pour le load balancer"* → **Network Load Balancer** (l'ALB n'en a pas)

> *"Améliorer la performance ET obtenir des IP statiques pour une application TCP/UDP mondiale"* → **Global Accelerator** (CloudFront ne gère pas l'UDP)

> *"Faire tourner automatiquement les identifiants de base de données tous les 30 jours"* → **Secrets Manager** (Parameter Store est le leurre)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Domaine apex | Alias record |
| Refuser du trafic | NACL (jamais SG) |
| Accès S3 gratuit depuis le VPC | Gateway Endpoint |
| >15 minutes | Pas Lambda (Fargate/Batch) |
| Partage de fichiers Windows | FSx for Windows |
| Routage transitif | Transit Gateway |
| Chiffrer un volume/BD existant | La danse du snapshot |
| HSM dédié mono-locataire | CloudHSM |
| Load balancer à IP statique | NLB |
| Accélération UDP | Global Accelerator |
| Rotation automatique | Secrets Manager |
| NAT HA | Un par AZ |
| Fan-out durable | SNS → SQS |
| DX chiffré | VPN sur DX |

Pièges cartographiés, combinaisons mémorisées — il reste un dernier balayage : les petits services de comblement, mais testés, qui rapportent chacun un ou deux points faciles.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
