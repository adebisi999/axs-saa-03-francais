# QCM AWS SAA-C03

Application de révision pour la certification **AWS Certified Solutions Architect – Associate (SAA-C03)**, en français, pensée pour le téléphone (thème sombre), servie depuis ton PC sur ton Wi-Fi.

- **523 questions originales**, style examen : scénario, contraintes, distracteurs « presque bons », explication pour chaque choix, astuce.
- Répartition officielle : D1 Sécurité 30 % · D2 Résilience 25 % · D3 Performance 25 % · D4 Coûts 20 %.
- Modes : question du jour, quiz rapide (5 à 20 questions), domaine le plus faible, mes erreurs, questions marquées, examen blanc (65 questions, 130 minutes, score estimé sur 1 000).
- **Cours** (carte en tête de l'accueil, ou onglet Cours) : une leçon courte par section (notions clés, schéma, pièges, sources), puis un quiz de 10 questions. 70 % ou plus débloque la section suivante du domaine. 32 sections : Sécurité (7), Résilience (8), Performance (13), Coûts (4).
- 32 fiches express (points essentiels + pièges d'examen), statistiques par domaine et par sujet.
- Bilan de fin de série : score par domaine et par service AWS, « Points forts » (≥ 80 %), « À revoir » (< 60 %, au moins 2 questions), questions ratées avec explication, évolution par domaine sur les 10 dernières sessions, bouton « Réviser mes points faibles ».

## Jeux (onglet « Jeux »)

Trois jeux sur les 4 domaines : « Le bon service » (40 cartes par domaine, 15 s), « Mot-clé éclair » (15 par domaine, version courte ou longue) et « Construis l'architecture » (5 scénarios par domaine). Répétition espacée J+1, J+3, J+7 ; la progression suit l'export et l'import.

Les cartes se modifient dans `tools/jeux_src/`, puis :

```powershell
python tools/construire_jeux.py
python tools/verifier_jeux.py
```

## Flashcards (onglet « Cartes »)

789 cartes sur les 4 domaines, en 5 types (besoin → service, que se passe-t-il si, différence entre services, trace le chemin, faits à trous). Répétition espacée façon Anki : après la réponse, « À revoir », « Difficile », « Correct » ou « Facile » fixe la prochaine révision. Clavier : Espace pour la réponse, 1 à 4 pour noter. Nombre de nouvelles cartes par jour réglable (100 par défaut). La progression suit l'export et l'import ; une progression exportée depuis l'ancien fichier `flashcards.html` s'importe dans l'onglet. Les cartes sont dans `app/data/flashcards.json`.

## Lancer le site

1. Double-clique sur **`lancer.bat`**.
2. La fenêtre affiche l'adresse à ouvrir sur ton téléphone, par exemple `http://192.168.1.112:8081`.
   Si plusieurs adresses apparaissent (cartes réseau VMware ou VirtualBox), prends celle du Wi-Fi, souvent en `192.168.1.x`.
3. Sur ton téléphone, connecté au **même Wi-Fi**, ouvre cette adresse.
4. Pour arrêter le serveur, ferme la fenêtre noire.

Il faut que Python soit installé sur le PC (c'est déjà le cas).

## Autoriser le port 8081 dans le pare-feu Windows (une seule fois)

Ouvre **PowerShell en administrateur** (clic droit sur le menu Démarrer → « Terminal (administrateur) »), puis colle :

```powershell
New-NetFirewallRule -DisplayName "QCM SAA" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
```

Le Wi-Fi doit être réglé sur **« Réseau privé »** dans Windows :
Paramètres → Réseau et Internet → Wi-Fi → (ton réseau) → Type de profil réseau → **Privé**.
Sur un réseau « Public », le téléphone ne pourra pas joindre le PC.

## Ajouter le site à l'écran d'accueil

**iPhone (Safari)** : ouvre l'adresse → bouton **Partager** (carré avec une flèche) → **« Sur l'écran d'accueil »** → Ajouter.

**Android (Chrome)** : ouvre l'adresse → menu **⋮** → **« Ajouter à l'écran d'accueil »** (ou « Installer l'application »).

L'icône lance le site en plein écran.

## Mode hors ligne

Le site garde une copie de lui-même dans le téléphone (service worker) : ouvre-le **une fois avec Internet**, puis il fonctionne **sans réseau** (métro, avion…). En ligne, il récupère toujours la dernière version.

- Ça marche avec l'adresse **Netlify** (https) et sur le PC avec `http://localhost:8081`.
- Avec l'adresse du Wi-Fi (`http://192.168.x.x:8081`), le navigateur refuse le mode hors ligne (il exige https) : le PC doit alors être allumé avec `lancer.bat` ouvert.
- **iPhone** : l'icône de l'écran d'accueil a sa propre mémoire, séparée de Safari. Après l'ajout, ouvre-la une fois avec Internet. Ta progression faite dans Safari n'y est pas : passe-la avec l'export et l'import.

## Ta progression

Elle est enregistrée **dans le navigateur du téléphone** (localStorage) : réponses, erreurs, drapeaux, série de jours, examens blancs et historique des 100 dernières séries.
Si tu changes de téléphone, de navigateur ou si tu effaces les données du site, tu repars de zéro.
Le bouton « Réinitialiser ma progression » se trouve dans l'onglet **Stats**.

**Synchro en ligne (iPhone, tablette)** : dans le bloc Sauvegarde (onglets Cartes, Jeux, Stats), « Activer » crée un code secret ; entre ce code sur l'autre appareil (« J'ai déjà un code »). Ensuite la progression part toute seule en ligne chaque minute s'il y a du nouveau, et à chaque retour dans l'app ; les progressions des appareils sont fusionnées (la version la plus récente de chaque carte ou question gagne, rien n'est écrasé). Garde le code quelque part : il permet de tout retrouver sur un appareil vidé. La synchro passe par une fonction Netlify (`netlify/functions/progression.mjs`, stockage Netlify Blobs, une copie par jour gardée 60 jours) : il faut donc publier avec **`publier-netlify.bat`** et non plus en glissant le dossier (le glisser-déposer ne publie pas les fonctions). La première fois, le script ouvre la connexion à ton compte Netlify et te demande de choisir ton site.

**Sauvegarde automatique sur le PC** : quand le site est ouvert depuis `lancer.bat` (sur le PC ou le téléphone en Wi-Fi), chaque réponse et chaque flashcard notée est aussi enregistrée dans le dossier `sauvegardes/` du PC, avec une copie par jour dans `sauvegardes/historique/` (60 jours gardés). Si le navigateur perd sa progression (données effacées, nouvelle adresse), le site la restaure tout seul au chargement suivant. La restauration n'a lieu que si le navigateur est vide : elle n'écrase jamais une progression existante. Sur l'adresse Netlify, il n'y a pas de sauvegarde automatique : utilise Exporter / Importer. Le dossier `sauvegardes/` n'est ni publié ni versionné.

## Générer de nouvelles questions plus tard

Ouvre un terminal dans ce dossier, lance `claude`, puis écris exactement :

```text
Génère 4 nouveaux lots de 25 questions style examen (lot suivant le dernier existant), en respectant la répartition des domaines et les règles « NIVEAU EXAMEN RÉEL » et « Calibrage » du cahier des charges, sans doublon de scénario, puis lance tools/taguer_services.py, tools/valider.py et mets à jour app/data/index.json.
```

Chaque question porte un champ `services` (liste de services AWS). `python tools	aguer_services.py` le remplit automatiquement pour les questions qui ne l'ont pas encore ; tu peux ensuite le corriger à la main.

Pour vérifier la banque de questions à tout moment :

```powershell
python tools\valider.py
```

Le validateur contrôle la structure, les doublons, les sujets de cours, l'équilibre des longueurs des réponses, et affiche les répartitions (domaine, type, difficulté, position de la bonne réponse).

## Organisation des fichiers

```text
app/                    le site (HTML, CSS, JavaScript, sans build)
  index.html, style.css, app.js, manifest.json, icons/
  data/index.json       liste des lots chargés
  data/questions/       lot-000.json … lot-022.json
  data/cours.json       les 32 fiches express
  data/cours/index.json liste des fichiers de cours chargés
  data/cours/*.json     leçons par domaine : securite, resilience, performance, couts (modifiables à la main)
tools/serveur.py        serveur local lancé par lancer.bat (évite les anciennes versions en cache)
tools/valider.py        validation de la banque de questions
tools/taguer_services.py ajoute le champ « services » aux questions
tools/ajouter_domain.py  ajoute le champ « domain » (nom du domaine) aux questions
tools/extraire_texte.py extraction du texte des PDF de ./sources
sources/                tes PDF (servent seulement à vérifier les faits)
lancer.bat              lance le serveur local
```

## Important

- Toutes les questions sont **originales** : aucune n'est copiée d'un PDF ou d'un « dump » d'examen.
- Le score de l'examen blanc est une **estimation** : le vrai barème d'AWS est pondéré et n'est pas publié. Vise au moins 80 % de bonnes réponses pour avoir de la marge.

## Leçons liées aux questions (nouveau format)

Chaque leçon a son texte source dans `tools/lecons_src/` (format décrit en tête de `tools/construire_lecons.py`).
Après une modification :

```powershell
python tools\construire_lecons.py
python toolserifier_lecons.py
```

Un domaine qui a ses nouvelles leçons n'utilise ses anciennes questions que pour l'examen blanc.
