# Prompt Claude Code – Site QCM AWS SAA-C03 (style examen, mobile, réseau local)

> Mode d'emploi :
> 1. Crée un dossier, par exemple `D:\qcm-saa\`, et un sous-dossier `sources\`.
> 2. Mets dans `sources\` : le Study Guide Tutorials Dojo, les deux aide-mémoire Whizlabs (FR et EN), les Complete Notes et les slides CloudOps.
>    ⚠️ Ne mets PAS le PDF « SAA-C03 Exam » (les questions d'examen réelles). Voir la note en bas.
> 3. Ouvre un terminal dans `D:\qcm-saa\`, lance `claude`, puis colle tout le bloc ci-dessous.

---

```text
Tu vas construire une application web de QCM pour préparer la certification AWS Certified Solutions Architect – Associate (SAA-C03), en français, utilisable sur smartphone et servie sur mon réseau local.

## Contexte
- Je suis francophone, j'ai du mal avec l'anglais. Tout le texte est en français, mais on garde les noms de services AWS en anglais (S3, VPC, Aurora…) et les mots-clés d'examen entre parenthèses quand c'est utile, par exemple « le MOINS de charge opérationnelle (LEAST operational overhead) ».
- Je révise sur mon téléphone, la nuit : thème sombre, gros boutons, lecture confortable.
- Les sources sont dans ./sources (PDF). Lis-les avec pdftotext (ou une bibliothèque Python) pour vérifier les faits techniques. Ne copie aucune phrase des sources et aucune question existante : toutes les questions doivent être ORIGINALES, rédigées par toi.

## 1. Banque de questions (le plus important)

### Style examen obligatoire
Chaque question ressemble à une vraie question SAA-C03 :
- Un SCÉNARIO de 3 à 6 phrases : une entreprise, une situation, des contraintes chiffrées (volumes, RPO/RTO, budget, trafic, conformité…).
- Une exigence finale avec un critère d'arbitrage, par exemple : « Quelle solution répond à ces exigences avec le MOINS de charge opérationnelle ? », « … de la façon la PLUS rentable ? », « … avec la latence la plus faible ? ».
- Des distracteurs plausibles : des solutions qui marchent techniquement, mais qui violent une contrainte (trop chères, trop de gestion, mauvaise région, pas assez disponibles…).
- Deux types de questions :
  - « unique » : 4 choix (A à D), 1 seule bonne réponse. Environ 80 % des questions.
  - « multiple » : 5 choix (A à E), l'énoncé dit « (Choisissez DEUX réponses.) » ou « (Choisissez TROIS réponses.) ». Environ 20 % des questions.
- Varie la position de la bonne réponse : répartition à peu près égale entre A, B, C, D (et E).

### NIVEAU EXAMEN RÉEL (règle n°1, non négociable)
Le but est de RÉUSSIR l'examen : les questions doivent être aussi difficiles que le vrai SAA-C03, voire un peu plus. Des questions de définition (« Quel service fait X ? ») sont INTERDITES.
Chaque question doit respecter au moins 4 de ces règles :
- Au moins DEUX réponses techniquement possibles : seule la contrainte d'arbitrage (coût, charge opérationnelle, latence, RPO/RTO, sécurité) les départage.
- Au moins deux contraintes à croiser, par exemple : « données chiffrées avec des clés gérées par l'entreprise » ET « le moins de charge opérationnelle ».
- Des réponses qui combinent plusieurs services (« Configurer X avec Y, puis Z »), comme dans le vrai examen, et pas seulement des noms de services seuls.
- Des distracteurs du type « presque bon » : bon service, mais mauvaise option (par exemple SSE-S3 au lieu de SSE-KMS, Multi-AZ au lieu d'un réplica en lecture, endpoint interface au lieu d'un endpoint passerelle, Object Lock en mode gouvernance au lieu du mode conformité).
- Des pièges classiques de l'examen : un service global ou régional, une limite chiffrée (15 minutes pour Lambda, 5 Go pour un PUT S3, 7 placements spread par zone…), une contrainte « sans modifier le code de l'application » ou « en minimisant les changements ».
- Des réponses de longueur comparable : la bonne réponse ne doit pas être la plus longue ou la plus détaillée.
Répartition de la difficulté : 20 % de niveau 1, 50 % de niveau 2 (niveau de l'examen), 30 % de niveau 3 (plus dur que l'examen).

### Calibrage
- Avant d'écrire, lis les exemples de questions d'entraînement du Study Guide de Tutorials Dojo (section « Sample SAA-C03 Practice Test Questions ») pour calibrer la longueur, le ton et la difficulté. Ne les copie pas : sers-t'en seulement comme modèle de niveau.
- Après chaque lot, fais une RELECTURE CRITIQUE comme un examinateur AWS. Pour chaque question, demande-toi : « Un candidat qui connaît seulement les définitions peut-il trouver la réponse facilement ? Une réponse est-elle éliminable sans réfléchir ? ». Si oui, réécris la question pour la rendre plus difficile.
- Vérifie qu'il n'existe qu'une seule bonne réponse défendable (ou exactement N pour une question « multiple »). Si deux réponses peuvent se défendre, ajoute une contrainte au scénario.

