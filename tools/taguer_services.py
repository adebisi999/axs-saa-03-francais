"""Ajoute le champ « services » aux questions qui ne l'ont pas : python tools/taguer_services.py

Les services sont déduits du texte de la question (scénario, énoncé, bonne(s)
réponse(s) et leur explication) par mots-clés. Les services cités dans la bonne
réponse passent en premier ; on garde au plus MAX_SERVICES services.
Les questions qui ont déjà un champ « services » ne sont pas modifiées.
Le fichier est modifié en texte (ligne insérée après « sujet ») pour garder la mise en forme.
Option --forcer : recalcule aussi les questions déjà taguées.
"""
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")

RACINE = pathlib.Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "app" / "data" / "questions"
MAX_SERVICES = 5

# Nom canonique -> expression régulière (sensible à la casse sauf (?i)).
SERVICES = {
    "IAM": r"\bIAM\b|Identity Center|\bSTS\b|AssumeRole",
    "Organizations": r"Organizations|\bSCPs?\b|Control Tower",
    "KMS": r"\bKMS\b|SSE-KMS",
    "CloudHSM": r"CloudHSM",
    "Secrets Manager": r"Secrets Manager",
    "Systems Manager": r"Systems Manager|Parameter Store|Session Manager|\bSSM\b|Patch Manager",
    "ACM": r"Certificate Manager|\bACM\b",
    "WAF": r"\bWAF\b",
    "Shield": r"\bShield\b",
    "Cognito": r"Cognito",
    "GuardDuty": r"GuardDuty",
    "Macie": r"\bMacie\b",
    "Inspector": r"\bInspector\b",
    "Security Hub": r"Security Hub",
    "Firewall Manager": r"Firewall Manager",
    "Network Firewall": r"Network Firewall",
    "Directory Service": r"Directory Service|Active Directory|AD Connector",
    "RAM": r"Resource Access Manager|\bAWS RAM\b",
    "VPC": r"\bVPC\b|(?i:groupes? de sécurité|security groups?|\bNACLs?\b|passerelle NAT|NAT gateway|endpoints? (?:de )?(?:VPC|passerelle|interface)|PrivateLink|peering|sous-réseaux? (?:privés?|publics?)|Internet Gateway|passerelle Internet|Flow Logs)",
    "Transit Gateway": r"Transit Gateway",
    "VPN": r"(?i:\bVPN\b)",
    "Direct Connect": r"Direct Connect",
    "Route 53": r"Route ?53",
    "CloudFront": r"CloudFront",
    "Global Accelerator": r"Global Accelerator",
    "ELB": r"(?i:load balancer|équilibreurs? de charge|Elastic Load Balancing)|\bALB\b|\bNLB\b|\bGWLB\b",
    "Auto Scaling": r"(?i:auto ?scaling)",
    "EC2": r"\bEC2\b|(?i:instances? (?:Spot|réservées?|à la demande|On-Demand|dédiées?)|Dedicated Hosts?|hôtes? dédiés?|groupe de placement|placement group)",
    "Savings Plans": r"Savings Plans?",
    "Lambda": r"Lambda",
    "API Gateway": r"API Gateway",
    "Step Functions": r"Step Functions",
    "SQS": r"\bSQS\b",
    "SNS": r"\bSNS\b",
    "EventBridge": r"EventBridge|CloudWatch Events",
    "Amazon MQ": r"Amazon MQ",
    "AppSync": r"AppSync",
    "ECS": r"\bECS\b",
    "EKS": r"\bEKS\b|Kubernetes",
    "Fargate": r"Fargate",
    "ECR": r"\bECR\b",
    "Elastic Beanstalk": r"Beanstalk",
    "Batch": r"\bAWS Batch\b",
    "S3": r"\bS3\b|Glacier",
    "EBS": r"\bEBS\b|\bgp[23]\b|\bio[12]\b|\bst1\b|\bsc1\b",
    "EFS": r"\bEFS\b",
    "FSx": r"\bFSx\b",
    "Storage Gateway": r"Storage Gateway|File Gateway|Volume Gateway|Tape Gateway",
    "DataSync": r"DataSync",
    "Transfer Family": r"Transfer Family",
    "Snow Family": r"Snow(?:ball|cone|mobile| Family)",
    "RDS": r"\bRDS\b",
    "Aurora": r"Aurora",
    "DynamoDB": r"DynamoDB|\bDAX\b",
    "ElastiCache": r"ElastiCache|\bRedis\b|Memcached",
    "Redshift": r"Redshift",
    "Neptune": r"Neptune",
    "DocumentDB": r"DocumentDB",
    "Keyspaces": r"Keyspaces",
    "Timestream": r"Timestream",
    "QLDB": r"\bQLDB\b",
    "Kinesis": r"Kinesis|Firehose",
    "MSK": r"\bMSK\b|Kafka",
    "Athena": r"Athena",
    "Glue": r"\bGlue\b",
    "EMR": r"\bEMR\b",
    "Lake Formation": r"Lake Formation",
    "QuickSight": r"QuickSight",
    "OpenSearch": r"OpenSearch|Elasticsearch",
    "DMS": r"\bDMS\b|Database Migration Service|\bSCT\b|Schema Conversion",
    "Application Migration Service": r"Application Migration Service|\bMGN\b",
    "Elastic Disaster Recovery": r"Elastic Disaster Recovery|\bDRS\b",
    "AWS Backup": r"AWS Backup",
    "CloudWatch": r"CloudWatch(?! Events)",
    "CloudTrail": r"CloudTrail",
    "Config": r"\bAWS Config\b|\bConfig\b(?! Rules? de)",
    "X-Ray": r"X-Ray",
    "Trusted Advisor": r"Trusted Advisor",
    "Cost Explorer": r"Cost Explorer",
    "Budgets": r"\bBudgets\b",
    "Compute Optimizer": r"Compute Optimizer",
    "Cost and Usage Report": r"Cost and Usage Report|\bCUR\b",
    "CloudFormation": r"CloudFormation",
    "Outposts": r"Outposts?",
    "Local Zones": r"Local Zones?",
    "Wavelength": r"Wavelength",
    "SES": r"\bSES\b|Simple Email Service",
    "SageMaker": r"SageMaker",
    "Rekognition": r"Rekognition",
    "Textract": r"Textract",
    "Comprehend": r"Comprehend",
    "Transcribe": r"Transcribe",
    "Translate": r"Amazon Translate",
    "Polly": r"\bPolly\b",
    "Lex": r"Amazon Lex\b",
    "Kendra": r"Kendra",
    "Personalize": r"Personalize",
    "Forecast": r"Amazon Forecast",
    "Fraud Detector": r"Fraud Detector",
    "Lookout for Vision": r"Lookout for Vision",
    "Augmented AI": r"Augmented AI|\bA2I\b",
    "AppFlow": r"AppFlow",
    "Service Catalog": r"Service Catalog",
}
MOTIFS = {nom: re.compile(motif) for nom, motif in SERVICES.items()}

