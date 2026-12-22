# Section 19 : CloudWatch, CloudTrail et AWS Config

## L'idée

Trois services « surveillent » AWS, et l'examen adore les intervertir : c'est **le trio le plus confondu** du test. Voici la séparation ; une fois comprise, vous ne pourrez plus la rater.

Imaginez un **hôpital**. **CloudWatch**, ce sont les moniteurs au chevet du patient : rythme cardiaque, tension, alarmes quand une valeur franchit un seuil — « **comment va le patient ?** » **CloudTrail**, c'est le registre des visiteurs à l'accueil : qui est entré, ce qu'il a fait, quand, d'où — « **QUI a fait QUOI ?** » **AWS Config**, c'est le dossier médical : l'état du patient *à n'importe quel moment de son histoire*, et sa conformité aux prescriptions du médecin — « **à quoi ça ressemblait au temps T, et est-ce conforme ?** »

En clair : **CloudWatch** = performance et santé (**metrics**, **logs**, **alarms**). **CloudTrail** = **audit des API** — chaque appel d'API vers AWS est enregistré. **AWS Config** = **historique de configuration + conformité** — des instantanés des paramètres de vos ressources dans le temps, vérifiés par des règles.

Lisez le verbe de la question : *lent / élevé / alerte* → CloudWatch. *Qui / supprimé / modifié par qui* → CloudTrail. *À quoi ça ressemblait / est-ce conforme* → Config.

```text
Le verbe de la question     →  Service
────────────────────────────────────────
« est-ce lent / en panne ? » →  CloudWatch
« qui l'a modifié ? »        →  CloudTrail
« c'était quoi / conforme ? »→  Config
```

## CloudWatch — « comment ça va ? »

**Metrics.** Des nombres dans le temps. EC2 envoie par défaut **CPU, réseau et opérations disque** — mais la **MÉMOIRE et l'espace disque utilisé ne sont PAS des métriques par défaut**. Pour les obtenir, il faut installer le **CloudWatch agent** (métriques personnalisées). Piège classique : « alerter quand la mémoire de l'instance dépasse 80 % » → la réponse passe par **l'agent + une métrique personnalisée**, jamais par une métrique par défaut.

**Alarms.** Surveillent une métrique, franchissent un seuil, déclenchent une action : notifier **SNS**, déclencher **Auto Scaling**, ou lancer des **actions EC2** (stop/terminate/recover). Les **Composite alarms** combinent plusieurs alarmes avec AND/OR pour **réduire le bruit d'alertes** — « trop d'alarmes se déclenchent en même temps » → composite alarm.

**Logs.** Les **log groups** (par application) contiennent des **log streams** (par instance/conteneur). Rétention configurable de **1 jour à 10 ans** (par défaut : indéfinie). Trois fonctions puissantes :

- **Metric filters** : transforment un motif de log en métrique — « **compter les lignes ERROR** et alerter au-delà de 100/min » → metric filter + alarm.
- **Logs Insights** : **langage de requête** proche du SQL pour l'analyse interactive des logs.
- **Subscription filters** : envoient les événements de log en **temps réel** vers **Kinesis ou Lambda** — « traiter les logs à mesure qu'ils arrivent » → subscription filter.

Les **Dashboards** sont **multi-Région** — une vue unique pour une application mondiale.

```text
 EC2 / app ──▶ CloudWatch Logs ──▶ Metric filter ──▶ Métrique ──▶ Alarm ──▶ SNS / Auto Scaling
                    │
                    ├──▶ Logs Insights (requêtes interactives)
                    └──▶ Subscription filter ──▶ Kinesis / Lambda (temps réel)
```

## CloudTrail — « QUI a fait QUOI ? »

Chaque appel d'API — clic dans la console, commande CLI, appel SDK — est enregistré : identité, heure, IP source, paramètres.

- **L'historique des événements sur 90 jours est gratuit** et automatique. Pour une rétention plus longue, créez un **Trail → S3** (et faites-en un **multi-region trail** — bonne pratique et réponse favorite).
- Les **Management events** (plan de contrôle : créer/terminer/modifier des ressources) sont journalisés **par défaut**. Les **DATA events** (lectures/écritures **au niveau objet** S3, invocations Lambda) sont **optionnels et payants** — LE piège : *« qui a supprimé l'objet du bucket ? »* → CloudTrail par défaut ne peut pas le dire ; il faut **activer les data events**.
- **Log file integrity validation** : prouver cryptographiquement que les logs n'ont pas été altérés — le mot-clé « forensique / tribunal ».
- **CloudTrail Insights** : détecte une **activité d'API inhabituelle** (pic soudain de TerminateInstances).

