# Corrections apportées aux guides traduits

Les points ci-dessous corrigent ou nuancent les guides sources (RonitSachdev, CC BY 4.0). Beaucoup viennent de la connaissance des agents de traduction : les liens de documentation doivent être revérifiés.

# Corrections apportées aux guides 01 à 06

Chaque entrée : guide, phrase d'origine, correction appliquée dans la traduction, lien vers la documentation officielle AWS.

1. **02-S3** — Origine : « Object Lock can only be enabled **at bucket creation time** ». Correction : Object Lock peut aussi être activé sur un compartiment (bucket) existant, à condition que le versioning soit activé. Docs : https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
2. **02-S3** — Origine : S3 Select présenté comme outil courant pour interroger un objet. Correction : AWS ne propose plus S3 Select aux nouveaux clients (disponible seulement aux clients existants) ; la traduction le signale tout en gardant le concept. Docs : https://docs.aws.amazon.com/AmazonS3/latest/userguide/selecting-content-from-objects.html
3. **03-EC2** — Origine : « Charged when NOT attached to a running instance » (Elastic IP). Correction : depuis février 2024, AWS facture toutes les adresses IPv4 publiques (attachées ou non). Docs : https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/elastic-ip-addresses-eip.html
4. **04-EBS-EFS-InstanceStore** — Origine : seuil « ≤ 16 000 IOPS → gp3, au-delà seulement io1/io2 ». Correction : gp3 peut désormais être provisionné jusqu'à 80 000 IOPS (volumes plus grands) ; l'heuristique d'examen « IOPS très élevées / sub-ms → io2 » reste valable, la note est ajoutée. Docs : https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html
5. **04-EBS-EFS-InstanceStore** — Origine : « you cannot flip encryption on… the exam's required choreography: snapshot → copy → restore ». Correction : on peut aussi chiffrer directement en créant un volume à partir d'un snapshot non chiffré ; la copie chiffrée reste une méthode valide. Docs : https://docs.aws.amazon.com/ebs/latest/userguide/ebs-encryption.html
6. **05-ELB-AutoScaling** — Origine : « Launch *configurations* are the legacy version ». Correction : les launch configurations ne peuvent plus être créées par les nouveaux comptes ; utiliser des launch templates. Docs : https://docs.aws.amazon.com/autoscaling/ec2/userguide/launch-configurations.html
7. **06-VPC** — Origine : NAT Gateway « scales automatically (up to ~45–100 Gbps) ». Correction : elle monte jusqu'à 100 Gbps. Docs : https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html
8. **01-IAM** — Origine : l'ACL S3 « cannot grant to users in its own account ». Correction : affirmation inexacte (les ACL accordent des droits à des comptes AWS ou groupes prédéfinis, y compris le propriétaire) ; supprimée de la traduction, AWS recommande simplement de désactiver les ACL (Bucket owner enforced) et d'utiliser des policies. Docs : https://docs.aws.amazon.com/AmazonS3/latest/userguide/acl-overview.html


# Corrections apportées aux guides 07 à 12

Vérification faite d'après la documentation officielle AWS (connaissance de la documentation ; aucune page n'a été rechargée en direct pendant ce travail — à revérifier si besoin avant publication).

1. **Guide 08 (CloudFront)** — Phrase d'origine : « 400+ edge locations ». Correction : plus de 700 edge locations (le réseau a grandi). Lien : https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowCloudFrontWorks.html
2. **Guide 09 (RDS)** — Phrase d'origine : Multi-AZ = « 1 standby », « ZÉRO lecture sur le standby » ; Read Replicas « jusqu'à 15 ». Correction : vrai pour « Multi-AZ DB instance » ; l'option **Multi-AZ DB cluster** (MySQL/PostgreSQL) a 2 standbys lisibles, failover ~35 s. Les 15 replicas valent pour MySQL/MariaDB/PostgreSQL (5 pour Oracle/SQL Server). Lien : https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html
3. **Guide 09 (Aurora)** — Phrase d'origine : « Storage auto-grows to 128 TB ». Correction : 128 TiB historiquement, jusqu'à 256 TiB sur les versions Aurora récentes. Lien : https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html
4. **Guide 10 (DynamoDB TTL)** — Phrase d'origine : « Deletion happens within ~48 hours of expiry ». Correction : la suppression a lieu typiquement sous quelques jours après l'expiration (délai non garanti) ; les items expirés peuvent rester visibles dans l'intervalle. Lien : https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
5. **Guide 11 (ElastiCache)** — Phrase d'origine : « runs one of two open-source engines — Redis or Memcached ». Correction : ElastiCache supporte aussi **Valkey** (en plus de Redis OSS et Memcached) et propose une offre Serverless. Lien : https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/SelectEngine.html
6. **Guide 12 (QLDB)** — Phrase d'origine : « QLDB — Ledger… ». Correction : Amazon QLDB a atteint sa fin de support le 31 juillet 2025 ; migration recommandée vers Aurora PostgreSQL. Lien : (lien de documentation indisponible : page QLDB retirée par AWS ; à revérifier)
7. **Guide 12 (Timestream)** — Phrase d'origine : « Timestream — Time-series database ». Correction : Timestream for LiveAnalytics n'est plus ouvert aux nouveaux clients (juin 2025) ; alternative : Timestream for InfluxDB. Lien : https://docs.aws.amazon.com/timestream/latest/developerguide/what-is-timestream.html