### Explications (comme Pocket Prep)
Pour CHAQUE choix, une explication de 1 à 3 phrases :
- Pour une bonne réponse : pourquoi elle répond à TOUTES les contraintes du scénario.
- Pour une mauvaise réponse : quelle contrainte précise elle ne respecte pas.
Ajoute aussi un champ « astuce » : le mot-clé du scénario qui donnait la réponse, par exemple « "aucune gestion de serveur" → penser serverless : Fargate ou Lambda ».

### Répartition selon les domaines officiels SAA-C03
- Domaine 1 – Concevoir des architectures sécurisées : 30 %
- Domaine 2 – Concevoir des architectures résilientes : 26 %
- Domaine 3 – Concevoir des architectures performantes : 24 %
- Domaine 4 – Concevoir des architectures optimisées en coûts : 20 %
Couvre tous les services clés : IAM, Organizations/SCP, KMS, Secrets Manager, WAF, Shield, Cognito, VPC (SG, NACL, endpoints, NAT, peering, Transit Gateway, VPN, Direct Connect), S3 (classes, cycle de vie, réplication, Object Lock), EBS, EFS, FSx, RDS, Aurora, DynamoDB, ElastiCache, ELB, Auto Scaling, Route 53, CloudFront, Global Accelerator, SQS, SNS, EventBridge, Step Functions, Lambda, API Gateway, ECS, EKS, Fargate, Kinesis, Athena, Glue, Redshift, AWS Backup, stratégies de reprise après sinistre, DMS, Snow Family, DataSync, Storage Gateway, Transfer Family, options d'achat EC2, Savings Plans, Cost Explorer, Budgets, Compute Optimizer, CloudWatch, CloudTrail, Config, GuardDuty, Macie, Inspector.

### Format de données
Un fichier par lot : data/questions/lot-001.json, lot-002.json… Chaque fichier contient un tableau JSON d'objets :
{
  "id": "D1-0001",
  "domaine": 1,
  "sujet": "kms",               // clé d'un mini-cours (voir section 3)
  "difficulte": 2,              // 1 = facile, 2 = moyen, 3 = difficile
  "type": "unique",             // ou "multiple"
  "nbReponses": 1,              // 2 ou 3 si type = multiple
  "scenario": "Une entreprise …",
  "question": "Quelle solution … avec le MOINS de charge opérationnelle ?",
  "choix": ["…", "…", "…", "…"],
  "bonnes": [1],                // index des bonnes réponses (0 = A)
  "explications": ["…", "…", "…", "…"],
  "astuce": "…"
}

### Méthode de génération (pour garder la qualité)
- Génère par lots de 25 questions, un lot à la fois, d'un seul domaine.
- Après chaque lot, lance le script de validation (section 4) et corrige les erreurs avant de passer au lot suivant.
- Vérifie chaque fait technique en cherchant le service dans les sources avec pdftotext et grep. En cas de doute, choisis une autre question plutôt que d'inventer.
- Objectif de cette session : 200 questions (8 lots). Je demanderai ensuite d'autres lots jusqu'à 1 000. Ne recrée jamais une question qui existe déjà (vérifie les doublons de scénario).

## 2. Application web (dossier ./app)

### Technique
- HTML, CSS et JavaScript « vanilla », sans framework ni étape de build. Fichiers : app/index.html, app/style.css, app/app.js, et les données dans app/data/.
- L'application charge un index (app/data/index.json qui liste les lots) puis tous les lots avec fetch.
- Toute la progression est enregistrée dans localStorage, avec un try/catch.
- PWA simple : manifest.json et icône, pour que je puisse « Ajouter à l'écran d'accueil » sur mon téléphone.

### Design (inspiré de Pocket Prep)
- Thème sombre : fond #0f1a24, cartes #182633, bordures #2a3a48, texte #e8eef3, texte secondaire #8fa3b5.
- Accent orange #ffb454 (boutons principaux), vert #3ddc97 (bonne réponse), rouge #ff6b7a (mauvaise réponse).
- Police Inter (Google Fonts), texte de 16 px minimum, zones tactiles de 48 px minimum, coins arrondis à 12 px.
- Pensé d'abord pour un écran de 390 px de large, avec la zone sûre de l'iPhone (env(safe-area-inset-*)).
- Barre de navigation en bas : Étude, Stats, Cours.

### Écran d'accueil (Étude)
- Salutation selon l'heure (Bonjour, Bon après-midi, Bonsoir) et le compte à rebours avant l'examen (date réglable dans les réglages, par défaut le 15 décembre 2026).
- Deux cartes : taux de réussite global, et série de jours d'étude consécutifs.
- Une barre de progression par domaine (% de réussite).
- La liste des modes ci-dessous.

