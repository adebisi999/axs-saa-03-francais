# Section 12 : Les autres bases de données (bestiaire de mots-clés)

## L'idée

Pensez à un mur de quincaillerie : cinquante tournevis, chacun existant pour une seule tête de vis. Vous n'avez pas besoin d'en *maîtriser* un seul — il vous suffit de regarder la vis et de saisir le bon manche. Les bases de données spécialisées d'AWS sont ce mur. **Chaque moteur a UN mot-clé d'identification**, et la question d'examen vous tend toujours la vis. Cette section est du pur pattern-matching : mot-clé en entrée, service en sortie.

Mais d'abord, un concept repris de zéro, car il ancre la moitié du bestiaire :

### OLTP vs OLAP

- **OLTP** — OnLine **Transaction** Processing : **beaucoup de petites opérations**. *« Récupérer la commande n°123. » « Mettre à jour l'adresse de cet utilisateur. »* Des millions par jour, chacune touchant quelques lignes. C'est la base de données applicative du quotidien : RDS, Aurora, DynamoDB. Stockage par lignes (on prend tout l'enregistrement d'un coup).
- **OLAP** — OnLine **Analytical** Processing : **peu de scans énormes**. *« Revenu moyen par région et par mois sur cinq ans. »* Une requête lit des milliards de lignes mais seulement 3 colonnes. Les entrepôts spécialisés utilisent un **stockage en colonnes (columnar)** — données stockées colonne par colonne, de sorte que scanner `revenue` ne traîne pas tous les autres champs depuis le disque. Massivement plus rapide pour l'analytique, et les colonnes se compressent magnifiquement.

```text
OLTP (lignes)                      OLAP (colonnes)
[id|nom|region|revenue]  ← 1 ligne [id ][id ][id ]...
 lit tout l'enregistrement          [nom][nom][nom]...
                                    [revenue][revenue]... ← seule colonne lue
```

**LE piège (le péché capital) :** *« des analystes lancent de gros rapports sur la base de production et l'application ralentit. »* Ne jamais exécuter d'analytique sur votre base OLTP de production. La réponse est toujours : déplacer l'analytique vers **Redshift** (ou un Read Replica / Athena, selon le scénario).

### Le bestiaire — un appel chacun

