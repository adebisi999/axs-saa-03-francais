# Section 17 : SQS, SNS et Kinesis — le bloc messagerie

## L'idée

Cette section est l'une des **plus grosses sources de questions** de l'examen ; construisons-la depuis zéro.

Imaginez que votre couche web appelle **directement** votre processeur de commandes :

```text
[Serveur web] --(appel synchrone)--> [Processeur de commandes]
```

Trois façons dont cela vous fait mal :
1. **Le sablier** : le processeur est lent → le client fixe une roue de chargement.
2. **Commandes perdues** : le processeur plante en plein appel → la commande s'évapore.
3. **La noyade** : pic du Black Friday → le processeur reçoit 100 fois plus de trafic et s'effondre.

Mettez maintenant un **tampon** entre les deux :

```text
[Serveur web] --> [ FILE :  msg | msg | msg ] --> [Processeur de commandes]
   (« OK ! » instantané)  (retient tout)           (travaille à son rythme)
```

Un seul tampon règle les trois problèmes : la couche web répond instantanément, les messages survivent aux pannes parce qu'ils reposent en sécurité dans la file, et les pics allongent simplement la file au lieu de tuer le worker. C'est le **découplage** (decoupling), et l'analogie qui illustre toute la section : SQS est une **boîte aux lettres** (les lettres attendent que vous les releviez), SNS est un **mégaphone** (tous ceux à portée de voix l'entendent *maintenant*, puis c'est fini), et Kinesis est une **rivière** (beaucoup de gens sur la berge lisent la même eau, et vous pouvez remonter le courant pour relire).

## SQS — la boîte aux lettres (file, PULL, un message → UN worker)

**SQS (Simple Queue Service)** : les producteurs y déposent des messages ; les consommateurs les **tirent (pull)**. Chaque message est traité par **exactement un worker** — une fois que quelqu'un prend la lettre dans la boîte, elle est à lui.

**Visibility timeout** — la mécanique que l'examen adore :
- Quand un worker lit un message, celui-ci est **caché, pas supprimé** (par défaut **30 secondes**).
- Le worker termine → il le supprime explicitement. Le worker **plante** → le timeout expire → le message **réapparaît** pour un autre worker. C'est votre retry intégré.
- **LE piège : « les messages sont traités deux fois ».** Cause : le traitement dure plus longtemps que le visibility timeout, donc le message réapparaît alors que le worker n°1 travaille encore dessus. Correctif : **augmenter le visibility timeout.**

Autres faits SQS :
- **DLQ (Dead-Letter Queue)** : un « message empoisonné » qui échoue sans cesse est déplacé vers une file annexe après **MaxReceiveCount** tentatives — on inspecte les échecs sans encombrer la file principale.
- **Long polling** (jusqu'à **20 secondes**) : le consommateur attend les messages au lieu de marteler des requêtes de lecture à vide. « Réduire le coût / les réponses vides du polling » → **long polling**.
- **Taille max d'un message : 256 Ko.** Pour des charges plus grosses → **stocker dans S3, envoyer un pointeur** dans le message. *(Correction : la limite actuelle est de 1 Mio ; voir le fichier de corrections. Le pattern « S3 + pointeur » reste la réponse d'examen au-delà de la limite.)*
- **Rétention : 4 jours par défaut, 14 jours max.** Ce n'est pas une base de données — relevez votre courrier.
- **Standard vs FIFO** :

| | Standard | FIFO |
|---|---|---|
| Débit | **Illimité** | **300 msg/s** (3 000 avec batching ; plus en mode high throughput) |
| Livraison | **At-least-once** (doublons possibles) | **Exactly-once** |
| Ordre | Au mieux (best-effort) | **Ordre strict** |
| Déclencheur | Choix par défaut | « L'ordre compte » / « pas de doublons » |

- Pattern classique : **Auto Scaling Group de workers dimensionné sur la profondeur de la file** (métrique CloudWatch `ApproximateNumberOfMessagesVisible`) — la file s'allonge, plus de workers apparaissent.

