# Section 8 : CloudFront & Global Accelerator

## L'idée

Voici le problème de physique qu'AWS ne peut pas faire disparaître : **loin = lent**. Votre application vit en us-east-1, votre utilisateur est à Singapour, et chaque requête doit traverser la moitié de la planète : des centaines de millisecondes de latence, des pertes de paquets sur l'Internet public chaotique, des utilisateurs mécontents.

AWS vous offre **deux stratégies opposées** pour combattre la distance, et l'examen adore tester votre capacité à les distinguer :

1. **CloudFront : rapprocher le CONTENU.** Mettre en cache des copies de vos fichiers dans **plus de 700 edge locations** dans le monde. Pensez à une **chaîne de librairies** : au lieu que chaque client prenne l'avion jusqu'à un entrepôt unique, la chaîne place les livres populaires sur les étagères des magasins locaux. Le premier client attend la livraison (cache miss) ; tous les suivants le prennent sur l'étagère (cache hit).
2. **Global Accelerator : accélérer le TRAJET.** Rien n'est mis en cache, rien n'est copié. À la place, le trafic de l'utilisateur **entre dans le backbone privé d'AWS à l'edge location la plus proche** et parcourt le reste du chemin sur la fibre d'AWS — une **autoroute privée** au lieu de l'Internet public congestionné. Même entrepôt, bien meilleure route.

```text
CloudFront :                     Global Accelerator :
Utilisateur → edge (EN CACHE !)  Utilisateur → edge le plus proche → backbone AWS → votre app
              terminé.                  (sur le chemin, pas de cache, chaque paquet)
```

Contenu rapproché vs trajet accéléré. Retenez cela et la plupart des questions se résolvent d'elles-mêmes.

## CloudFront (CDN — Content Delivery Network)

- **Origins** = d'où CloudFront récupère le vrai contenu : **buckets S3, ALB, ou n'importe quel serveur HTTP** (même hors d'AWS).
- **TTL (Time To Live)** = combien de temps un edge conserve une copie en cache. **TTL plus long → moins d'allers-retours vers l'origine → moins de charge sur l'origine** (« réduire la charge sur l'origine » = augmenter le TTL / améliorer le caching).
- **Invalidation** = forcer l'expiration anticipée du contenu en cache (ex. `/*` pour tout). Elle **coûte de l'argent** : la bonne habitude, bon marché, consiste à utiliser des noms de fichiers versionnés (`app-v2.js`).
- **CloudFront accélère aussi le contenu DYNAMIQUE** : même les requêtes non cachables profitent du trajet sur le réseau AWS entre l'edge et l'origine. Ne rejetez pas CloudFront juste parce que le contenu n'est pas statique.

**Verrouiller le bucket : OAC.** Si les utilisateurs peuvent atteindre directement votre bucket S3, ils contournent CloudFront (et votre cache, et votre paywall). **OAC (Origin Access Control)** rend le bucket privé et donne à CloudFront seul le droit de le lire.

**LE piège :** *« le contenu S3 doit être accessible UNIQUEMENT via CloudFront »* → **OAC**. Vous verrez **OAI (Origin Access Identity)** comme distracteur : c'est le mécanisme **historique (legacy)** ; OAC est la réponse moderne.

**Contenu payant/privé :**

| Mécanisme | Portée | Signal |
|---|---|---|
| **Signed URL** | **UN fichier** | « donner à un client l'accès à une seule vidéo/un seul fichier » |
| **Signed Cookies** | **PLUSIEURS fichiers** | « les abonnés peuvent accéder à toute la bibliothèque premium » |

**Geo Restriction** = liste d'autorisation ou de blocage de **pays** entiers à l'edge. Signal : *« accords de licence »*, *« bloquer les utilisateurs du pays X »*.

**LE piège :** *« certificat SSL personnalisé pour une distribution CloudFront »* → le certificat ACM **doit se trouver en us-east-1**, où que se trouve le reste. Un point gratuit à l'examen.

**Field-level encryption** = chiffrer des champs de formulaire sensibles précis (numéro de carte bancaire) **à l'edge**, de sorte que seule votre application finale — pas même votre infrastructure d'origine — puisse les déchiffrer.

## Global Accelerator

