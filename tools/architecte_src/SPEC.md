# Spécification : problèmes « Architecte 3D » (SAA-C03)

Tu écris des problèmes d'architecture AWS jouables : un utilisateur énonce un besoin, le joueur place des services sur un plan 3D, les paquets circulent ou bloquent, chaque erreur est expliquée.
Les textes sont en **français**, noms de services AWS en anglais (officiels). Problèmes **inventés** (pas de question d'examen ni de dump copié).

## Fichiers à connaître
- `app/data/architecte/services.json` : catalogue officiel (128 services). Utilise les `id` exacts (ex. `amazon-s3`, `aws-lambda`, `elastic-load-balancing`, `amazon-ec2-auto-scaling`). Externes autorisés pour les nœuds fixes : `utilisateurs`, `internet`, `datacenter`, `appareils`, `application`.
- `tools/verifier_architecte.py` : le validateur. **Lance-le** (`python tools/verifier_architecte.py`) ; il ne doit rapporter AUCUNE ERREUR pour ton fichier (les « services manquants » globaux sont normaux : d'autres agents couvrent le reste).
- `app/data/architecte/p-base.json` : exemple complet (problème d2-01). Lis-le d'abord.

## Format d'un problème (objet JSON, ton fichier est un tableau)
```
id            "<préfixe>-NN" unique
domaine       1 sécurité · 2 résilience · 3 performance · 4 coûts
tache         "1.1".."4.4" (tâche du guide d'examen)
titre, histoire (1-2 phrases, entre « ... », voix d'un client), contraintes (2 à 5 chaînes, mesurables)
variantes     {id: {nom, parent: <id catalogue>, glyphe?}} : options de palette qui sont des variantes d'un service
              (ex. "alb","nlb","rds-multi","s3-glacier-deep","gateway-endpoint"). Le parent sert à la couverture.
zones         [{id, nom, type: region|vpc|az|subnet|externe|compte, parent?, x, z, w, d}]   (rectangles posés sur le plan, x∈[-6,6], z∈[-1,14])
noeuds        [{id, x, z, zone, service}]  = nœud FIXE (service du catalogue ou externe)
              [{id, nom, x, z, zone, accepte:[ids de palette]}] = EMPLACEMENT « ? » à remplir (2 à 7 par problème)
liens         [[idA, idB], ...] câbles dessinés
flux          [{nom, chemin:[ids de nœuds]}] chaque saut doit être un lien ; chaque emplacement doit être sur au moins un flux
palette       ids (catalogue ou variantes), 6 à 10 : bonnes réponses + pièges
pieges        {id: "explication"} pour chaque option de palette qui n'est pas une bonne réponse (≥ 25 caractères,
              dire POURQUOI ça ne convient pas ici ET à quoi sert vraiment ce service)
victoire      1-2 phrases : pourquoi cette architecture est la bonne
doc           URL docs.aws.amazon.com d'une page que tu as RÉELLEMENT ouverte et qui confirme la solution
panne         (optionnel, si pertinent) {zone: id d'une zone az|region, texte: ce qui se passe, flux: [chemins survivants]}
              les nœuds de la zone en panne (et ses enfants) sont grisés ; les flux survivants ne doivent pas les traverser.
```
Règles de mise en page : nœuds à ≥ 1,5 d'écart, à l'intérieur du rectangle de leur zone ; flux de haut en bas (z croissant) : utilisateurs à z≈0, données à z grand. Les zones imbriquées (region > vpc > az > subnet) doivent être contenues dans leur parent.

## Qualité exigée
- **Pièges = services proches** que l'examen confond (ex. NLB/ALB, SQS/SNS/EventBridge, Kinesis Streams/Firehose, EFS/FSx/EBS, Shield/WAF/GuardDuty, Secrets Manager/Parameter Store, Gateway/Interface endpoint…). Un piège doit être plausible, pas absurde.
- Une seule bonne réponse par emplacement quand c'est possible (sinon liste `accepte` de plusieurs équivalents réellement équivalents).
- La solution doit être **exacte selon la documentation AWS actuelle** (vérifie avec WebFetch/WebSearch les points dont tu n'es pas sûr : limites, comportements, prix relatifs). Si un fait reste incertain, n'en fais pas le pivot du problème.
- Services retirés ou en fin de vie (QLDB, Forecast, Elastic Transcoder) : utilise-les surtout comme PIÈGE ou fixe, et dis l'évolution (remplacé par Aurora PostgreSQL / SageMaker Canvas / MediaConvert...) dans l'explication.
- Chaque service de TA liste doit apparaître **au moins une fois comme bonne réponse (ou nœud fixe) ET être mentionné** ; les services clés (ceux marqués ★) au moins 2-3 fois, dans des contextes différents (sécurité, résilience, performance, coûts). Les autres au moins une fois comme bonne réponse, ou comme piège expliqué si ce n'est pas le bon outil.
- Mélange les domaines (1 à 4) et les difficultés ; pas deux problèmes identiques.
- Aucun texte copié (examen, blogs, dumps). Reformule tout.

## Rendu
Écris ton fichier `app/data/architecte/p-<nom>.json` (tableau JSON valide, UTF-8). N'écris AUCUN autre fichier. Ne modifie pas index.json (je m'en charge).
Puis lance `python tools/verifier_architecte.py` : corrige jusqu'à zéro ERREUR concernant tes ids.
Termine en rapportant : nombre de problèmes, liste des services de ta liste couverts, et honnêtement ce que tu n'as PAS pu vérifier dans la doc.
