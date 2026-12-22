# Couverture des services AWS (Architecte 3D)

Liste : services « in-scope » du guide d'examen officiel AWS Certified Solutions Architect – Associate (SAA-C03).
Légende : **R** = bonne réponse, **P** = piège expliqué, **F** = service fixe du schéma, « — » = pas encore couvert.
Fichier généré par `python tools/verifier_architecte.py --ecrire`.

**128 / 128 services couverts.**

## Analytique

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon Athena | 1 | 3 | 2 | dn-06, dn-07, dn-08, dn-09, gs-07, in-10 |
| AWS Data Exchange | 1 | — | — | dn-09 |
| AWS Data Pipeline | — | 1 | — | dn-07 |
| Amazon EMR | 1 | 1 | — | dn-07, dn-08 |
| AWS Glue | 1 | 2 | 1 | dn-07, dn-08, dn-09, in-10 |
| Amazon Kinesis | 2 | 4 | — | dn-06, dn-07, dn-08, in-01, in-06 |
| AWS Lake Formation | 1 | — | — | dn-09 |
| Amazon MSK | 1 | 1 | — | dn-06, dn-08 |
| Amazon OpenSearch Service | 1 | 3 | — | dn-06, dn-08, gs-05, in-05 |
| Amazon QuickSight | 1 | 1 | — | dn-08, gs-05 |
| Amazon Redshift | 1 | 4 | 1 | dn-02, dn-06, dn-07, dn-08, dn-09, dn-10 |

## Intégration d'applications

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon AppFlow | 1 | 1 | — | dn-09, in-10 |
| AWS AppSync | 1 | — | — | in-08 |
| Amazon EventBridge | 2 | 1 | — | in-01, in-07, in-10 |
| Amazon MQ | 1 | 2 | — | in-01, in-02 |
| Amazon SNS | 2 | 1 | 1 | gs-07, in-01, in-02, in-06 |
| Amazon SQS | 2 | 6 | 1 | ca-01, dn-06, in-01, in-02, in-03, in-06, in-07, in-08 |
| AWS Step Functions | 2 | 2 | — | ca-03, in-01, in-03, in-10 |

## Gestion des coûts

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Budgets | 2 | — | — | gs-07, gs-08 |
| AWS Cost and Usage Report | 1 | — | — | gs-07 |
| AWS Cost Explorer | 2 | 1 | 1 | ca-06, gs-06, gs-07, gs-08 |
| Savings Plans | 2 | 3 | — | ca-01, gs-06, gs-08 |

## Calcul

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Batch | 1 | — | 1 | ca-03, st-04 |
| Amazon EC2 | 1 | 13 | 26 | ca-01, ca-02, ca-03, ca-04, ca-07, cl-01, cl-04, cl-06, d2-01, dn-01, dn-02, dn-03, gs-02, gs-04, gs-05, gs-06, gs-08, gs-09, in-02, in-07, mn-01, mn-02, mn-03, mn-04, mn-07, rs-01, rs-02, rs-03, rs-07, rs-08, st-03, st-04, st-05, st-06, st-09 |
| Amazon EC2 Auto Scaling | 3 | — | 4 | ca-02, cl-05, d2-01, mn-02, rs-03, rs-04, rs-07 |
| AWS Elastic Beanstalk | 1 | 3 | — | ca-05, ca-07, ca-09, gs-04 |
| AWS Outposts | 1 | 3 | — | ca-06, ca-08, st-07, st-09 |
| AWS Serverless Application Repository | 1 | — | — | ca-09 |
| VMware Cloud on AWS | 1 | 1 | — | st-07, st-09 |
| AWS Wavelength | 1 | 1 | — | ca-08, st-07 |

## Conteneurs

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon ECS Anywhere | 1 | — | — | ca-06 |
| Amazon EKS Anywhere | 1 | — | — | ca-06 |
| Amazon EKS Distro | 1 | — | — | ca-06 |
| Amazon ECR | 2 | — | 1 | ca-04, ca-05, ca-06 |
| Amazon ECS | — | 3 | 1 | ca-04, ca-05, ca-06, ca-09 |
| Amazon EKS | 1 | 1 | 1 | ca-05, ca-06, gs-05 |

## Bases de données

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon Aurora | 2 | 2 | 2 | dn-01, dn-02, dn-05, dn-10, mn-02, st-09 |
| Amazon Aurora Serverless | 1 | — | — | dn-02 |
| Amazon DocumentDB | 1 | 2 | — | dn-01, dn-05, dn-10 |
| Amazon DynamoDB | 2 | 6 | 5 | ca-02, ca-03, ca-05, ca-07, ca-08, dn-01, dn-02, dn-03, dn-04, dn-05, dn-10 |
| Amazon ElastiCache | 3 | 3 | — | ca-08, dn-02, dn-03, dn-04, dn-05 |
| Amazon Keyspaces | 1 | — | — | dn-10 |
| Amazon Neptune | 1 | 1 | — | dn-04, dn-10 |
| Amazon QLDB (retiré/évolué : fin de support le 31 juillet 2025) | — | 1 | — | dn-10 |
| Amazon RDS | 3 | 7 | 9 | ca-04, ca-09, cl-02, cl-04, d2-01, dn-01, dn-02, dn-03, dn-04, dn-05, dn-10, gs-05, mn-01, mn-04, rs-05, st-06 |