Aucune correction nécessaire pour le guide 07 (Route 53) : les faits vérifiés (Alias à l'apex, jusqu'à 8 réponses Multi-Value, 256 health checks enfants, health checks via alarme CloudWatch) sont exacts. Lien : https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html


# Corrections — guides 13 à 18

## 1. Guide 16 (API Gateway) — timeout de 29 secondes
- **Phrase d'origine :** « This limit is hard; "increase the timeout" is impossible past 29s — any answer suggesting it is wrong. »
- **Correction :** 29 s reste le maximum par défaut (et la valeur de référence à l'examen), mais ce n'est plus une limite stricte : pour les API REST Regional et Private, le timeout d'intégration peut être relevé au-delà de 29 s (via Service Quotas), au prix possible d'une réduction du quota de throttle du compte. Les API edge-optimized restent limitées à 29 s. Dans la traduction, la phrase a été nuancée ; la réponse d'examen « asynchrone : 202 + SQS/Step Functions » reste la bonne.
- **Doc :** https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html

## 2. Guide 17 (SQS) — taille maximale d'un message
- **Phrase d'origine :** « Max message size 256 KB. »
- **Correction :** la taille maximale d'un message SQS est de 1 048 576 octets (1 MiB). Au-delà, on utilise toujours S3 + pointeur (Extended Client Library, jusqu'à 2 Go).
- **Doc :** https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html

## 3. Guide 17 (SQS) — débit des files FIFO
- **Phrase d'origine :** « FIFO: 300 msg/s (3,000 with batching) ».
- **Correction :** ces chiffres valent pour le mode standard des files FIFO. Le mode « high throughput » permet bien davantage (jusqu'à 70 000 TPS non groupés selon la région, 700 000 messages/s avec batching dans les régions les mieux dotées). Ajouté dans la traduction ; les valeurs 300/3 000 restent celles à retenir pour l'examen.
- **Doc :** https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html

## 4. Guide 17 (Firehose) — nom et destinations
- **Phrase d'origine :** « Kinesis Data Firehose ... delivers to fixed destinations: S3, Redshift, OpenSearch, Splunk » et « ~60 seconds buffering ».
- **Correction :** le service a été renommé **Amazon Data Firehose** (2024). Les destinations incluent aussi les endpoints HTTP, Apache Iceberg, Snowflake et des partenaires (Datadog, etc.). Le buffering par défaut est d'environ 60 s mais peut être réduit (jusqu'à zéro buffering). Mention du renommage ajoutée.
- **Doc :** https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html

## 5. Guide 17 (SNS) — « SNS ne stocke rien »
- **Phrase d'origine :** « SNS stores nothing. »
- **Correction :** vrai pour les topics Standard (pas de rétention : l'abonné absent rate le message, d'où le fan-out vers SQS). Les topics FIFO SNS offrent toutefois l'archivage et le replay des messages. Le texte de la traduction est conservé car la réponse d'examen (SNS → SQS pour la durabilité) reste inchangée.
- **Doc :** https://docs.aws.amazon.com/sns/latest/dg/message-archiving-and-replay.html


# Corrections apportées aux guides 19 à 24