### Modes
1. Question du jour : une question différente chaque jour.
2. Quiz rapide : je choisis la TAILLE DE LA SÉRIE parmi 5, 10, 15 ou 20 questions (gros boutons), puis le domaine (Tous, D1, D2, D3, D4) et la difficulté (Toutes, 1, 2, 3).
3. Domaine le plus faible : une série (5, 10, 15 ou 20) prise dans le domaine où mon taux de réussite est le plus bas.
4. Mes erreurs : une série (5, 10, 15 ou 20) prise parmi les questions ratées. Une question sort de la liste quand je la réussis 2 fois de suite.
5. Questions marquées : les questions que j'ai marquées d'un drapeau.
6. Examen blanc : 65 questions respectant la répartition des domaines, minuteur de 130 minutes, sans correction pendant l'examen, navigation libre et drapeau « à revoir », bouton « Terminer ». Résultat : score estimé sur 1 000 (seuil de réussite 720), détail par domaine, puis revue complète avec toutes les explications. Indique que le score est une estimation (le vrai barème d'AWS est pondéré).

### Écran question (mode entraînement)
- En haut : barre de progression segmentée (un segment par question, vert ou rouge une fois répondu), bouton fermer, « Question 3 / 10 », pastille du domaine.
- Le scénario, puis la question en gras.
- Les choix sous forme de cartes. Pour une question « multiple », afficher « Choisissez DEUX réponses » et un bouton Valider, actif seulement quand le bon nombre de cases est coché.
- Après la réponse : bonne réponse en vert avec ✓, mon erreur en rouge avec ✗, et l'explication affichée SOUS CHAQUE choix. Puis l'astuce dans un encadré, et un lien « Mini-cours : <sujet> ».
- En bas : précédente, drapeau, suivante.
- Fin de série : score, temps passé, liste des questions ratées avec un lien vers leur mini-cours, boutons « Refaire mes erreurs » et « Nouvelle série ».

### Stats
- Nombre total de questions répondues, taux de réussite global et par domaine (barres), historique des examens blancs, et les 5 sujets les plus ratés.
- Bouton « Réinitialiser ma progression », avec une confirmation dans la page (pas d'alert()).

### Cours (mini-cours)
- Un mini-cours par sujet (environ 30 sujets) : 5 à 8 points essentiels, et 2 à 4 « pièges d'examen ».
- En haut : « Mes sujets à revoir », triés selon mon nombre d'erreurs.
- Données dans app/data/cours.json : { "kms": { "titre": "…", "points": [...], "pieges": [...] }, … }. Chaque « sujet » utilisé dans les questions doit exister ici.

## 3. Mini-cours
Rédige app/data/cours.json en français, à partir des sources (reformulé, pas copié), avec un sujet pour chaque valeur du champ « sujet » des questions.

## 4. Validation
Crée tools/valider.py, qui vérifie :
- le JSON est valide, et les id sont uniques ;
- « unique » a 4 choix, 4 explications et 1 bonne réponse ;
- « multiple » a 5 choix, 5 explications, et autant de bonnes réponses que nbReponses ;
- chaque sujet existe dans cours.json, et aucun scénario n'est en double ;
- il affiche la répartition par domaine, par type, par difficulté et par position de la bonne réponse.
Lance-le après chaque lot.

## 5. Serveur sur le réseau local
Crée lancer.bat (Windows), qui :
- affiche l'adresse IPv4 locale du PC (ipconfig) ;
- lance `python -m http.server 8080 --bind 0.0.0.0 --directory app` ;
- affiche : « Sur ton téléphone (même Wi-Fi), ouvre : http://<IP-du-PC>:8080 ».
Dans un README.md, explique en français :
- comment autoriser le port 8080 dans le pare-feu Windows, avec la commande PowerShell en administrateur : New-NetFirewallRule -DisplayName "QCM SAA" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private ;
- que le Wi-Fi doit être réglé sur « Réseau privé » dans Windows ;
- comment ajouter le site à l'écran d'accueil sur iPhone et sur Android ;
- comment générer de nouveaux lots plus tard (la phrase exacte à me redire).

## Ordre de travail
1. Lis rapidement les sources et propose-moi la liste des ~30 sujets de mini-cours.
2. Construis l'application avec 10 questions d'exemple au NIVEAU EXAMEN, puis lance le serveur pour que je teste sur mon téléphone. Je validerai d'abord le niveau de difficulté.
3. Après ma validation, génère les 8 lots (200 questions) et cours.json, en lançant la validation à chaque lot.
4. Termine par le README et un résumé : nombre de questions par domaine, et comment lancer le site.
```

---

## Pour ajouter des questions plus tard

Dans le même dossier, relance `claude` et écris :

```text
Génère 4 nouveaux lots de 25 questions style examen (lot suivant le dernier existant), en respectant la répartition des domaines, sans doublon de scénario, puis lance tools/valider.py et mets à jour app/data/index.json.
```

## Note sur le PDF « SAA-C03 Exam »

Ce PDF contient de vraies questions d'examen recopiées (« dumps »). Il ne faut pas les reprendre ni les traduire dans ton site :
- c'est contraire à l'accord de confidentialité de la certification AWS, et AWS peut retirer une certification pour ça ;
- les réponses « vérifiées » de ces sites sont souvent fausses ;
- tu apprends mieux avec des questions originales qui t'obligent à raisonner.

Les autres PDF (guides, aide-mémoire, notes) servent uniquement à vérifier les faits techniques.
