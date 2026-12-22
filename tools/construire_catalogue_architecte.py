"""Construit app/data/architecte/services.json depuis la liste « in-scope » du guide d'examen SAA-C03 (v1.1).
Liste officielle recopiée ici (source : guide d'examen AWS, section « In-scope AWS services and features »).
Usage : python tools/construire_catalogue_architecte.py"""
import json, re, sys, unicodedata
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
CATS = {
 "Analytique": ["Amazon Athena", "AWS Data Exchange", "AWS Data Pipeline", "Amazon EMR", "AWS Glue", "Amazon Kinesis", "AWS Lake Formation", "Amazon MSK", "Amazon OpenSearch Service", "Amazon QuickSight", "Amazon Redshift"],
 "Intégration d'applications": ["Amazon AppFlow", "AWS AppSync", "Amazon EventBridge", "Amazon MQ", "Amazon SNS", "Amazon SQS", "AWS Step Functions"],
 "Gestion des coûts": ["AWS Budgets", "AWS Cost and Usage Report", "AWS Cost Explorer", "Savings Plans"],
 "Calcul": ["AWS Batch", "Amazon EC2", "Amazon EC2 Auto Scaling", "AWS Elastic Beanstalk", "AWS Outposts", "AWS Serverless Application Repository", "VMware Cloud on AWS", "AWS Wavelength"],
 "Conteneurs": ["Amazon ECS Anywhere", "Amazon EKS Anywhere", "Amazon EKS Distro", "Amazon ECR", "Amazon ECS", "Amazon EKS"],
 "Bases de données": ["Amazon Aurora", "Amazon Aurora Serverless", "Amazon DocumentDB", "Amazon DynamoDB", "Amazon ElastiCache", "Amazon Keyspaces", "Amazon Neptune", "Amazon QLDB", "Amazon RDS"],
 "Outils de développement": ["AWS X-Ray"],
 "Web et mobile": ["AWS Amplify", "Amazon API Gateway", "AWS Device Farm", "Amazon Pinpoint"],
 "Machine learning": ["Amazon Comprehend", "Amazon Forecast", "Amazon Fraud Detector", "Amazon Kendra", "Amazon Lex", "Amazon Polly", "Amazon Rekognition", "Amazon SageMaker", "Amazon Textract", "Amazon Transcribe", "Amazon Translate"],
 "Gestion et gouvernance": ["AWS Auto Scaling", "AWS CloudFormation", "AWS CloudTrail", "Amazon CloudWatch", "AWS CLI", "AWS Compute Optimizer", "AWS Config", "AWS Control Tower", "AWS Health Dashboard", "AWS License Manager", "Amazon Managed Grafana", "Amazon Managed Service for Prometheus", "AWS Management Console", "AWS Organizations", "AWS Proton", "AWS Service Catalog", "AWS Systems Manager", "AWS Trusted Advisor", "AWS Well-Architected Tool"],
 "Médias": ["Amazon Elastic Transcoder", "Amazon Kinesis Video Streams"],
 "Migration et transfert": ["AWS Application Discovery Service", "AWS Application Migration Service", "AWS DMS", "AWS DataSync", "AWS Migration Hub", "AWS Snow Family", "AWS Transfer Family"],
 "Réseau et diffusion de contenu": ["AWS Client VPN", "Amazon CloudFront", "AWS Direct Connect", "Elastic Load Balancing", "AWS Global Accelerator", "AWS PrivateLink", "Amazon Route 53", "AWS Site-to-Site VPN", "AWS Transit Gateway", "Amazon VPC"],
 "Sécurité, identité et conformité": ["AWS Artifact", "AWS Audit Manager", "AWS Certificate Manager", "AWS CloudHSM", "Amazon Cognito", "Amazon Detective", "AWS Directory Service", "AWS Firewall Manager", "Amazon GuardDuty", "AWS IAM Identity Center", "AWS IAM", "Amazon Inspector", "AWS KMS", "Amazon Macie", "AWS Network Firewall", "AWS RAM", "AWS Secrets Manager", "AWS Security Hub", "AWS Shield", "AWS WAF"],
 "Serverless": ["AWS Fargate", "AWS Lambda"],
 "Stockage": ["AWS Backup", "Amazon EBS", "Amazon EFS", "Amazon FSx", "Amazon S3", "Amazon S3 Glacier", "AWS Storage Gateway"],
}
GLYPHE_CAT = {"Analytique": "chart", "Intégration d'applications": "queue", "Gestion des coûts": "coin", "Calcul": "server", "Conteneurs": "box", "Bases de données": "db",
  "Outils de développement": "tool", "Web et mobile": "cloud", "Machine learning": "brain", "Gestion et gouvernance": "gear", "Médias": "stream", "Migration et transfert": "move",
  "Réseau et diffusion de contenu": "net", "Sécurité, identité et conformité": "shield", "Serverless": "bolt", "Stockage": "bucket"}
