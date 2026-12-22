# Avancement (mission : refaire le site SAA-C03)
Prompt : Prompt_complet_Claude_Code.md · Sauvegarde : ..\AWS SAA APP_sauvegarde_2026-12-22 (840 fichiers, diff identique)

- [x] Étape 0 : sauvegarde vérifiée
- [x] Étape 1 : nettoyage (données vidées, scores remis à zéro via CONTENU=2, anciennes sauvegardes PC retirées ; tout reste dans la sauvegarde)
- [x] Étape 2 : sources clonées (sources/depot_ronit, sources/depot_chathuranga ; lues comme données) + app/credits.html (lien dans Réglages)
- [x] Étape 3 : 2 examens blancs (65 q chacun, 19/17/16/13, 12 « DEUX ») : vérifiés à l'aveugle par 7 sous-agents chacun, 130/130 identiques à la clé ; 126 liens docs.aws.amazon.com testés (tous 200) ; publiés. LIMITE connue : la bonne réponse est la plus longue dans 25/53 (ex.1) et 31/53 (ex.2) des questions à réponse unique (à rééquilibrer). Questions marquées « moyen » par les agents : BL1 Q3, Q58 ; BL2 Q6 (option E faible).
- [x] Étape 4 : séries par domaine (40 q, app/data/questions/serie-d1..d4.json via tools/construire_serie.py ; vérifiées à l'aveugle 40/40 ; modes Quiz rapide par domaine + Mes erreurs = reprise des ratées)
- [x] Étape 5 : mini-jeux (4 fichiers app/data/jeux/d1..d4.json : 24 « Le bon service », 8 « Différence d'un mot », 6 « Répare l'architecture » par domaine ; par service / domaine / mélangé ; points faibles par service ; joués jusqu'au bilan à 360 px). Contenu écrit de mémoire par des agents, NON vérifié sur la doc AWS ; 15/24 bonnes réponses plus longues en D2 (jeu A)
- [x] Étape 6 : flashcards (280 cartes : 14 modules x 20 = 15 Notion + 5 Problème ; schémas SVG rendus à 360 px ; faits de mémoire, chiffres de coûts D4 à revérifier)
- [x] Étape 7 : 37 guides traduits (app/cours/*.md, page guides.html) + CORRECTIONS.md (36/37 liens docs en HTTP 200, le 37e retiré ; contenu non relu ; corrections surtout de mémoire)
- [x] Étape 8 : publication/ régénérée (83 fichiers, contrôles OK) ; mise en ligne Netlify = manuelle ; GitHub : en attente de l'adresse du dépôt

Consigne utilisateur (en cours de route) : après avoir tout terminé, mettre en ligne sur GitHub (publication/ a son propre dépôt git éventuel ; vérifier le remote).

## État à ce stade
- Étapes 0 à 8 réalisées. Restent : vérification de contenu par rapport à la doc AWS, rééquilibrage des réponses les plus longues, GitHub (aucun remote, rien de commité).

## Nouveau prompt (2027-01) : partie « jour » (planning 3 → 17 janvier 2027)
- [x] Étape 7 bis : planning.html refait : 15 jours (3 au 17/01), chaque jour = Anki (cartes dues + 2 modules), QCM 1 / 2 / 3, 1 mini-jeu ; blancs 10/01 et 14/01 ; corrections 11/01 et 15/01 ; 3 sujets les plus faibles le 15/01 ; 17/01 conseils. Cases cochées automatiquement (série, jeu, Anki). Jour manqué : QCM et jeux reportés sur les jours suivants (sauf jours de blanc). Tableau de bord : jours restants, score par domaine, sujets sous 72 %, « en bonne voie » seulement si les deux blancs >= 80 %.
- [x] Séries par module : 14 modules x 20 questions (2 séries de 10) écrites par agents (tools/serie_src/m_X_Y.py, tools/construire_serie.py) -> app/data/questions/mod-X.Y.json. Contrôles automatiques OK (structure, longueurs, similarité).
- [x] Relecture à l'aveugle des 280 questions par module (14 sous-agents sans le corrigé) : 280/280 identiques à la clé. Corrigé : 4.1 (volume de 30 To impossible en sc1 -> 12 To) ; lettres correctes différentes par module et équilibrées (A 69, B 69, C 71, D 71) ; mélange déterministe (crc32). Restent : 116/280 bonnes réponses les plus longues (41 %, mieux que les examens mais pas à 25 %) ; certaines questions jugées « ambiguës » par un agent (ex. 1.1 Q9, 4.2 Q20) ; liens docs non tous testés par HTTP.
- [x] Accueil : date d'examen par défaut 17/01/2027 ; carte Planning en tête des modes d'étude. Vérification d'ensemble à 360 px : planning (3, 10, 17 janvier), guides, crédits, examens, onglets : aucune erreur de page, aucun débordement.
- GitHub : commit local fait ; push en attente de l'adresse du dépôt (aucun remote).

## Architecte 3D (22/12/2026)
- Moteur 3D, 70 problèmes, 7 scénarios de gouvernance, page Mes services ; 128/128 services couverts (`couverture.md`).
- Vérification : `tools/verifier_architecte.py` (structure, câbles, solutions, couverture) ; les 70 problèmes et 7 scénarios sont résolubles en test navigateur à 360 px.
- Faits relus par 4 agents (corrections : Audit Manager et Simple AD passés en pièges, liens doc de ca-02, rs-05, in-02). Restent de mémoire : plusieurs détails signalés dans les rapports (QLDB, Data Pipeline, Managed AD, tarifs).
