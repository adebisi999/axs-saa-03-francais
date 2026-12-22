# Section 25 : Storage Gateway, DataSync et Transfer Family

## L'idée

Voici le problème du stockage hybride : vos serveurs sur site (on-prem) parlent les vieux langages — les **partages de fichiers NFS et SMB** (lecteurs réseau), les **volumes bloc iSCSI** (disques bruts sur le réseau), les **sauvegardes sur bande**. Pendant ce temps, le stockage bon marché et infini vit chez AWS. Les serveurs ne peuvent pas être réécrits du jour au lendemain : il vous faut donc un stockage cloud qui **ressemble à du local** pour eux.

L'analogie : votre bureau a une petite salle d'archives saturée, et vous avez loué un entrepôt infini de l'autre côté de la ville (S3). Trois entreprises différentes vous aident à l'utiliser :

- **Storage Gateway** = un **classeur magique** installé dans votre bureau. Il se comporte comme un classeur normal, mais ses tiroirs se prolongent secrètement jusque dans l'entrepôt — les dossiers fréquemment utilisés restent dans le tiroir (**cache local**), le reste vit de l'autre côté de la ville. C'est un **pont CONTINU** — il reste en place en permanence.
- **DataSync** = une **entreprise de déménagement professionnelle**. Elle arrive, charge le camion, déplace vos fichiers vers l'entrepôt rapidement et avec soin (étiquettes et permissions intactes), puis repart. **Migration**, ponctuelle ou planifiée.
- **Transfer Family** = un **quai de chargement avec personnel** sur l'entrepôt lui-même, pour que des partenaires externes continuent à livrer leurs colis à l'ancienne (**SFTP**) pendant que tout atterrit directement dans S3.

Rappel de jargon : **NFS** (Network File System, le protocole de partage Linux), **SMB** (Server Message Block, le protocole de partage Windows), **iSCSI** (stockage bloc — disque brut — sur le réseau), **SFTP/FTPS/FTP** (protocoles classiques de transfert de fichiers).

### Storage Gateway — le pont hybride continu

Déployé comme une **VM (ou appliance matérielle) sur site**, adossé à du stockage cloud, avec un **cache local** pour un accès à faible latence aux données chaudes. Cinq variantes — l'examen teste laquelle correspond au besoin :

| Type | Protocole | Adossé à | La phrase d'examen |
|---|---|---|---|
| **S3 File Gateway** | NFS / SMB | **S3** (de vrais objets !) | *« Remplacer le NAS ; fichiers dans S3 ; garder l'accès fichier local »* |
| **FSx File Gateway** | SMB | **FSx for Windows** | Accès on-prem à faible latence aux partages FSx Windows |
| **Volume Gateway — Cached** | iSCSI | **Données primaires dans S3**, cache chaud en local | *« Étendre la capacité de stockage on-prem »* — le disque est plus grand que votre bâtiment |
| **Volume Gateway — Stored** | iSCSI | **Données primaires EN LOCAL**, **snapshots** asynchrones vers S3 | *« Accès à faible latence à TOUT le jeu de données »* + sauvegarde cloud / DR |
| **Tape Gateway** | iSCSI VTL | S3 → **Glacier** | *« Remplacer l'infrastructure de sauvegarde sur bandes physiques »* — question quasi textuelle |

```text
 Volume Gateway, les deux philosophies :

 CACHED : le cloud est primaire      STORED : le local est primaire
 ┌──────────┐                        ┌──────────────┐
 │ S3 (TOUT)│◀── tout est là         │ Local (TOUT) │◀── tout est là
 └────▲─────┘                        └──────┬───────┘
      │ cache chaud                         │ snapshots asynchrones
 ┌────┴──────┐                       ┌──────▼───────┐
 │cache local│ → étend la capacité   │ S3 (backup)  │ → DR, vitesse locale
 └───────────┘                       └──────────────┘
```

**Moyen mnémotechnique :** Cached = **capacité** (le cloud détient tout) ; Stored = **vitesse + sécurité** (le local détient tout, le cloud détient la sauvegarde).

LE piège : *« accès à faible latence au jeu de données COMPLET »* → **Stored**, pas Cached — un cache ne garde que la tranche chaude ; si la latence doit être faible pour *tout*, tout doit vivre en local.

Autre point à retenir : **Tape Gateway** présente une **Virtual Tape Library (VTL)** pour que les logiciels de sauvegarde existants (Veeam, NetBackup) fonctionnent sans changement — les bandes ne sont plus que... du S3 et du Glacier. Tout scénario contenant le mot **« tape »** aboutit à Tape Gateway.

```text
 Choisir la bonne passerelle :

  On-prem ──► besoin de fichiers (NFS/SMB) ? ──► S3 File Gateway
          ├─► partages FSx Windows en local ? ─► FSx File Gateway
          ├─► disque iSCSI, capacité infinie ? ► Volume Gateway Cached
          ├─► disque iSCSI, tout en local ? ───► Volume Gateway Stored
          └─► logiciel de sauvegarde sur bandes ► Tape Gateway
```

> **Note de mise à jour :** AWS a fermé FSx File Gateway aux nouveaux clients (fin 2024) ; pour un accès on-prem à FSx for Windows, on accède désormais directement aux partages SMB. Le concept reste testable à l'examen.

### DataSync — l'entreprise de déménagement

