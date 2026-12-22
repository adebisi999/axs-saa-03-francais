# Section 35 : Reprise après sinistre (Disaster Recovery)

## L'idée

La reprise après sinistre (DR) répond à une seule question : *quand toute une région prend feu, en combien de temps êtes-vous de nouveau en ligne, et combien de données avez-vous perdues ?* Deux chiffres définissent tout :

- **RPO — Recovery Point Objective** : **perte de données** maximale acceptable. De combien la bande se rembobine-t-elle ? Si vous sauvegardez chaque nuit, votre RPO peut atteindre 24 heures de travail perdu.
- **RTO — Recovery Time Objective** : **temps d'arrêt** maximal acceptable. Combien de temps avant de servir de nouveau les clients ?

```text
 dernière sauvegarde   SINISTRE            de nouveau en ligne
──────●───────────────────✖───────────────────────●──────▶ temps
      ◀───── RPO ─────────▶◀───────── RTO ────────▶
       (données perdues)      (temps d'arrêt)
```

Pensez aux stratégies de DR comme à des **types de roues de secours**. Backup & Restore, c'est *pas de roue de secours — appeler la dépanneuse*. Pilot Light, c'est *une galette de secours dans le coffre*. Warm Standby, c'est *une roue complète de secours, déjà gonflée*. Active-Active, c'est *une seconde voiture identique qui roule à côté de vous*. De meilleures roues de secours coûtent plus cher à transporter ; l'examen demande toujours **la moins chère qui respecte le RPO/RTO indiqué** — la même logique éliminer-puis-moins-cher que pour les classes de stockage S3.

## Les quatre stratégies

| Stratégie | RTO | RPO | Coût | Ce qui tourne dans la région de DR |
|---|---|---|---|---|
| **Backup & Restore** | Heures | Heures | $ le moins cher | Rien — sauvegardes dans S3, reconstruction lors du sinistre |
| **Pilot Light** | Dizaines de minutes | Minutes–secondes | 9209 | Le cœur seulement : **BD répliquée en continu, serveurs éteints/minimaux** |
| **Warm Standby** | Minutes | Secondes | 9209$ | **Copie complète réduite toujours en marche** → montée en charge lors du sinistre |
| **Multi-Site Active-Active** | ~Zéro | ~Zéro | 92099209 | Pleine capacité dans les deux régions, trafic réel servi |

```text
 Coût  ▲                                   Multi-Site Active-Active
       │                       Warm Standby
       │           Pilot Light
       │  Backup & Restore
       └────────────────────────────────────────▶ RTO/RPO de heures vers ~0
```

Expressions-signaux :

- « **Empreinte DR minimale**, base de données répliquée en continu, calcul lancé seulement lors du sinistre » → **Pilot Light** (la veilleuse est allumée ; la chaudière est éteinte).
- « Une version réduite de l'environnement complet **tourne toujours** » → **Warm Standby**.
- « **Zéro temps d'arrêt**, les deux régions actives » → **Multi-Site Active-Active**.
- « Coût le plus bas, un RTO de plusieurs heures convient » → **Backup & Restore**.

**LE piège : n'achetez pas une meilleure roue de secours que ce que demande la question.** Si le RTO est « quelques heures », Active-Active est faux même s'il est « meilleur » — il échoue au qualificatif de coût.

## La distribution de soutien

| Service | Rôle dans la DR |
|---|---|
| **Aurora Global Database** | Réplication inter-régions, **RPO ~1 seconde, RTO < 1 minute** |
| **DynamoDB Global Tables** | NoSQL multi-région, multi-actif — écritures partout |
| **S3 Cross-Region Replication (CRR)** | Objets copiés vers un bucket d'une autre région |
| **AWS Backup** | **Plans de sauvegarde centralisés, multi-services** (EBS, RDS, DynamoDB, EFS…) + **Vault Lock** pour des sauvegardes immuables |
| **Elastic Disaster Recovery (DRS)** | **Réplication continue au niveau bloc de serveurs** (sur site ou EC2) vers AWS — DR économique pour des serveurs migrés tels quels, RPO secondes / RTO minutes |
| **Route 53 failover routing** | Le health check échoue → le DNS bascule le trafic vers la région de DR |
| **DMS** | Database Migration Service — fait aussi de la réplication continue entre bases de données |

## Comment répondre à toute question de DR

1. Trouvez les **chiffres RPO/RTO** indiqués (ou des mots comme « zéro temps d'arrêt »).
2. **Éliminez** les stratégies qui ne peuvent pas les atteindre.
3. Choisissez la **survivante la moins chère**.

## Patterns de questions

> *"RTO de 10 minutes, RPO de quelques secondes, garder des coûts raisonnables"* → **Warm Standby** (Active-Active fonctionne aussi mais coûte plus ; Pilot Light est trop lent)

> *"DR nécessaire au coût le PLUS BAS ; des heures d'indisponibilité acceptables"* → **Backup & Restore** (la stratégie la moins chère qui respecte un RTO assoupli)

> *"L'application doit survivre à une panne de région avec zéro temps d'arrêt et zéro perte de données"* → **Multi-Site Active-Active** (seule option à RPO/RTO ~zéro)

> *"Base de données répliquée en continu vers la région de DR ; EC2 lancé seulement lors d'un sinistre"* → **Pilot Light** (données cœur actives, calcul éteint)

> *"Gérer et automatiser de façon centralisée les sauvegardes EBS, RDS et DynamoDB dans toute l'organisation"* → **AWS Backup** (un seul service, plans de sauvegarde + vault lock)

> *"DR économique pour 200 serveurs sur site vers AWS"* → **Elastic Disaster Recovery (DRS)** (réplication bloc continue, coût minime jusqu'au basculement)

> *"Base de données relationnelle globale avec RPO inter-régions d'environ 1 seconde"* → **Aurora Global Database** (RPO 1 s, RTO sous la minute)

> *"Router automatiquement les utilisateurs vers la région de secours quand la principale tombe"* → **Route 53 failover routing avec health checks**

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Perte de données max | RPO |
| Temps d'arrêt max | RTO |
| Le moins cher, RTO en heures | Backup & Restore |
| BD répliquée, serveurs éteints | Pilot Light |
| Copie réduite en marche | Warm Standby |
| RPO/RTO zéro, les deux actifs | Multi-Site Active-Active |
| RPO 1 s / RTO <1 min relationnel | Aurora Global Database |
| NoSQL multi-région multi-actif | DynamoDB Global Tables |
| Sauvegardes centralisées multi-services | AWS Backup (+ Vault Lock) |
| Répliquer des serveurs sur site pour la DR | Elastic Disaster Recovery (DRS) |
| Bascule DNS vers la région de DR | Route 53 failover routing |

Vous avez maintenant toute la boîte à outils — il est temps de l'aiguiser contre les astuces préférées de l'examen : les pièges classiques et les combinaisons à connaître.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