## SNS — le mégaphone (PUSH, un → PLUSIEURS)

**SNS (Simple Notification Service)** : vous publiez un message vers un **topic**, et SNS le **pousse** à TOUS les **abonnés** simultanément — **Lambda, SQS, endpoints HTTP, e-mail, SMS, notifications push mobiles**.

Nature critique : **SNS ne stocke rien.** C'est un **mégaphone, pas une boîte aux lettres** — si un abonné est hors service au moment du cri, il rate le message. Le **filtrage de messages** permet à chaque abonné de ne recevoir que les messages correspondant à une politique (p. ex. la facturation ne reçoit que `order_type: refund`).

**LE pattern de fan-out** — le chouchou de l'examen :

```text
                        +--> [SQS : file analytics] --> workers analytics
[Service commandes] --> [Topic SNS]
                        +--> [SQS : file fulfillment] --> workers d'expédition
                        +--> [SQS : file fraude]      --> vérificateur de fraude
```

SNS → **plusieurs files SQS**. Pourquoi pas SNS seul ? **Durabilité** : si le service de fraude est arrêté pendant une heure, sa **file garde les messages** jusqu'à son retour. Règle pratique : **jamais SNS seul quand la fiabilité compte — faites un fan-out vers SQS.**

## Kinesis Data Streams — la rivière