**AWS DataSync** est le **moteur de migration / transfert planifié** : synchronisation **ponctuelle ou planifiée** depuis du **NFS/SMB** on-prem vers **S3, EFS ou FSx**. Vous installez un **agent** sur site, et DataSync déplace les données rapidement (il est conçu pour des To sur le réseau) tout en **préservant les métadonnées et permissions des fichiers**, avec une **limitation de bande passante** (throttling) pour ne pas écraser la connexion Internet du bureau pendant les heures ouvrées. Bonus apprécié de l'examen : DataSync déplace aussi des données **entre services de stockage AWS** — S3 ↔ EFS ↔ FSx — sans agent pour cela.

**LA distinction de toute cette section :**

- **DataSync = DÉPLACER les données** (migration ponctuelle ou copie planifiée — le camion repart).
- **Storage Gateway = ACCÈS hybride continu** (le pont reste ; les applications on-prem continuent de lire/écrire après — ou à la place de — la migration).

```text
 DataSync :                              Storage Gateway :

 NAS on-prem ─[agent]══►  S3/EFS/FSx     Appli on-prem ◀──► [Gateway + cache] ◀──► S3
   (déplacement, puis terminé)             (accès continu, le pont reste)
```

LE piège : *« migrer 50 To d'un NAS on-prem vers S3 en préservant les permissions »* propose « S3 File Gateway » comme mauvaise réponse alléchante. Une passerelle sert à un *accès continu*, pas aux déplacements en masse — une **migration** avec **métadonnées préservées** = **DataSync**, à chaque fois. Réciproquement : *« continuer à utiliser des applications on-prem sur des fichiers qui doivent vivre dans S3 »* → passerelle, pas DataSync.

### Transfer Family — le quai SFTP managé

**AWS Transfer Family** = un point de terminaison **SFTP / FTPS / FTP** (et AS2) entièrement managé devant **S3 ou EFS**. Vos partenaires gardent leurs scripts SFTP vieillots mais chéris ; les fichiers atterrissent directement dans votre bucket. *« Les partenaires envoient via SFTP, doivent garder leur workflow actuel »* → **Transfer Family** — et **jamais** le leurre « exécuter un serveur SFTP sur EC2 » (c'est du « undifferentiated heavy lifting » que l'examen veut toujours vous voir rejeter).

### Un renvoi

Tout ce qui précède suppose un chemin réseau. Si le scénario est **hors ligne, ou si les données sont si volumineuses que le calcul réseau ne tient pas** (semaines de transfert, sites distants, bande passante limitée), c'est la **Snow Family** — l'histoire de la Section 27.

## Patterns de questions

> *« L'entreprise veut éliminer son infrastructure de sauvegarde sur bandes physiques mais garder son logiciel de sauvegarde existant »* → **Tape Gateway** (bibliothèque de bandes virtuelle → S3/Glacier ; le logiciel voit des bandes).

> *« Remplacer un NAS vieillissant ; stocker les fichiers dans S3 mais garder un accès local à faible latence en SMB/NFS »* → **S3 File Gateway** (partage adossé au cloud avec cache local).

> *« Migrer 50 To d'un NAS on-prem vers S3, en préservant permissions et métadonnées, avec un effort minimal »* → **DataSync** (moteur de migration ; préserve les métadonnées ; la passerelle sert à l'accès continu, pas aux déplacements).

> *« Des partenaires envoient des fichiers via SFTP et ne peuvent pas changer leur workflow ; les fichiers doivent arriver dans S3 »* → **Transfer Family** (point de terminaison SFTP managé — jamais de SFTP sur EC2).

> *« Une application on-prem a besoin d'un accès à faible latence à TOUT le jeu de données, avec des sauvegardes dans AWS pour la DR »* → **Volume Gateway — Stored** (données complètes en local, snapshots asynchrones vers S3).

> *« Le stockage on-prem manque de place ; étendre la capacité tout en gardant rapides les données fréquentes »* → **Volume Gateway — Cached** (primaire dans S3, cache chaud en local).

> *« Copier chaque nuit des partages SMB on-prem vers EFS, avec limitation de bande passante »* → **DataSync** (transferts planifiés + throttling sont ses fonctions signature).

> *« Accès on-prem à faible latence à des partages stockés sur FSx for Windows File Server »* → **FSx File Gateway**.

> *« Transférer des données entre S3 et EFS au sein d'AWS »* → **DataSync** (fonctionne aussi d'AWS à AWS, sans agent).

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Remplacer les sauvegardes sur bandes | Tape Gateway (VTL → S3/Glacier) |
| Remplacement de NAS, fichiers dans S3, accès local | S3 File Gateway |
| Cache SMB pour FSx Windows | FSx File Gateway |
| Étendre la capacité on-prem, primaire dans le cloud | Volume Gateway — Cached |
| Jeu de données complet en local + snapshots vers le cloud | Volume Gateway — Stored |
| Migration / synchro planifiée, préserver les permissions | DataSync |
| Limitation de bande passante, agent on-prem | DataSync |
| Transferts S3 ↔ EFS ↔ FSx | DataSync |
| Partenaires envoient via SFTP/FTPS/FTP | Transfer Family (jamais SFTP sur EC2) |
| Accès hybride continu vs déplacement ponctuel | Storage Gateway vs DataSync |
| Hors ligne / données massives, pas de bande passante | Snow Family (Section 27) |

Voilà le pont en ligne vers le cloud réglé — quand le tuyau est trop étroit pour la charge, on met les données dans un camion, et c'est là qu'intervient la Snow Family.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
