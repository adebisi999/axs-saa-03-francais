# Section 27 : la Snow Family

> **Note de mise à jour :** AWS a modifié la disponibilité de la Snow Family : Snowmobile est retiré, et Snowball Edge/Snowcone ne sont plus proposés aux nouveaux clients (les clients existants ne sont pas affectés). L'examen SAA-C03 continue néanmoins de poser des questions sur ces appareils : le raisonnement ci-dessous reste valable pour l'examen. Pour un projet réel aujourd'hui, regardez DataSync (en ligne), AWS Data Transfer Terminal ou Outposts (edge).

## L'idée

Voici un problème de physique qu'AWS ne peut pas résoudre par l'ingénierie : la **bande passante**. Essayez d'envoyer 100 To sur une connexion de 100 Mbit/s et le calcul donne environ **plus de 100 jours** — et seulement si personne d'autre n'utilise le réseau. La solution d'Amazon est délicieusement low-tech : *ne sous-estimez jamais la bande passante d'un camion plein de disques durs*. AWS vous expédie un boîtier de stockage renforcé et chiffré ; vous y copiez vos données en local à la vitesse du LAN ; vous le renvoyez ; AWS le charge dans S3.

**Règle empirique que l'examen adore :** si le transfert par le réseau prendrait **plus d'environ une semaine**, utilisez un appareil Snow à la place.

Deuxième super-pouvoir : les appareils Snow embarquent du **calcul**. Ils peuvent exécuter des instances EC2 et des fonctions Lambda à bord, ce qui permet de traiter des données là où il n'y a pas d'Internet du tout — navires en mer, mines, bases militaires, stations de recherche isolées. C'est de l'« edge computing ».

## La gamme d'appareils

| Appareil | Capacité | Quand |
|---|---|---|
| **Snowcone** | 8–14 To | Minuscule, robuste, livrable partout (même par drone) ; petits sites edge |
| **Snowball Edge Storage Optimized** | ~80 To utilisables (les modèles récents vont plus haut, ~210 To) | **Le cheval de trait** — migrations d'environ 50–500 To (en commander plusieurs) |
| **Snowball Edge Compute Optimized** | Moins de stockage, plus de CPU + **GPU optionnel** | Traitement edge : exécuter EC2/Lambda là où il n'y a pas de connectivité |
| **Snowmobile** | Jusqu'à **100 Po** | Un vrai camion avec conteneur ; à envisager au-delà de **10 Po** (service désormais retiré) |

Points de saveur supplémentaires :
- **Snowcone** est livré avec l'**agent DataSync préinstallé** — copiez-y les données, il peut resynchroniser plus tard en ligne, ou vous l'expédiez.
- On peut commander plusieurs Snowball en parallèle pour les gros travaux (ex. 200 To ≈ 3 × 80 To Snowball Edge Storage Optimized).
- **AWS OpsHub** = l'**application graphique** de gestion des appareils Snow (pas besoin de se battre avec la CLI).

## Le processus

```text
 1. Commande  ->  2. AWS expédie  ->  3. Copie locale (chiffrée KMS)
                                              |
 5. AWS charge dans S3 + efface  <-  4. Vous renvoyez l'appareil
        |
        +--(règle de cycle de vie)--> Glacier   (jamais direct !)
```

1. **Commandez** l'appareil dans la console AWS.
2. AWS vous l'**expédie**.
3. Vous le connectez en local et **copiez les données — chiffrées automatiquement avec KMS** (Key Management Service). Les clés ne résident jamais sur l'appareil sous une forme utilisable.
4. **Renvoyez-le** (l'étiquette E Ink se met à jour toute seule).
5. AWS **charge les données dans S3**, puis efface l'appareil de façon sécurisée.

LE piège : **Snowball ne peut pas importer directement dans S3 Glacier.** Les données atterrissent toujours **d'abord dans S3** ; pour Glacier, vous associez une **règle de cycle de vie S3** qui fait la transition des objets ensuite. Toute réponse « importer de Snowball directement vers Glacier » est fausse — testé de façon fiable.

**Angle edge computing :** Snowball Edge Compute Optimized (avec GPU optionnel) exécute localement des AMI EC2 et des Lambda. Odeurs de scénario : « navire collectant des données de capteurs avec une connectivité intermittente », « site distant devant traiter de la vidéo avant transfert ». On traite sur l'appareil, on expédie ou synchronise les résultats plus tard.

## Patterns de questions

> *« Migrer 200 To, le site a une liaison de 100 Mbit/s, échéance dans 3 semaines »* → **Snowball Edge Storage Optimized** (le calcul réseau = des mois, donc on expédie des appareils — quelques unités de 80 To)

> *« Désaffecter un datacenter entier : plusieurs pétaoctets (>10 Po) vers AWS »* → **Snowmobile** (au-delà de ~10 Po, on envoie le camion)

> *« Un navire de recherche doit analyser des données collectées sans connectivité Internet »* → **Snowball Edge Compute Optimized** (calcul à la périphérie déconnectée ; GPU si le ML est mentionné)

> *« L'entreprise veut archiver 80 To directement dans S3 Glacier avec Snowball »* → **Import dans S3, puis règle de cycle de vie vers Glacier** (Snowball ne peut pas écrire directement dans Glacier — LE piège)

> *« Une petite clinique isolée doit transférer ~8–10 To depuis un site contraint en espace et en alimentation »* → **Snowcone** (empreinte minuscule, capacité minuscule)

> *« Transférer 40 To une fois ; cela prendrait 6 semaines avec la connexion actuelle »* → **Snowball Edge** (>1 semaine sur le réseau → famille Snow)

> *« Gérer des appareils Snow avec une interface graphique »* → **AWS OpsHub** (l'interface graphique de Snow)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Transfert > 1 semaine | Snow family |
| 8–14 To, minuscule/robuste/edge | Snowcone |
| Migration de 50–500 To | Snowball Edge Storage Optimized |
| Traiter hors ligne / GPU en edge | Snowball Edge Compute Optimized |
| > 10 Po, jusqu'à 100 Po | Snowmobile |
| Directement vers Glacier ? | Non — S3 d'abord + règle de cycle de vie |
| Chiffrement sur l'appareil | KMS, automatique |
| Interface graphique pour appareils Snow | OpsHub |
| Agent DataSync préinstallé | Snowcone |

Une fois vos données (et le reste) dans AWS, vous voudrez construire des environnements à l'identique deux fois sans cliquer — c'est toute la raison d'être de CloudFormation.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