| Service | L'appel d'identification UNIQUE |
|---|---|
| **Redshift** | **Data warehouse.** Mots-clés : *OLAP, BI, analytique, échelle pétaoctet, columnar.* On y charge les données, on y branche Tableau/QuickSight. **Redshift Spectrum** = interroger depuis Redshift des données **restées dans S3** **sans les charger**. **Redshift Serverless** = même entrepôt, sans cluster à gérer, paiement à l'usage. |
| **Athena** | **SQL directement sur des fichiers dans S3.** Entièrement **serverless**, facturé **5 $ par TB scanné**. Mot-clé : *« analyser des logs dans S3 avec SQL, sans infrastructure »*. |
| **Neptune** | **Base de données de graphes.** Des données faites surtout de *relations* : **réseaux sociaux, moteurs de recommandation, réseaux de fraude, graphes de connaissances.** « Amis d'amis » → Neptune. |
| **QLDB** | **Registre (ledger).** Historique **immuable, vérifiable cryptographiquement** — rien ne peut être modifié ni supprimé, jamais, et vous pouvez le *prouver*. **Centralisé** (un seul propriétaire). *(Voir note de correction ci-dessous : service en fin de support.)* |
| **Managed Blockchain** | Comme QLDB mais **décentralisé** — **plusieurs parties** qui ne se font pas confiance effectuent des transactions **sans autorité centrale**. QLDB vs Blockchain = un propriétaire vs plusieurs parties. |
| **Timestream** | Base **time-series** (séries temporelles). **Données de capteurs IoT, télémétrie, métriques DevOps** — mesures horodatées qui arrivent indéfiniment, interrogées par fenêtre de temps. |
| **DocumentDB** | Le mot-clé est littéralement **« MongoDB »**. Base documentaire managée compatible MongoDB. Vous voyez MongoDB → entourez DocumentDB → passez à la suite. |
| **Keyspaces** | Le mot-clé est littéralement **« Cassandra »**. Compatible Apache Cassandra, serverless. |
| **OpenSearch** | **Recherche plein texte / floue** + **analytique de logs avec tableaux de bord** (l'ancien Elasticsearch/Kibana). Cherchez « runing shoes » et trouvez quand même des running shoes. |

> **Notes (corrections) :** (1) **Amazon QLDB** a atteint sa fin de support le 31 juillet 2025 ; AWS recommande de migrer vers **Aurora PostgreSQL** pour les cas d'usage de registre d'audit. L'examen SAA-C03 le mentionne encore parfois comme réponse « ledger immuable centralisé ». (2) **Amazon Timestream for LiveAnalytics** n'est plus ouvert aux nouveaux clients depuis juin 2025 ; l'alternative AWS est **Timestream for InfluxDB**. Le mot-clé « time-series → Timestream » reste valable pour l'examen.

### Les deux comparaisons qui valent 30 secondes de plus

**Athena vs Redshift** — les deux font de l'analytique SQL, alors lequel ?

```text
Données restent dans S3, ad hoc, occasionnel, zéro infra   →  ATHENA
Données chargées dans un entrepôt, BI lourde répétée,
jointures complexes, tableaux de bord toute la journée     →  REDSHIFT
(L'enfant du milieu : interroger S3 DEPUIS votre cluster
 Redshift existant sans charger                            →  SPECTRUM)
```

**Optimisation des coûts Athena** — apparaît presque **mot pour mot** : *« réduire les coûts / améliorer les performances d'Athena »*. Athena facture par TB **scanné**, donc scannez moins :
1. Convertir les fichiers en **formats en colonnes — Parquet ou ORC** (ne lire que les colonnes nécessaires),
2. **Compresser** les données,
3. **Partitionner** (ex. par date, pour que les requêtes sautent les dossiers non pertinents).

Les trois réduisent les octets scannés = facture plus petite. Mémorisez le trio.

**Le pattern combiné OpenSearch :** DynamoDB **ne sait pas faire de recherche floue ou plein texte** (c'est un vestiaire, pas une bibliothécaire). La solution de l'examen : **DynamoDB + Streams → Lambda → OpenSearch** — les écritures atterrissent dans DynamoDB, le flux de changements les copie dans OpenSearch, et les requêtes de recherche vont à OpenSearch.

```text
Application ──écrit──► DynamoDB ──Streams──► Lambda ──indexe──► OpenSearch
     └──────────────recherche floue / plein texte────────────────────┘
```

## Patterns de questions

> *« L'équipe BI a besoin d'un data warehouse à l'échelle pétaoctet pour des requêtes analytiques complexes »* → **Redshift** (OLAP, columnar, conçu pour la BI)

> *« Interroger des données dans S3 depuis le cluster Redshift existant sans les charger »* → **Redshift Spectrum** (étend l'entrepôt dans S3)

> *« Exécuter occasionnellement des requêtes SQL sur des logs ALB/VPC stockés dans S3, installation minimale »* → **Athena** (SQL serverless sur S3)

> *« Réduire les coûts d'Athena et accélérer les requêtes »* → **Parquet/ORC + compression + partitionnement** (la facture = TB scannés, donc scannez moins)

> *« Une application sociale a besoin de recommandations d'amis d'amis / de détecter des réseaux de fraude »* → **Neptune** (relations = graphe)

> *« Historique complet, immuable, vérifiable cryptographiquement d'enregistrements financiers, organisation unique »* → **QLDB** (ledger centralisé — voir note de correction)

> *« Plusieurs entreprises effectuent des transactions sans autorité centrale de confiance »* → **Managed Blockchain** (décentralisé — le contraire de QLDB)

> *« Des millions de relevés de capteurs IoT par minute, analysés par fenêtres de temps »* → **Timestream** (time-series)

> *« Migrer une charge MongoDB vers un service AWS managé »* → **DocumentDB** (correspondance de mot-clé, terminé)

> *« Migrer une charge Cassandra »* → **Keyspaces** (correspondance de mot-clé, terminé)

> *« Un catalogue produit nécessite une recherche plein texte floue, tolérante aux fautes ; les données sont dans DynamoDB »* → **OpenSearch** (via DynamoDB Streams → Lambda ; DynamoDB ne sait pas faire de recherche floue)

> *« Les rapports des analystes ralentissent la base OLTP de production »* → **sortir l'analytique de la prod** — vers Redshift (le péché capital, corrigé)

## Carte de poche (pocket card)

| Mot-clé | Réponse |
|---|---|
| Data warehouse / OLAP / BI / pétaoctet | Redshift |
| Interroger S3 depuis Redshift, sans charger | Redshift Spectrum |
| SQL sur S3, serverless, ad hoc / logs | Athena |
| Réduire le coût d'Athena | Parquet/ORC + compression + partitionnement |
| Graphe / social / réseau de fraude / recommandations | Neptune |
| Ledger immuable vérifiable, centralisé | QLDB (fin de support — voir corrections) |
| Décentralisé, multi-parties, sans autorité centrale | Managed Blockchain |
| Time-series / IoT / télémétrie / métriques | Timestream |
| « MongoDB » | DocumentDB |
| « Cassandra » | Keyspaces |
| Recherche plein texte / floue, tableaux de bord de logs | OpenSearch |
| Analytique qui étouffe la base OLTP de prod | La déplacer — Redshift |

Voilà toutes les bases de la boîte à outils classées par tête de vis. La Section 13 se tourne maintenant vers ce qui lie tous ces services ensemble avec du code : Lambda.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