## Outils de développement

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS X-Ray | 1 | 1 | — | gs-05, in-08 |

## Web et mobile

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Amplify | 1 | 1 | — | ca-07, ca-09 |
| Amazon API Gateway | 1 | 2 | 5 | ca-07, dn-04, dn-10, in-01, in-04, in-08, rs-01, rs-08 |
| AWS Device Farm | 1 | — | — | ca-09 |
| Amazon Pinpoint | — | 1 | — | in-06 |

## Machine learning

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon Comprehend | 1 | 1 | — | in-03, in-05 |
| Amazon Forecast (retiré/évolué : fermé aux nouveaux clients) | — | 1 | — | in-10 |
| Amazon Fraud Detector | — | 1 | — | in-04 |
| Amazon Kendra | 1 | — | — | in-05 |
| Amazon Lex | 1 | 1 | — | in-05, in-09 |
| Amazon Polly | 1 | 1 | — | in-05, in-09 |
| Amazon Rekognition | 1 | 1 | — | in-03, in-06 |
| Amazon SageMaker | 2 | 1 | — | in-04, in-05, in-10 |
| Amazon Textract | 1 | 2 | — | in-03, in-05, in-06 |
| Amazon Transcribe | 2 | 1 | — | in-03, in-05, in-09 |
| Amazon Translate | 1 | 1 | — | in-05, in-09 |

## Gestion et gouvernance

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Auto Scaling | 1 | — | — | ca-02 |
| AWS CloudFormation | 2 | 2 | — | ca-02, ca-09, gs-03, gs-04 |
| AWS CloudTrail | 1 | 5 | 1 | cl-07, gs-01, gs-02, gs-07, gs-09, in-08, mn-06 |
| Amazon CloudWatch | 3 | 4 | — | gs-01, gs-02, gs-04, gs-05, gs-07, in-08, mn-06 |
| AWS CLI | — | — | 1 | gs-04 |
| AWS Compute Optimizer | 1 | 1 | — | gs-06, gs-09 |
| AWS Config | 2 | 5 | 1 | cl-06, cl-07, gs-01, gs-02, gs-03, gs-04, mn-05, mn-06 |
| AWS Control Tower | 2 | 2 | — | cl-06, gouv:gv-01, gs-01, gs-08 |
| AWS Health Dashboard | 1 | — | — | gs-09 |
| AWS License Manager | 1 | — | — | gs-08 |
| Amazon Managed Grafana | 1 | — | — | gs-05 |
| Amazon Managed Service for Prometheus | 1 | — | — | gs-05 |
| AWS Management Console | — | 1 | 1 | gs-02, gs-04 |
| AWS Organizations | 8 | 1 | 2 | cl-06, gouv:gv-01, gouv:gv-02, gouv:gv-03, gouv:gv-04, gouv:gv-05, gouv:gv-06, gouv:gv-07, gs-01, gs-08, mn-05 |
| AWS Proton | — | 2 | — | gs-01, gs-04 |
| AWS Service Catalog | 1 | 1 | — | gs-01, gs-04 |
| AWS Systems Manager | 3 | 2 | — | cl-02, gs-02, gs-03, gs-08, gs-09 |
| AWS Trusted Advisor | 1 | 3 | — | gs-01, gs-06, gs-07, gs-09 |
| AWS Well-Architected Tool | 1 | — | — | gs-09 |

## Médias

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| Amazon Elastic Transcoder (retiré/évolué : remplacé par AWS Elemental MediaConvert) | 1 | 1 | — | in-07 |
| Amazon Kinesis Video Streams | 1 | 1 | — | in-06, in-07 |

## Migration et transfert

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Application Discovery Service | — | — | 1 | st-09 |
| AWS Application Migration Service | 1 | — | — | st-09 |
| AWS DMS | 1 | 3 | — | in-10, st-05, st-08, st-09 |
| AWS DataSync | 2 | 4 | — | dn-09, st-01, st-05, st-07, st-08, st-09 |
| AWS Migration Hub | — | — | 1 | st-09 |
| AWS Snow Family | — | 4 | — | rs-05, st-01, st-07, st-09 |
| AWS Transfer Family | 1 | — | — | st-08 |