GLYPHE = {"amazon-s3": "bucket", "amazon-ebs": "disk", "amazon-efs": "folder", "amazon-fsx": "folder", "aws-backup": "disk", "amazon-s3-glacier": "bucket", "aws-storage-gateway": "move",
  "elastic-load-balancing": "lb", "amazon-cloudfront": "cloud", "amazon-route-53": "route", "amazon-vpc": "net", "aws-kms": "key", "aws-secrets-manager": "key", "aws-cloudhsm": "key",
  "aws-certificate-manager": "key", "aws-iam": "user", "aws-iam-identity-center": "user", "amazon-cognito": "user", "aws-directory-service": "user", "amazon-sns": "bell", "amazon-sqs": "queue",
  "aws-waf": "wall", "aws-network-firewall": "wall", "aws-firewall-manager": "wall", "aws-shield": "shield", "amazon-dynamodb": "db", "amazon-rds": "db", "amazon-aurora": "db",
  "amazon-elasticache": "bolt", "aws-lambda": "bolt", "aws-fargate": "box", "amazon-ecs": "box", "amazon-eks": "box", "amazon-kinesis": "stream", "amazon-cloudwatch": "chart", "aws-cloudtrail": "doc",
  "aws-config": "doc", "aws-organizations": "tree", "aws-control-tower": "tree", "aws-cloudformation": "doc", "amazon-api-gateway": "route", "aws-global-accelerator": "route",
  "aws-transit-gateway": "net", "aws-direct-connect": "net", "aws-site-to-site-vpn": "lock", "aws-client-vpn": "lock", "aws-privatelink": "lock"}
# Portée pour la simulation de panne : zone (liée à une zone de disponibilité), region (réparti sur les zones), global (hors Région)
PORTEE_ZONE = {"amazon-ec2", "amazon-ebs", "amazon-rds", "amazon-elasticache", "amazon-efs-one-zone", "aws-outposts", "amazon-ec2-auto-scaling-1"}
GLOBAL = {"amazon-cloudfront", "amazon-route-53", "aws-global-accelerator", "aws-waf", "aws-shield", "aws-iam", "aws-organizations", "aws-iam-identity-center", "aws-firewall-manager"}
RETIRES = {"amazon-qldb": "fin de support le 31 juillet 2025", "amazon-forecast": "fermé aux nouveaux clients", "amazon-elastic-transcoder": "remplacé par AWS Elemental MediaConvert"}
DOM = {"Sécurité, identité et conformité": [1], "Intégration d'applications": [2], "Gestion et gouvernance": [1, 4], "Gestion des coûts": [4]}
def slug(n):
    s = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")
out = []
for cat, noms in CATS.items():
    for n in noms:
        i = slug(n)
        portee = "zone" if i in PORTEE_ZONE else "global" if i in GLOBAL else "region"
        s = {"id": i, "nom": n, "categorie": cat, "glyphe": GLYPHE.get(i, GLYPHE_CAT[cat]), "portee": portee}
        if i in RETIRES: s["retire"] = RETIRES[i]
        out.append(s)
ids = [s["id"] for s in out]
assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
(RACINE / "app/data/architecte").mkdir(parents=True, exist_ok=True)
json.dump({"services": out, "externes": [
  {"id": "utilisateurs", "nom": "Utilisateurs", "glyphe": "user"}, {"id": "internet", "nom": "Internet", "glyphe": "cloud"},
  {"id": "datacenter", "nom": "Datacenter sur site", "glyphe": "server"}, {"id": "appareils", "nom": "Appareils / capteurs", "glyphe": "stream"},
  {"id": "application", "nom": "Application", "glyphe": "box"}]}, open(RACINE / "app/data/architecte/services.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "services,", len(CATS), "catégories")
