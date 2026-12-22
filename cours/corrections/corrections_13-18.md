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