## Réseau et diffusion de contenu

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Client VPN | 2 | 5 | — | gs-02, in-02, mn-07, rs-02, rs-05, rs-06, rs-08 |
| Amazon CloudFront | 3 | 3 | 1 | ca-08, cl-05, mn-01, mn-02, rs-01, rs-04, rs-08 |
| AWS Direct Connect | 1 | 4 | — | mn-07, rs-02, rs-05, rs-06, rs-08 |
| Elastic Load Balancing | 8 | 8 | 9 | ca-01, ca-02, ca-04, ca-05, cl-04, cl-05, d2-01, dn-01, dn-02, dn-03, mn-01, mn-02, mn-05, rs-01, rs-03, rs-04, rs-07, rs-08 |
| AWS Global Accelerator | 1 | 2 | — | cl-05, rs-01, rs-06 |
| AWS PrivateLink | 2 | 3 | — | mn-07, rs-02, rs-03, rs-06, rs-07 |
| Amazon Route 53 | 2 | 4 | 1 | ca-08, dn-05, rs-01, rs-04, rs-05 |
| AWS Site-to-Site VPN | 3 | 3 | — | in-02, mn-07, rs-05, rs-06, rs-07, rs-08 |
| AWS Transit Gateway | 2 | 1 | — | gouv:gv-07, rs-06, rs-07 |
| Amazon VPC | 5 | 7 | 1 | cl-06, gs-02, mn-01, mn-03, mn-04, mn-07, rs-02, rs-06, rs-07 |

## Sécurité, identité et conformité

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Artifact | 1 | — | — | cl-07 |
| AWS Audit Manager | — | 1 | — | cl-07 |
| AWS Certificate Manager | 1 | 2 | — | cl-01, cl-05, in-09 |
| AWS CloudHSM | — | 4 | — | cl-01, cl-05, gs-03, in-09 |
| Amazon Cognito | 1 | 3 | — | cl-02, cl-03, cl-04, in-04 |
| Amazon Detective | 1 | — | — | mn-06 |
| AWS Directory Service | 1 | 2 | — | cl-03, cl-04 |
| AWS Firewall Manager | 1 | — | — | mn-05 |
| Amazon GuardDuty | 1 | 7 | — | cl-07, in-04, mn-01, mn-02, mn-03, mn-04, mn-05, mn-06 |
| AWS IAM Identity Center | 1 | 2 | — | cl-03, cl-04, gouv:gv-05 |
| AWS IAM | 9 | 7 | 1 | cl-01, cl-02, cl-03, cl-05, cl-06, dn-09, gouv:gv-01, gouv:gv-02, gouv:gv-03, gouv:gv-04, gouv:gv-05, gouv:gv-06, gouv:gv-07, mn-05 |
| Amazon Inspector | 1 | 3 | — | cl-07, gs-09, mn-04, mn-06 |
| AWS KMS | 5 | 4 | 1 | ca-04, cl-01, cl-02, cl-03, cl-05, dn-09, gouv:gv-06, gs-03, in-09, st-08 |
| Amazon Macie | 1 | 3 | — | cl-07, dn-09, in-03, mn-06 |
| AWS Network Firewall | 1 | 3 | — | mn-01, mn-03, mn-04, rs-03 |
| AWS RAM | 2 | — | — | cl-06, gouv:gv-07 |
| AWS Secrets Manager | 2 | 4 | — | ca-04, cl-01, cl-02, gs-03, in-09, st-08 |
| AWS Security Hub | 1 | 1 | — | mn-05, mn-06 |
| AWS Shield | 1 | 6 | — | in-04, mn-01, mn-02, mn-03, mn-04, mn-05, mn-06 |
| AWS WAF | 3 | 5 | — | in-04, mn-01, mn-02, mn-03, mn-04, mn-05, mn-06, rs-03 |

## Serverless

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Fargate | 3 | — | 1 | ca-03, ca-04, ca-05, dn-10 |
| AWS Lambda | 2 | 2 | 12 | ca-03, ca-07, ca-09, cl-02, dn-04, dn-05, dn-06, gs-03, in-01, in-04, in-06, in-07, in-08, rs-08 |

## Stockage

| Service | R | P | F | Problèmes |
|---|---|---|---|---|
| AWS Backup | 1 | — | — | st-06 |
| Amazon EBS | 1 | 4 | — | rs-04, st-03, st-04, st-06 |
| Amazon EFS | 1 | 2 | 1 | st-03, st-04, st-05, st-06 |
| Amazon FSx | 2 | 2 | — | st-04, st-05 |
| Amazon S3 | 4 | 6 | 18 | ca-01, ca-03, ca-04, ca-05, ca-07, cl-01, cl-03, cl-07, dn-07, dn-09, gs-01, gs-07, in-03, in-07, in-09, in-10, mn-07, rs-01, rs-02, rs-04, st-01, st-02, st-04, st-06, st-07, st-08 |
| Amazon S3 Glacier | 2 | 3 | — | st-01, st-02, st-06 |
| AWS Storage Gateway | 1 | 3 | — | st-01, st-05, st-07, st-08 |
