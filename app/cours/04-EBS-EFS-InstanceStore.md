# Section 4 : EBS, EFS et Instance Store

## L'idée

Votre instance EC2 a besoin d'un endroit où mettre ses fichiers. AWS vous offre trois sortes d'« endroit » très différentes, et l'examen adore vous faire choisir entre elles.

Voici l'analogie : voyez votre instance comme un bureau dans un open space.

- **EBS (Elastic Block Store)** est votre **disque dur externe personnel** branché sur votre bureau. C'est en fait un disque attaché au réseau (les données vivent sur des serveurs de stockage séparés, pas dans votre ordinateur), mais on dirait du local. Débranchez-le d'un bureau, branchez-le sur un autre. Il est *à vous seul*.
- **EFS (Elastic File System)** est le **dossier réseau partagé** que tout le bureau monte. Tout le monde voit les mêmes fichiers en même temps.
- **Instance Store** est le **bloc-notes collé au bureau lui-même**. Ultra rapide pour griffonner — mais quand vous quittez le bureau, le bloc-notes part à la déchiqueteuse.

Trois types de stockage, trois personnalités : **privé et persistant (EBS), partagé (EFS), rapide mais jetable (Instance Store).** Prenons-les tour à tour.

## EBS : votre disque dur attaché au réseau

Règles du jeu — chacune est testée à l'examen :