# Service de secours si aucun mot-clé n'est trouvé.
PAR_SUJET = {
    "kms": "KMS", "iam": "IAM", "dynamodb": "DynamoDB", "s3": "S3", "s3-avance": "S3",
    "ebs": "EBS", "route53": "Route 53", "elasticache": "ElastiCache", "cognito": "Cognito",
    "secrets": "Secrets Manager", "kinesis": "Kinesis", "storage-gateway": "Storage Gateway",
    "organizations": "Organizations", "ec2": "EC2", "ec2-achat": "EC2", "rds-aurora": "RDS",
    "serverless": "Lambda", "elb-asg": "ELB", "cloudfront-ga": "CloudFront", "efs-fsx": "EFS",
    "analytique": "Athena", "decouplage": "SQS", "monitoring": "CloudWatch", "vpc-connectivite": "VPC",
    "vpc-securite": "VPC", "conteneurs": "ECS", "hybride": "Direct Connect", "couts": "Cost Explorer",
    "backup-dr": "AWS Backup", "waf-shield": "WAF", "detection": "GuardDuty", "migration": "DMS",
}


def trouver(texte):
    """Services cités dans le texte, du plus cité au moins cité."""
    compte = {nom: len(m.findall(texte)) for nom, m in MOTIFS.items()}
    return sorted((n for n, c in compte.items() if c), key=lambda n: -compte[n])


def services_de(q):
    bonnes = " ".join(q["choix"][b] + " " + q["explications"][b] for b in q["bonnes"])
    contexte = " ".join([q["scenario"], q["question"]])
    liste = trouver(bonnes)
    liste += [s for s in trouver(contexte) if s not in liste]
    if not liste:
        liste = [PAR_SUJET.get(q["sujet"], "EC2")]
    return liste[:MAX_SERVICES]


def main():
    forcer = "--forcer" in sys.argv
    total = modifiees = 0
    for chemin in sorted(DOSSIER.glob("lot-*.json")):
        texte = chemin.read_text(encoding="utf-8")
        questions = json.loads(texte)
        # « "sujet": "x", » suivi d'un saut de ligne (format éclaté) ou d'un espace (format compact)
        lignes_sujet = list(re.finditer(r'^([ \t]*)(?:"[^"\n]*": [^,\n]*, )*"sujet": "[^"]*",(\n| )', texte, re.M))
        if len(lignes_sujet) != len(questions):
            print(f"⚠ {chemin.name} : format inattendu, ignoré")
            continue
        morceaux, pos = [], 0
        for q, m in zip(questions, lignes_sujet):
            total += 1
            if "services" in q and not forcer:
                continue
            modifiees += 1
            valeur = json.dumps(services_de(q), ensure_ascii=False)
            compact = m.group(2) == " "
            ligne = f'"services": {valeur}, ' if compact else f'{m.group(1)}"services": {valeur},\n'
            morceaux.append(texte[pos:m.end()])
            pos = m.end()
            # en mode --forcer, retire l'ancien champ « services » qui suit
            motif = r'"services": \[[^\]]*\], ' if compact else r'[ \t]*"services": \[[^\]]*\],\n'
            ancienne = re.match(motif, texte[pos:])
            if ancienne:
                pos += ancienne.end()
            morceaux.append(ligne)
        morceaux.append(texte[pos:])
        nouveau = "".join(morceaux)
        if nouveau != texte:
            json.loads(nouveau)  # garde-fou : le JSON doit rester valide
            chemin.write_text(nouveau, encoding="utf-8")
    print(f"{modifiees} question(s) taguée(s) sur {total}.")


if __name__ == "__main__":
    main()
