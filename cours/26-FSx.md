# Section 26 : la famille FSx

## L'idée

Vous connaissez déjà EFS : le système de fichiers générique, élastique et partagé pour Linux. Mais certaines charges de travail ne veulent pas du « générique » — elles sont nées et ont grandi sur une technologie de système de fichiers *précise*, et refusent de tourner sur autre chose. Une appli .NET attend des partages Windows. Un cluster de supercalcul attend Lustre. Une entreprise qui a passé dix ans sur du matériel NetApp attend NetApp.

FSx est la réponse d'AWS : des **versions entièrement managées de systèmes de fichiers tiers célèbres**. Pensez à un food court. EFS est la cafétéria de tous les jours — très bien pour tout le monde qui mange de la cuisine Linux simple. FSx est la rangée de restaurants spécialisés à côté : l'un ne sert que du Windows, un autre que du calcul haute performance, un autre que les fidèles de NetApp, un autre que les fans de ZFS. Vous ne choisissez pas un restaurant au goût — vous le choisissez parce que **la question d'examen nomme la technologie**, et vous associez le nom.

**Vocabulaire clé :** SMB = Server Message Block (le protocole de partage de fichiers Windows). NFS = Network File System (celui de Linux). HPC = High-Performance Computing (calcul haute performance). NTFS = le format de système de fichiers Windows.

## Les quatre spécialistes

| Variante FSx | Mots déclencheurs | Ce que c'est |
|---|---|---|
| **FSx for Windows File Server** | Windows, SMB, NTFS, Active Directory, .NET, « répertoires personnels des utilisateurs » | Partage de fichiers Windows managé |
| **FSx for Lustre** | HPC, entraînement ML, rendu vidéo, simulation financière, « traiter vite des données S3 » | Système de fichiers parallèle, des centaines de Go/s de débit |
| **FSx for NetApp ONTAP** | NetApp, SnapMirror, multi-protocole | NetApp managé ; parle NFS + SMB + iSCSI à la fois |
| **FSx for OpenZFS** | ZFS, « migration de serveur de fichiers NFS Linux » | ZFS managé avec snapshots/clones |

```text
 Quel FSx ?

  Mot "Windows / SMB / AD" ───────────► FSx for Windows File Server
  Mot "HPC / ML / S3 comme fichiers" ─► FSx for Lustre
  Mot "NetApp / NFS+SMB ensemble" ────► FSx for NetApp ONTAP
  Mot "ZFS" ──────────────────────────► FSx for OpenZFS
  Aucune techno nommée, Linux ────────► EFS (pas FSx)
```

### FSx for Windows File Server
- **Protocole SMB et NTFS** natifs, s'intègre à **Active Directory** (AWS Managed AD comme votre AD on-prem).
- Prend en charge le déploiement **Multi-AZ** pour la haute disponibilité.
- LE piège : **EFS est réservé à Linux — il ne peut pas servir des clients Windows/SMB.** Dès que vous voyez « Windows », EFS est éliminé.

### FSx for Lustre
- « Lustre » = Linux + cluster. Conçu pour l'**accès massivement parallèle** : entraînement de machine learning, fermes de rendu vidéo, génomique, modélisation financière. Monte à **des centaines de Go/s** et des millions d'IOPS.
- **Super-pouvoir unique : intégration native avec S3.** Pointez Lustre sur un bucket S3 et il présente les objets comme des fichiers ; les résultats peuvent être réécrits dans S3. « Traiter des données *dans S3* avec un système de fichiers haute performance » → Lustre, à chaque fois.
- Deux types de déploiement :

| Type | Usage | Durabilité |
|---|---|---|
| **Scratch** | Traitement court et temporaire | Pas de réplication — bon marché, données perdues en cas de panne matérielle |
| **Persistent** | Stockage long terme | Répliqué au sein de l'AZ |

### FSx for NetApp ONTAP
- Le point d'atterrissage de migration pour les appliances **NetApp** on-prem. Prend en charge la réplication **SnapMirror**, ce qui permet de répliquer du NetApp on-prem directement vers AWS.
- **Multi-protocole** : NFS, SMB *et* iSCSI depuis un même système de fichiers — le seul FSx qui sert simultanément des clients Linux et Windows.

### FSx for OpenZFS
- Pour migrer des serveurs de fichiers **basés sur ZFS** ou des serveurs NFS Linux génériques, avec les avantages de ZFS : **snapshots et clones** instantanés, performances à faible latence.

**L'algorithme de décision :** repérez dans la question une technologie nommée. Windows/SMB/AD → FSx for Windows. HPC ou S3 comme système de fichiers → Lustre. NetApp → ONTAP. ZFS → OpenZFS. Aucune techno nommée, juste « stockage partagé pour instances EC2 Linux » → simple EFS.

## Patterns de questions

> *« Des applications Windows ont besoin d'un stockage partagé avec authentification Active Directory »* → **FSx for Windows File Server** (SMB + AD = FSx Windows ; EFS ne fait pas Windows)

> *« Un job d'entraînement ML a besoin d'un accès à haut débit à un jeu de données stocké dans S3 »* → **FSx for Lustre** (seul Lustre monte S3 comme système de fichiers à vitesse HPC)

> *« Migrer le stockage NetApp on-premises vers AWS avec un minimum de changements »* → **FSx for NetApp ONTAP** (le mot « NetApp » est toute la réponse)

> *« Stockage haute performance de courte durée et optimisé en coût pour un job de traitement par lots »* → **FSx for Lustre Scratch** (temporaire + pas cher + sans réplication = Scratch)

> *« Partage de fichiers accédé à la fois par des clients Linux (NFS) et Windows (SMB) »* → **FSx for NetApp ONTAP** (la seule option multi-protocole)

> *« Application .NET stockant des répertoires personnels d'utilisateurs, doit survivre à la panne d'une AZ »* → **FSx for Windows, Multi-AZ** (charge Windows + HA = FSx Windows Multi-AZ)

> *« Remplacer un serveur de fichiers ZFS on-prem servant du NFS à des clients Linux »* → **FSx for OpenZFS** (ZFS nommé → OpenZFS)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Windows / SMB / NTFS / AD / .NET | FSx for Windows File Server |
| HPC / entraînement ML / rendu / Go/s | FSx for Lustre |
| Traiter des données S3 comme des fichiers | FSx for Lustre (intégration S3) |
| Temporaire + Lustre le moins cher | Déploiement Scratch |
| Lustre long terme | Déploiement Persistent |
| NetApp / SnapMirror | FSx for NetApp ONTAP |
| NFS + SMB + iSCSI ensemble | FSx for NetApp ONTAP |
| ZFS | FSx for OpenZFS |
| Stockage partagé Linux simple | EFS (pas FSx du tout) |

FSx déplace les fichiers à une vitesse de spécialiste — mais quand les données sont trop grosses pour passer par un fil, on les met dans un camion, et c'est exactement là qu'intervient la Snow Family.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