- Un volume EBS vit dans **exactement une Availability Zone**. Pour le déplacer vers une autre AZ, on en fait un snapshot et on restaure le snapshot là-bas.
- Il s'attache à **une instance à la fois** — avec une exception : **io1/io2 Multi-Attach**, qui permet à jusqu'à **16 instances de la même AZ** d'attacher le même volume (pour les logiciels conscients du cluster uniquement, pas pour les systèmes de fichiers ordinaires).
- Il **persiste indépendamment** de l'instance — le disque survit au bureau...
- ...**sauf** pour les indicateurs de suppression : le **volume racine (root)** est créé automatiquement et a **DeleteOnTermination = true par défaut** (terminez l'instance, perdez le disque racine). **Les volumes supplémentaires attachés valent false par défaut** — ils survivent. Donc *« le volume racine doit survivre à la terminaison »* → **désactiver DeleteOnTermination** sur le volume racine.
- Un volume supplémentaire fraîchement attaché est un **disque brut** : il faut le **formater, le monter et l'ajouter à /etc/fstab** soi-même, sinon il disparaît de la table de montage au redémarrage.

### L'axe qui décide de tout : IOPS contre débit (Throughput)

Chaque question EBS demande en secret : cette charge relève-t-elle de **nombreuses petites opérations aléatoires** ou de **gros flux séquentiels** ?

- **IOPS** (input/output operations per second) = **beaucoup de petites lectures/écritures aléatoires**. C'est ce que font les **bases de données** — sauter d'un endroit à l'autre du disque pour attraper de minuscules lignes.
- **Throughput** (Mo/s) = lectures/écritures **grandes et séquentielles**. C'est le **big data, le traitement de logs, l'ETL, le streaming** — mâcher de gigantesques fichiers de bout en bout.

L'arbre de décision complet :

```text
I/O aléatoires ? Base de données ? Volume de démarrage ?
        │
        ▼ oui                          non ▼ (gros données séquentielles)
      SSD                                HDD  ← ne peut pas être un volume de démarrage !
        │                                 │
  ≤ 16 000 IOPS ?                  accès fréquent ?
   │          │                     │            │
   ▼ oui      ▼ non                 ▼ oui        ▼ non (froid)
  gp3      io1/io2                 st1          sc1
 (défaut)  (IOPS provisionnées ;   (HDD optimisé  (l'EBS le moins
            io2 Block Express       débit)         cher qui existe)
            → 256 000 IOPS,
            latence sub-ms,
            Multi-Attach)
```

**Le seuil de 16 000 IOPS décide de la plupart des questions.** Besoin de 12 000 IOPS ? gp3 le fait (et à bas prix). Besoin de 50 000 ? Seuls io1/io2 le peuvent. Besoin de jusqu'à **256 000 IOPS avec une latence inférieure à la milliseconde** ? **io2 Block Express.** Et rappelez-vous : **les volumes HDD (st1/sc1) ne peuvent jamais être des volumes de démarrage.** (Note : gp3 supporte désormais bien plus de 16 000 IOPS — voir les corrections ; pour l'examen, retenez surtout l'heuristique « IOPS très élevées et latence sub-ms → io2 ».)

### gp2 contre gp3 : la question de l'argent gratuit

| | gp2 (ancien) | gp3 (nouveau) |
|---|---|---|
| IOPS | **liées à la taille : 3 IOPS par GB**, burst à 3 000 | **base de 3 000 IOPS + 125 Mo/s quelle que soit la taille** |
| Montée en performance | il faut agrandir le volume pour augmenter les IOPS | **IOPS et débit provisionnés indépendamment** |
| Prix | référence | **~20 % moins cher** |

Avec gp2, vouloir plus d'IOPS signifiait acheter du stockage dont on n'avait pas besoin. gp3 a brisé cette chaîne. Donc dès qu'une question mentionne **gp2**, la réponse est presque toujours **« migrer vers gp3 »**. Et *« a besoin de plus d'IOPS sans payer plus de stockage »* → **gp3** (provisionnement indépendant). C'est le repas gratuit préféré de l'examen.

### Snapshots : la machine à remonter le temps

- Les snapshots sont des **sauvegardes incrémentielles stockées dans S3** — seuls les blocs modifiés après le premier, donc peu coûteux.
- On peut **copier un snapshot vers une autre région** — c'est la réponse à la **reprise après sinistre inter-régions** (« sauvegarder les données EBS dans une autre région » → snapshot, le copier là-bas).
- **Snapshot Archive tier** : **~75 % moins cher**, mais la restauration prend **24 à 72 heures**. Mot-clé : « rarement restauré, minimiser le coût des snapshots ».
- **Recycle Bin** : règles de rétention qui récupèrent les snapshots supprimés par erreur afin de pouvoir les restaurer.
- **Fast Snapshot Restore (FSR)** : normalement, un volume restauré depuis un snapshot est chargé paresseusement (la première lecture de chaque bloc est lente). FSR le préchauffe pour des **performances complètes instantanément — mais c'est coûteux**. Mot-clé : « pas de latence au premier accès après restauration ».
- **Data Lifecycle Manager (DLM)** : **automatise** la création, la rétention et la suppression des snapshots selon un calendrier. « Automatiser les sauvegardes EBS » → DLM.

### Chiffrement : la danse de la copie de snapshot

Le chiffrement est « collant » dans le bon sens : **un volume chiffré produit des snapshots chiffrés, et des snapshots chiffrés produisent des volumes chiffrés.** Tout ce qui est en aval en hérite, pratiquement sans coût en performance.

Mais **on ne peut pas activer le chiffrement sur place sur un volume non chiffré existant**. La chorégraphie exigée à l'examen :

```text
volume non chiffré → en faire un snapshot → COPIER le snapshot (activer le chiffrement
sur la copie) → créer un nouveau volume à partir de la copie chiffrée → le substituer
```

Toute question sur « chiffrer un volume EBS existant » teste si vous connaissez cette danse **snapshot → copie chiffrée → restauration**. (Variante équivalente : on peut aussi activer le chiffrement directement lors de la création du volume à partir du snapshot non chiffré — voir les corrections.)

## EFS : le dossier réseau partagé

**EFS (Elastic File System)** est un système de fichiers **NFS** (Network File System — le protocole classique de dossier partagé sous Linux) géré. Ses traits de caractère :

- **Monté par de nombreuses instances à la fois, sur plusieurs AZ.** C'est tout l'intérêt — EBS, c'est une instance-une AZ ; EFS est le disque partagé de tout le bureau.
- **Linux UNIQUEMENT.** LE piège : **les instances Windows ne peuvent pas monter EFS. Stockage partagé Windows → FSx for Windows File Server** (protocole SMB, intégration Active Directory). Lisez le système d'exploitation dans la question avant de répondre « EFS ».
- **Élastique** : il grandit et rétrécit automatiquement ; **vous payez par GB réellement utilisé**, sans planification de capacité.
- Plus cher par GB qu'EBS — mais vous n'achetez aucun espace inutilisé, et les niveaux de lifecycle récupèrent du coût.

Les boutons à tourner (l'examen veut de la reconnaissance, pas de la profondeur) :

| Réglage | Options | À choisir quand |
|---|---|---|
| Mode de performance | **General Purpose** (défaut) / **Max I/O** | Max I/O = des milliers de clients simultanés, latence plus élevée tolérée (big data) |
| Mode de débit | **Elastic** (recommandé) / Provisioned / Bursting | Elastic = débit à mise à l'échelle automatique, le défaut moderne |
| Lifecycle | Standard → **Infrequent Access (IA)** → **Archive** | Déplacer automatiquement les fichiers froids vers des niveaux moins chers → grosses économies (~90 %+ sur IA) |

**Le cas d'usage emblématique :** une flotte d'instances derrière un Auto Scaling Group qui doivent toutes voir les mêmes fichiers — **téléversements d'utilisateurs, contenu de CMS, wp-content de WordPress**. « Plusieurs instances EC2 ont besoin d'un accès partagé aux mêmes fichiers (Linux) » → **EFS**, à chaque fois.

## Instance Store : le bloc-notes collé au bureau

**Instance Store** est du disque physique **à l'intérieur de la machine hôte elle-même** — aucun saut réseau. Conséquences :

- **Le stockage le plus rapide qu'EC2 propose** — l'instance store NVMe atteint **des millions d'IOPS**, bien au-delà de tout ce qu'EBS peut faire.
- **ÉPHÉMÈRE** (temporaire) : les données sont **perdues quand l'instance s'arrête, hiberne ou est terminée** — mais elles **survivent à un redémarrage (reboot)** (un reboot reste sur le même hôte ; un stop peut vous faire changer d'hôte, et le bureau de quelqu'un d'autre a un autre bloc-notes).
- **Ne peut pas être détaché, ne peut pas être sauvegardé en snapshot** par les mécanismes EBS, taille fixée par le type d'instance.

Usages légitimes : **cache, tampon (buffer), espace de travail (scratch), fichiers temporaires de traitement**, ou données déjà **répliquées au niveau applicatif** (les nœuds Cassandra se répliquent entre eux, donc perdre le disque local d'un nœud est supportable).

**LE piège :** *« IOPS les plus élevées possibles ET les données doivent persister »* — l'instance store gagne le concours d'IOPS mais échoue sur la persistance. La réponse est **io2 (Block Express) EBS**. Le mot **« persister »** disqualifie instantanément l'instance store.

## La gamme des cinq stockages

| Stockage | En une ligne |
|---|---|
| **Instance Store** | Le plus rapide, physique, éphémère — cache/scratch/données répliquées uniquement |
| **EBS** | Périphérique bloc réseau, une instance (en gros), une AZ, persistant — volumes de démarrage et bases de données |
| **EFS** | Dossier NFS partagé, multi-AZ, nombreuses instances Linux, paiement à l'usage — contenu partagé |
| **FSx** | Systèmes de fichiers tiers gérés — **Windows (SMB/AD)**, ou Lustre pour le HPC |
| **S3** | Stockage d'objets via HTTP — pas un disque du tout ; les applications lui parlent via API, pratiquement illimité |

## Modèles de questions

> *« Une base de données a besoin de 12 000 IOPS, rentable »* → **gp3** (sous la barre des 16 000, et gp3 provisionne les IOPS à bas prix)

> *« Une base de données critique a besoin de 50 000 IOPS »* → **io1/io2** (au-delà de 16 000, seul le SSD à IOPS provisionnées joue ; sub-ms ou 256k IOPS → io2 Block Express)

> *« Traitement séquentiel de gros fichiers de logs, axé débit, rentable »* → **st1** (gros + séquentiel = HDD ; accès fréquent = st1, archive froide = sc1 — et aucun ne peut démarrer)

> *« Un volume gp2 a besoin de plus d'IOPS mais pas de plus de stockage »* → **migrer vers gp3** (gp2 lie les IOPS à la taille ; gp3 les provisionne indépendamment et coûte ~20 % de moins)

> *« Une flotte d'instances Linux dans un ASG doit partager les fichiers téléversés »* → **EFS** (nombreux montages + multi-AZ + NFS = le dossier partagé)

> *« Des instances Windows ont besoin d'un stockage partagé avec intégration Active Directory »* → **FSx for Windows File Server** (EFS est Linux uniquement — LE piège)

> *« Stockage le plus rapide possible pour des données temporaires de scratch/cache »* → **Instance Store** (« temporaire » le débloque ; des millions d'IOPS, l'éphémère est acceptable ici)

> *« Stockage à IOPS élevées dont les données doivent persister après l'arrêt de l'instance »* → **io2 EBS, pas l'instance store** (« persister » disqualifie le bloc-notes)

> *« Le volume de données doit survivre à la terminaison de l'instance »* → **DeleteOnTermination = false** (root vaut true par défaut, les volumes supplémentaires false — vérifiez lequel la question vise)

> *« Chiffrer un volume EBS existant non chiffré »* → **snapshot → copie avec chiffrement activé → créer un volume à partir de la copie chiffrée** (aucun basculement sur place n'existe)

> *« Sauvegarder les volumes EBS vers une autre région pour la DR, automatiquement »* → **Snapshots planifiés par DLM + copie de snapshot inter-régions** (les snapshots vivent dans S3 et se copient entre régions)

> *« Plusieurs instances doivent attacher le même volume bloc dans une AZ (logiciel de cluster) »* → **io1/io2 Multi-Attach** (jusqu'à 16 instances, même AZ — stockage bloc, pas un système de fichiers)

> *« Réduire le coût d'EFS pour des fichiers non touchés depuis des mois »* → **lifecycle policy vers EFS IA/Archive** (même astuce que le tiering S3, appliquée au dossier partagé)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| I/O aléatoires / base de données / volume de démarrage | SSD (gp3 ou io1/io2) |
| grand séquentiel / big data / débit Mo/s | HDD (st1/sc1) — jamais amorçable |
| ≤ 16 000 IOPS | gp3 |
| > 16 000 IOPS | io1/io2 |
| 256 000 IOPS / sub-milliseconde | io2 Block Express |
| séquentiel fréquent (logs, ETL) | st1 |
| EBS le plus froid, le moins cher | sc1 |
| gp2 mentionné, quoi que ce soit | migrer vers gp3 (~20 % moins cher) |
| plus d'IOPS sans plus de stockage | gp3 (provisionnement indépendant) |
| plusieurs instances, un volume bloc, même AZ | io1/io2 Multi-Attach (max 16) |
| le disque racine survit à la terminaison | DeleteOnTermination = false |
| nouveau volume supplémentaire inutilisable | formater + monter + fstab |
| déplacer un volume entre AZ/régions | snapshot → (copier) → restaurer |
| snapshots peu chers rarement restaurés | Snapshot Archive (-75 %, restauration 24–72 h) |
| récupérer un snapshot supprimé | Recycle Bin |
| pleines performances instantanées depuis un snapshot | Fast Snapshot Restore (coûteux) |
| automatiser les calendriers de snapshots | Data Lifecycle Manager |
| chiffrer un volume existant | snapshot → copie chiffrée → restauration |
| fichiers partagés, nombreuses instances Linux, multi-AZ | EFS (NFS, paiement par GB utilisé) |
| fichiers partagés, Windows / SMB / Active Directory | FSx for Windows (jamais EFS) |
| système de fichiers parallèle HPC | FSx for Lustre |
| des milliers de clients EFS simultanés | Mode de performance Max I/O |
| débit EFS par défaut | Mode Elastic |
| réduire le coût EFS des fichiers froids | lifecycle vers IA / Archive |
| stockage le plus rapide / temp / cache / scratch | Instance Store (éphémère) |
| instance store + stop/terminate | données perdues (le reboot est survécu) |
| IOPS élevées + doit persister | io2 EBS, pas l'instance store |
| Cassandra/données répliquées, vitesse locale | Instance Store est acceptable |

Vous savez maintenant où une instance garde ses données — ensuite, S3 sort le stockage de l'instance pour l'emmener dans le monde des objets, des buckets et des onze 9 de durabilité.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