- Vous donne **2 adresses IP anycast statiques** : les deux mêmes IP fonctionnent dans le monde entier et **ne changent jamais**. Anycast signifie qu'Internet route automatiquement chaque utilisateur vers l'edge AWS *le plus proche* qui annonce ces IP. **IP statiques = la réponse « whitelisting »** : quand l'équipe pare-feu d'un client exige des IP fixes à autoriser, CloudFront (des milliers d'IP d'edge changeantes) ne peut pas aider ; GA le peut.
- Gère **N'IMPORTE QUEL trafic TCP ou UDP**, pas seulement HTTP. Mots-signaux : **gaming (UDP !), VoIP, IoT, MQTT**.
- **Jamais de caching.** GA est une route, pas un entrepôt.
- **Failover instantané (~30 secondes)** : GA est **dans le chemin de la requête** et vérifie la santé de vos endpoints ; quand une région tombe, il reroute immédiatement — **pas de délai de cache DNS**, car les clients continuent d'utiliser les mêmes deux IP tout du long. C'est exactement la faiblesse du failover Route 53 (les clients mettent d'anciennes réponses DNS en cache), résolue.

## LE tableau de comparaison

| | **CloudFront** | **Global Accelerator** |
|---|---|---|
| Stratégie | Contenu rapproché (cache) | Trajet accéléré (backbone) |
| Protocole | HTTP/HTTPS | **N'importe quel TCP/UDP** |
| Caching | **Oui** — c'est le but | **Non** — jamais |
| IP statiques | Non (beaucoup d'IP d'edge changeantes) | **Oui — 2 IP anycast statiques** |
| Failover | n/a (le failover d'origine existe, mais) | **Dans le chemin, ~30 s, pas de délai DNS** |
| Cas d'usage | Sites web, vidéo, API, téléchargements | Gaming, VoIP, IoT, whitelisting, failover multi-région instantané |

## Le piège de la direction à trois voies

L'examen adore ce triangle : lisez la **direction et le protocole** du trafic :

```text
Des utilisateurs mondiaux TÉLÉCHARGENT/consultent du contenu (HTTP)  → CloudFront
Des utilisateurs mondiaux ENVOIENT (upload) vers un bucket S3        → S3 Transfer Acceleration
Des utilisateurs mondiaux utilisent une app TCP/UDP (non-HTTP)       → Global Accelerator
```

(S3 Transfer Acceleration utilise le même réseau d'edge, mais pour les **envois vers S3** : « des utilisateurs du monde entier envoient de gros fichiers vers un bucket central » est sa phrase exacte.)

### Deux fonctionnalités CloudFront faciles à rater (leçons des tests d'entraînement)

- **Origin group** = une paire **origine primaire + origine secondaire** : quand la primaire renvoie des erreurs, CloudFront **réessaie automatiquement sur la secondaire**. LA réponse à « configurer CloudFront pour la haute disponibilité / le failover d'origine ». (Geo restriction à côté est le faux jumeau : c'est du blocage par pays, pas de la HA.)
- **Price class** = quelles **edge locations** votre distribution utilise (toutes = meilleure latence, moins = moins cher). C'est un **cadran de coût** : cela n'a rien à voir avec le routage vers les origines. « Réduire les coûts CloudFront, tolérer une latence plus élevée dans certaines régions » → price class.

## Patterns de questions

> *« Servir un site web statique à des utilisateurs du monde entier avec une faible latence ; le bucket S3 ne doit pas être public »* → **CloudFront + origine S3 + OAC** (cache aux edges, bucket verrouillé à CloudFront uniquement).

> *« Les abonnés payants doivent pouvoir streamer n'importe quelle vidéo du catalogue premium »* → **Signed Cookies** (PLUSIEURS fichiers = cookies ; UN fichier = signed URL).

> *« Envoyer à un client un lien pour télécharger un seul rapport »* → **Signed URL** (un fichier, une URL).

> *« Un jeu multijoueur en UDP a une latence élevée pour les joueurs mondiaux »* → **Global Accelerator** (UDP exclut CloudFront immédiatement).

> *« Les pare-feux des clients entreprise exigent un petit ensemble d'adresses IP FIXES à autoriser »* → **Global Accelerator** (2 IP anycast statiques — le seul service global qui offre cela).

> *« Une application multi-région a besoin d'un failover en quelques secondes, sans attendre les caches DNS »* → **Global Accelerator** (health checks dans le chemin, mêmes IP avant et après).

> *« Les licences interdisent de diffuser le contenu dans certains pays »* → **CloudFront Geo Restriction** (blocage par pays à l'edge).

> *« Réduire la charge sur le serveur d'origine derrière CloudFront »* → **Augmenter le TTL / améliorer le cache hit ratio** (plus de hits à l'edge = moins de requêtes vers l'origine).

> *« Des utilisateurs du monde entier envoient de gros fichiers vers un seul bucket S3, les envois sont lents »* → **S3 Transfer Acceleration** (direction UPLOAD — pas CloudFront).

> *« Attacher un certificat de domaine personnalisé à une distribution CloudFront »* → **certificat ACM en us-east-1** (toujours, quelle que soit la région de votre application).

## Carte de poche (pocket card)

| Mot-clé dans la question | Réponse |
|---|---|
| contenu statique global, faible latence | **CloudFront** |
| « S3 uniquement via CloudFront », bucket privé | **OAC** (OAI = distracteur legacy) |
| un fichier payant | **Signed URL** |
| toute la bibliothèque payante | **Signed Cookies** |
| bloquer/autoriser des pays | **Geo Restriction** |
| certificat personnalisé CloudFront | **ACM en us-east-1** |
| chiffrer un champ sensible de bout en bout | Field-level encryption |
| réduire la charge de l'origine | TTL plus long / meilleur caching |
| forcer le rafraîchissement des fichiers en cache | Invalidation (`/*`, payante) |
| UDP / gaming / VoIP / non-HTTP | **Global Accelerator** |
| IP fixes pour whitelisting | **Global Accelerator** (2 IP anycast) |
| failover instantané, sans délai de cache DNS | **Global Accelerator** |
| UPLOADS mondiaux vers S3 | **S3 Transfer Acceleration** |

Ces deux services existent pour amener les utilisateurs à vos données plus vite, mais les données elles-mêmes vivent généralement dans une base de données, et la façon de la rendre *elle* rapide et résistante aux pannes est l'objet de la Section 9 : RDS et Aurora.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