**Streaming temps réel** avec deux superpouvoirs que SQS n'a tout simplement pas :
1. **PLUSIEURS consommateurs lisent les MÊMES données** (dans SQS, un worker prend le message et il disparaît ; dans la rivière, tout le monde sur la berge voit la même eau).
2. **REPLAY** : les données sont conservées (**24 heures par défaut, jusqu'à 365 jours**) — on rembobine et on retraite.

L'unité de capacité = le **shard** : **1 Mo/s en entrée, 2 Mo/s en sortie**, et **l'ordre est garanti par shard** (la clé de partition détermine le shard). Plus de débit = plus de shards.

Les coups de grâce de Kinesis face à SQS : **« retraiter les données d'hier »** ou **« deux applications doivent lire le même flux »** → Kinesis Data Streams, jamais SQS.

## Kinesis Data Firehose — le camion de livraison

*(Depuis 2024, le service s'appelle **Amazon Data Firehose** ; l'examen peut encore dire « Kinesis Data Firehose ».)* Streams est une rivière ; **Firehose** est un camion de livraison sur horaire : **quasi temps réel (~60 secondes de buffering par défaut)**, **ZÉRO code, entièrement managé**, et il livre à des destinations prédéfinies : **S3, Redshift, OpenSearch, Splunk** (plus une **transformation Lambda** optionnelle en route).

Expression déclencheuse : **« envoyer un flux dans S3 avec le MOINDRE effort opérationnel / sans code »** → **Firehose**. Si la réponse exige des consommateurs personnalisés ou du replay → Streams.

## Amazon MQ — le broker du lift-and-shift

Une application on-premises existante qui parle des **protocoles de broker ouverts — MQTT, AMQP, JMS, STOMP** (RabbitMQ / ActiveMQ) ? La réécrire pour SQS/SNS est du travail. **Amazon MQ** = RabbitMQ/ActiveMQ managés, pour un **lift-and-shift sans changement de code**. Des noms de protocoles dans la question = Amazon MQ.

## Tableau de décision à quatre (cinq) voies

| Service | Modèle | Consommateurs | Stockage/Replay | À choisir quand |
|---|---|---|---|---|
| **SQS** | File, PULL | UN par message | 4–14 jours, pas de replay après suppression | Découpler, absorber les pics, répartir le travail |
| **SNS** | Pub/sub, PUSH | PLUSIEURS, tous en même temps | **Aucun** | Notifier plusieurs systèmes instantanément (fan-out vers SQS pour la durabilité) |
| **Kinesis Streams** | Flux (rivière) | PLUSIEURS lisent les MÊMES données | 24 h–365 j, **rejouable** | Analytique temps réel, plusieurs lecteurs, retraitement |
| **Firehose** | Tuyau de livraison | Destinations fixes | Buffer ~60 s | Déverser des flux dans S3/Redshift/OpenSearch/Splunk, zéro code |
| **Amazon MQ** | Broker traditionnel | Selon le protocole | Sémantique du broker | Migration MQTT/AMQP/JMS, sans changement de code |

## Patterns de questions

> *« La couche web est submergée par des pics de trafic ; des commandes sont perdues »* → **SQS + groupe de workers Auto Scaling** (la file absorbe le pic, les workers s'adaptent à la profondeur)
> *« Les messages doivent être traités dans un ordre strict, sans doublons »* → **SQS FIFO** (ordre + exactly-once ; retenir le plafond 300/3 000 msg/s)
> *« Un événement doit notifier trois systèmes en aval, et aucun ne doit le rater même s'il est temporairement hors service »* → **SNS fan-out vers plusieurs files SQS** (les files conservent les messages pour les services endormis)
> *« Certains messages SQS sont traités deux fois »* → **Augmenter le visibility timeout** (le traitement dépasse la fenêtre de masquage)
> *« Des messages qui échouent à répétition bloquent la file »* → **Dead-Letter Queue avec MaxReceiveCount** (mettre en quarantaine les messages empoisonnés)
> *« Analytique clickstream : deux applications doivent consommer les mêmes données temps réel, avec la possibilité de retraiter celles d'hier »* → **Kinesis Data Streams** (plusieurs consommateurs + replay = ses deux coups de grâce)
> *« Envoyer la télémétrie IoT dans S3 avec le minimum de charge opérationnelle, sans code personnalisé »* → **Kinesis Data Firehose** (camion de livraison sans code vers S3)
> *« Réduire le coût des consommateurs qui interrogent une file souvent vide »* → **Long polling (20 s)** (moins de réceptions à vide)
> *« Migrer une application RabbitMQ/ActiveMQ on-premises utilisant AMQP/JMS/MQTT sans la réécrire »* → **Amazon MQ** (noms de protocoles = MQ)
> *« Les charges de messages dépassent la limite SQS »* → **Stocker dans S3, envoyer un pointeur** (S3 + pointeur)
> *« Chaque abonné ne doit recevoir que certains types de messages d'un topic »* → **Filtrage de messages SNS** (politique de filtre par abonnement)

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| Découpler / absorber les pics | SQS |
| Un message → un worker, PULL | SQS |
| Traité deux fois | Augmenter le visibility timeout (30 s par défaut) |
| Messages empoisonnés | DLQ + MaxReceiveCount |
| Coût du polling à vide | Long polling (20 s) |
| Ordre strict + exactly-once | FIFO (300 / 3 000 msg/s) |
| Message trop gros | S3 + pointeur |
| Rétention | 4 jours par défaut / 14 max |
| Un → plusieurs, PUSH, instantané | SNS (ne stocke rien) |
| Notifier plusieurs, durablement | SNS → plusieurs SQS (fan-out) |
| Plusieurs consommateurs, mêmes données, replay | Kinesis Data Streams (24 h–365 j) |
| Débit d'un shard | 1 Mo/s en entrée, 2 Mo/s en sortie, ordre par shard |
| Flux → S3, zéro code, ~60 s | Firehose (S3/Redshift/OpenSearch/Splunk) |
| MQTT / AMQP / JMS / RabbitMQ | Amazon MQ |
| Workers dimensionnés sur la profondeur de la file | ASG + métrique CloudWatch de la file |

Chaque architecture que vous avez construite jusqu'ici — conteneurs, applications Beanstalk, backends API Gateway — devient indestructible dès que vous glissez l'un de ces tampons entre ses éléments ; le découplage est le superpouvoir discret derrière presque toute bonne réponse du SAA-C03.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