1. **Guide 20 (KMS/CloudHSM)** — Phrase d'origine : « FIPS 140-2 LEVEL 3 validated — KMS is Level 2. The moment a question says "Level 3", the answer is CloudHSM. »
   Correction : les HSM utilisés par KMS sont désormais eux aussi validés FIPS niveau 3 ; le critère discriminant est le matériel dédié single-tenant et le contrôle exclusif des clés. (La réponse « CloudHSM » reste celle attendue pour les énoncés d'examen anciens.)
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/overview.html et https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html

2. **Guide 20** — Phrase d'origine : « optional auto-rotation (yearly) » pour les customer-managed keys.
   Correction : rotation annuelle par défaut (365 jours) mais période personnalisable, et rotation à la demande (on-demand) possible ; les AWS-managed keys tournent chaque année.
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html

3. **Guide 20** — Phrase d'origine : « Access = the key policy says yes AND the caller's IAM policy says yes » (les deux doivent toujours autoriser).
   Correction : la key policy est toujours requise ; IAM ne s'applique que si la key policy l'y autorise (la key policy par défaut délègue à IAM).
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html

4. **Guide 22 (WAF/Shield)** — Phrase d'origine : « 24/7 DDoS Response Team (DRT) ».
   Correction : l'équipe s'appelle aujourd'hui Shield Response Team (SRT).
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/ddos-srt-support.html

5. **Guide 22** — Phrase d'origine : « Rate-based rules: too many requests per IP in 5 minutes ».
   Correction : la fenêtre de 5 minutes est la valeur par défaut ; elle est configurable (1, 2, 5 ou 10 minutes).
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based.html

6. **Guide 22** — Phrase d'origine : liste des points d'attache WAF (CloudFront, ALB, API Gateway, AppSync, Cognito).
   Correction : liste non exhaustive ; WAF s'attache aussi à AWS App Runner et AWS Verified Access.
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html

7. **Guide 24 (Directory Services)** — Phrase d'origine : « FSx + "use our existing on-prem identities" → Managed AD with a trust, or AD Connector ».
   Correction : Amazon FSx for Windows File Server ne prend en charge ni AD Connector ni Simple AD ; seuls AWS Managed Microsoft AD et un Active Directory auto-géré (self-managed) sont possibles.
   Lien : https://docs.aws.amazon.com/fsx/latest/WindowsGuide/aws-ad-integration-fsxW.html


# Corrections des guides 25 à 30

| Guide | Phrase d'origine | Correction | Lien |
|---|---|---|---|
| 25 | « Four flavors » (puis cinq lignes dans le tableau) | Il y a cinq types de passerelle : S3 File, FSx File, Volume Cached, Volume Stored, Tape (traduit « Cinq variantes »). | https://docs.aws.amazon.com/storagegateway/latest/userguide/WhatIsStorageGateway.html |
| 25 | FSx File Gateway présenté comme option courante | FSx File Gateway n'est plus proposé aux nouveaux clients ; note ajoutée (concept toujours testable). | https://docs.aws.amazon.com/filegateway/latest/filefsxw/what-is-file-fsxw.html |
| 25 | Transfer Family : « SFTP / FTPS / FTP » | Le service gère aussi AS2 ; ajouté. | https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html |
| 27 | Snowball Edge/Snowcone/Snowmobile présentés comme disponibles | Snowmobile retiré ; Snowball Edge et Snowcone fermés aux nouveaux clients ; encadré de mise à jour ajouté. | https://docs.aws.amazon.com/snowball/latest/developer-guide/snowball-edge-availability-change.html |
| 27 | Storage Optimized « ~80 TB usable » | Des modèles plus récents offrent ~210 To ; mention ajoutée (80 To conservé pour l'examen). | https://docs.aws.amazon.com/snowball/latest/developer-guide/device-differences.html |
| 29 | « Preventive guardrails = SCPs / detective = Config rules » | Control Tower parle désormais de « controls » : préventif (SCP/RCP), détectif (Config), proactif (CloudFormation Hooks) ; note ajoutée. | https://docs.aws.amazon.com/controltower/latest/userguide/controls.html |
| 30 | « Business or Enterprise support plan » ; cinq piliers seulement | Les plans Enterprise On-Ramp ont aussi toutes les vérifications ; AWS a ajouté d'autres catégories (non confirmé dans la doc officielle consultée) ; notes ajoutées. | https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html |

Remarque : les corrections 27 (disponibilité) ont été confirmées par la documentation AWS via recherche ; les autres reposent sur la documentation connue et les liens ci-dessus, sans lecture directe de chaque page.


# Corrections apportées aux guides 31 à 37

1. **Guide 32 (Direct Connect & VPN)**
   - Phrase d'origine : « Consistent bandwidth and low latency: 1, 10, or 100 Gbps. »
   - Correction : les connexions dédiées vont de 1 à 100 Gbps, et 400 Gbps est aussi disponible dans certains sites ; des connexions hébergées (hosted) de plus faible débit existent aussi. Mention ajoutée.
   - Lien : https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html

2. **Guide 36 (Pièges classiques)**
   - Phrase d'origine : « KMS for FIPS 140-2 Level 3 / single-tenant keys → That's CloudHSM (KMS is Level 2*, multi-tenant). »
   - Correction : les HSM d'AWS KMS sont validés FIPS 140-2 Level 3 depuis 2023. Le vrai critère distinctif de CloudHSM est le HSM dédié mono-locataire, contrôlé par le client. Formulation du piège et de la carte de poche ajustées.
   - Lien : https://docs.aws.amazon.com/kms/latest/developerguide/overview.html

3. **Guide 37 (Services de comblement)**
   - Phrase d'origine : « you cannot export ACM public certs to install on an EC2 instance. »
   - Correction : depuis 2025, ACM propose des certificats publics exportables (option payante) ; les certificats publics classiques restent non exportables. Nuance ajoutée (la réponse attendue à l'examen reste « non exportable »).
   - Lien : https://docs.aws.amazon.com/acm/latest/userguide/acm-exportable-certificates.html