## AWS Config — « à quoi ça ressemblait, et est-ce conforme ? »

- Un **configuration recorder** capture les paramètres de vos ressources à chaque changement, ce qui donne une **chronologie** par ressource — « à quoi ressemblait ce security group **mardi dernier** ? » → Config.
- Les **Config rules** (**managées** par AWS ou **personnalisées** via Lambda) évaluent en continu la conformité : « aucun security group ne doit autoriser SSH depuis 0.0.0.0/0 ». Les résultats alimentent un **tableau de bord de conformité**.
- **Auto-remediation** : une ressource non conforme peut déclencher un **document SSM Automation** pour se corriger — « fermer automatiquement le SSH ouvert au monde » → **Config rule + remediation action**.

**LE piège : Config n'empêche RIEN.** Il **détecte** et (éventuellement) corrige *après coup*. Si la question dit « **empêcher** les utilisateurs de faire X » → ce sont les **SCP** (ou IAM), pas Config.

**One-liner X-Ray :** **traçage** distribué entre microservices — suit une requête à travers chaque saut. *« Quel microservice ajoute de la latence ? »* → **X-Ray** (pas CloudWatch — CloudWatch dit qu'*un* service est lent ; X-Ray dit *quel saut* de la chaîne de requête).

## Patterns de questions

> *« Déterminer qui a terminé une instance EC2 de production la semaine dernière. »* → **CloudTrail** (audit API = qui a fait quoi).

> *« Alerter quand l'utilisation mémoire de l'application dépasse 80 % sur EC2. »* → **CloudWatch agent + métrique personnalisée + alarm** (la mémoire n'est pas une métrique par défaut).

> *« Déclencher une alarme quand l'application journalise plus de 100 lignes ERROR en 5 minutes. »* → **Metric filter sur CloudWatch Logs + alarm**.

> *« Montrer la configuration d'un security group à mardi dernier, et signaler tout SG autorisant SSH depuis Internet. »* → **AWS Config** (chronologie + règle managée).

> *« Corriger automatiquement les security groups non conformes sans intervention manuelle. »* → **Config rule + remédiation SSM Automation**.

> *« Une requête traverse 10 microservices ; trouver lequel est lent. »* → **X-Ray** (traçage distribué).

> *« Traiter les entrées de log en temps réel à mesure qu'elles sont écrites. »* → **CloudWatch Logs subscription filter → Kinesis/Lambda**.

> *« Identifier qui a téléchargé un objet S3 précis. »* → **CloudTrail data events** (niveau objet = optionnel, coût supplémentaire).

> *« Conserver les enregistrements d'activité API 7 ans, avec preuve d'intégrité. »* → **Trail → S3 + log file integrity validation** (l'historique gratuit ne dure que 90 jours).

> *« Empêcher quiconque dans l'organisation de désactiver CloudTrail. »* → **SCP** (Config détecte ; SCP empêche).

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| Performance, santé, alarmes | CloudWatch |
| Qui a fait quoi / audit API | CloudTrail |
| Historique de config / conformité | AWS Config |
| Métrique mémoire ou espace disque EC2 | CloudWatch agent (pas par défaut) |
| Compter un motif de log → alarme | Metric filter |
| Interroger les logs de façon interactive | Logs Insights |
| Streaming de logs en temps réel | Subscription filter → Kinesis/Lambda |
| Trop d'alarmes / bruit | Composite alarm |
| « Qui » au niveau objet S3 | CloudTrail data events (optionnel) |
| Logs au-delà de 90 jours | Trail → S3, multi-region |
| Logs infalsifiables | Log file integrity validation |
| Pic d'API inhabituel | CloudTrail Insights |
| Correction auto de non-conformité | Config + remédiation SSM |
| EMPÊCHER des actions | SCP (jamais Config) |
| Tracer entre microservices | X-Ray |

Maintenant vous savez qui surveille la maison — reste à savoir qui détient les clés : KMS et CloudHSM.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
