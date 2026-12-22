# Section 6 : VPC — Virtual Private Cloud

## L'idée

Un VPC est votre propre **parcelle privée et clôturée du cloud AWS** — un réseau qui vous appartient entièrement. Pensez-y comme à l'achat d'un terrain dans une immense ville : vous décidez du tracé des rues (plages d'IP), vous construisez des pièces (subnets), vous décidez quelles pièces ont une porte sur la rue (accès à Internet), et vous embauchez des gardiens pour contrôler qui entre et sort (security groups et NACLs). Rien n'entre ni ne sort à moins que *vous* n'ayez construit une porte pour cela.

C'est le **plus gros sujet de l'examen SAA-C03** — les questions de réseau sont partout, et elles se reconnaissent très bien par motifs une fois le modèle mental en place. Construisons-le donc.

## Des boîtes dans des boîtes

Tout, au pays des VPC, s'emboîte :

```text
┌──────────────── Région AWS (ex. us-east-1) ──────────────────┐
│  ┌──────────────── VPC  10.0.0.0/16 ────────────────────┐    │
│  │  ┌──── AZ-a ──────────────┐  ┌──── AZ-b ───────────┐ │    │
│  │  │ Subnet public          │  │ Subnet public       │ │    │
│  │  │  10.0.1.0/24           │  │  10.0.2.0/24        │ │    │
│  │  │  [web EC2]  [NAT GW]   │  │  [web EC2] [NAT GW] │ │    │
│  │  ├────────────────────────┤  ├─────────────────────┤ │    │
│  │  │ Subnet privé           │  │ Subnet privé        │ │    │
│  │  │  10.0.11.0/24          │  │  10.0.12.0/24       │ │    │
│  │  │  [app EC2]  [database] │  │  [app EC2] [db]     │ │    │
│  │  └────────────────────────┘  └─────────────────────┘ │    │
│  │            ▲ Internet Gateway (IGW) — la porte d'entrée │    │
│  └────────────┼──────────────────────────────────────────┘    │
└───────────────┼───────────────────────────────────────────────┘
                ▼  Internet
```

- **Région > VPC > subnets > instances.** Un VPC vit dans UNE région ; un **subnet vit dans UNE Availability Zone** (donc multi-AZ = plusieurs subnets).
- **Les route tables sont les panneaux routiers.** Chaque subnet a une route table qui dit « le trafic pour X passe par Y ». Changez les panneaux, changez le réseau.

## Public contre privé : tout est dans la route

- Une **Internet Gateway (IGW)** est la **porte d'entrée bidirectionnelle** du VPC — le trafic peut sortir ET Internet peut entrer (vers les IP publiques).
- **LA définition** — mémorisez-la exactement : un subnet est **public** si sa route table contient une route vers l'IGW (`0.0.0.0/0 → igw-xxx`). Pas de route IGW = **privé**. C'est tout. Pas le nom, pas les IP — la route.

### NAT Gateway — la porte à sens unique sortant

Les instances privées ont tout de même besoin de télécharger des correctifs et d'appeler des API externes. Voici la **NAT Gateway** (Network Address Translation). Imaginez une **réceptionniste qui poste le courrier de tout l'immeuble** : elle prend votre lettre, **remplace l'adresse de l'expéditeur par celle de l'accueil de l'immeuble**, et **se souvient de qui a demandé** — de sorte que lorsque la réponse arrive, elle la remet à la bonne personne. Mais un inconnu ne peut pas venir lui poster une lettre *À* votre intention ; si personne à l'intérieur ne l'a demandée, elle la jette.

Voilà le NAT : **les instances privées peuvent initier du trafic sortant vers Internet ; Internet ne peut jamais initier du trafic entrant.**

Verrouillez ces faits :

- La NAT Gateway **vit DANS un subnet public** — elle a elle-même besoin de la route IGW pour joindre Internet. Les subnets privés routent ensuite `0.0.0.0/0 → nat-xxx`.
- Une NAT Gateway est **par AZ**. LE piège : une NAT Gateway partagée par toutes les AZ = un point de défaillance unique caché — si son AZ tombe, tous les subnets privés perdent Internet. *« Rendre le NAT hautement disponible »* → **une NAT Gateway par AZ**, chaque subnet privé routant vers celle de sa propre AZ.
- La NAT Gateway est **gérée, se met à l'échelle automatiquement (jusqu'à 100 Gbps), sans security group sur elle**, facturée à l'heure + au GB.
- **NAT Instance** = la version héritée « fait maison » : une instance EC2 qui fait du NAT. Elle PEUT avoir un security group, vous la gérez/corrigez/dimensionnez vous-même, et — LA réponse NAT-instance — vous devez **désactiver le source/destination check** (EC2 abandonne normalement le trafic qui ne lui est pas adressé ; un NAT transfère le trafic des autres, donc la vérification doit disparaître).
- IPv6 n'a pas de NAT (toute adresse IPv6 est publique). L'équivalent IPv6 du « sortant uniquement » est l'**egress-only Internet Gateway**. *« Des instances IPv6 ont besoin d'un accès sortant à Internet mais pas d'entrant »* → egress-only IGW.

## L'essentiel du CIDR

La notation CIDR (Classless Inter-Domain Routing) comme `10.0.0.0/16` signifie « les 16 premiers bits sont fixes ; le reste est à vous » — /16 ≈ 65 536 adresses, /24 = 256.

- Le CIDR d'un VPC va de **/16 (le plus grand) à /28 (le plus petit)**.
- **AWS réserve 5 adresses IP dans chaque subnet** (réseau, routeur, DNS, usage futur, broadcast) — un /24 vous donne 251 utilisables, pas 256.
- **Règle de non-chevauchement** : les VPC que vous voulez connecter (peering, TGW, VPN vers le site) doivent avoir des **CIDR sans chevauchement**. Planifiez les plages dès le départ ; on ne peut pas faire du peering entre 10.0.0.0/16 et 10.0.0.0/16.

## Les deux gardiens : Security Groups contre NACLs

Deux pare-feu, postes différents, mémoires différentes :

| | Security Group (SG) | Network ACL (NACL) |
|---|---|---|
| Garde | L'**instance** (son interface réseau) | La frontière du **subnet** |
| État | **STATEFUL** — se souvient | **STATELESS** — sans mémoire |
| Règles | **Allow uniquement** (deny par défaut) | Allow **et DENY** |
| Ordre | Toutes les règles évaluées ensemble | **Numérotées**, la plus basse d'abord, la première correspondance gagne |
| Peut référencer | **D'autres SG** | Uniquement des blocs CIDR |

- **Stateful** = une réceptionniste **avec de la mémoire** : si elle a laissé sortir votre requête, elle laisse automatiquement entrer la réponse. Avec les SG, on n'écrit jamais de règle pour le trafic retour.
- **Stateless** = un gardien de portail **sans mémoire** : il a contrôlé la requête sortante, mais la réponse est pour lui une parfaite inconnue — elle nécessite **sa propre règle explicite**. Les réponses reviennent sur des **ports éphémères (1024–65535)**, donc les NACLs ont besoin d'une autorisation sortante (et entrante, pour le sens inverse) pour cette plage. LE piège : *« les requêtes sortent mais les réponses ne reviennent jamais »* → **il manque à la NACL la règle sortante pour les ports éphémères**.
- **Référencement de SG** : au lieu d'IP, une règle de SG peut dire « autoriser le port 3306 **depuis le security group de la couche applicative** ». *« Seuls les serveurs d'application peuvent joindre la base de données »* → **le SG de la DB autorise l'entrant depuis le SG de l'application** — élégant, survit aux changements d'IP.
- Les SG **ne peuvent pas refuser**. LE piège : *« bloquer le trafic d'une IP malveillante précise »* → **règle DENY de NACL** (un SG n'a physiquement pas de bouton deny).

## VPC Endpoints — des couloirs privés vers les services AWS

Normalement, une instance privée appelant S3 sortirait par NAT → Internet → S3. Gaspillage et exposition. Les VPC Endpoints permettent d'atteindre les services AWS **sans quitter le réseau AWS** :

| | Gateway Endpoint | Interface Endpoint (PrivateLink) |
|---|---|---|
| Services | **S3 et DynamoDB UNIQUEMENT** | Presque **n'importe quel** service AWS (+ SaaS) |
| Coût | **GRATUIT** | Payant (à l'heure + au GB) |
| Comment | Une **entrée dans la route table** | Une **ENI** (carte réseau privée) dans votre subnet |
| Portée | **Locale au VPC uniquement** — PAS utilisable depuis des VPC en peering ni depuis le site | **EST joignable** via peering / Transit Gateway / VPN |

- *« Une EC2 privée doit atteindre S3, la façon la moins chère / la plus sécurisée »* → **Gateway Endpoint**, PAS une NAT Gateway. (Le NAT facture au GB ; les Gateway Endpoints sont gratuits.) Cette question est pratiquement garantie.
- Comme les Interface Endpoints fonctionnent à travers peering/TGW/VPN, le **schéma d'endpoints centralisés** les place dans un VPC partagé que de nombreux VPC utilisent. Et oui — il existe un **endpoint *interface* S3** précisément pour le cas *« des serveurs sur site ont besoin d'un accès privé à S3 »*, puisque le Gateway n'est pas joignable depuis le site.

## Connecter des VPC : trois outils très différents

### VPC Peering — un câble 1:1

Un lien privé direct entre exactement deux VPC (inter-comptes et inter-régions fonctionnent très bien).

- **NON transitif** : A↔B et B↔C ne donne PAS A↔C. Chaque paire a besoin de son propre peering + entrées de route table.
- **Aucun chevauchement de CIDR autorisé.**
- Peu coûteux (gratuit à créer ; vous payez le transfert de données). Parfait pour **2 à 3 VPC**.
- Le calcul du maillage le tue : un maillage complet de n VPC = **n(n−1)/2** connexions. **10 VPC = 45 peerings.** 25 VPC = 300. Personne ne gère ça → …

### Transit Gateway (TGW) — le hub

Un **routeur en étoile (hub-and-spoke)** régional : on y attache des VPC, des **Site-to-Site VPN et Direct Connect**, et tout peut communiquer de façon **transitive** à travers le hub — un seul attachement par VPC au lieu d'un maillage.

- Partageable **entre comptes avec AWS RAM** (Resource Access Manager).
- **Peering de TGW entre régions** pour un réseau mondial.
- **Le seul service AWS qui supporte le multicast**.
- Les **route tables par attachement** permettent de segmenter : p. ex. les VPC de prod ne peuvent pas atteindre les VPC de dev bien que tous deux soient accrochés au hub.
- Mot-clé : *« de nombreux VPC (et/ou le site) doivent communiquer, gestion minimale »* → **Transit Gateway**. « Nombreux » commence vers 4+ ; à 25 ce n'est même plus une question.

### PrivateLink — une fenêtre de service, pas un mariage de réseaux

Peering/TGW **fusionnent les réseaux** — tout peut atteindre tout. PrivateLink ouvre au contraire **une seule fenêtre de service** : le fournisseur place un **NLB** devant son application et crée un **endpoint service** ; les consommateurs créent un **interface endpoint** dans leur propre VPC et atteignent *ce seul service, dans un seul sens, et rien d'autre*.

- **Les CIDR qui se chevauchent ne posent aucun problème** (pas de routage entre réseaux — ce n'est qu'une ENI).
- Passe à l'échelle de **milliers de VPC consommateurs** sans prolifération de route tables.
- Mots-clés : *« un fournisseur SaaS expose un service à de nombreux VPC clients »*, *« le partenaire ne doit accéder qu'à UNE API, pas à tout notre réseau »* → **PrivateLink**.

Sélecteur rapide : **2–3 VPC, accès réseau complet → Peering. Nombreux VPC + VPN/DX, transitif → TGW. Exposer un service, sans fusion de réseaux, CIDR qui se chevauchent → PrivateLink.**

## Observabilité et accès d'administration

- **VPC Flow Logs** capturent les **métadonnées** du trafic — IP source/destination, port, protocole, **ACCEPT ou REJECT** — vers CloudWatch Logs ou S3. Pas le contenu des paquets. À utiliser pour *« pourquoi cette connexion échoue ? »* (cherchez les REJECT → un SG/une NACL bloque) et l'analyse de sécurité. Besoin des **paquets complets** ? C'est **Traffic Mirroring** (copie les paquets vers une appliance d'inspection).
- **Bastion host** = une **machine de rebond EC2 faite maison dans un subnet public** : on s'y connecte en SSH, puis on rebondit vers les instances privées. Vous la construisez, la corrigez et la gardez. La chaîne de SG : le SG du bastion autorise le port 22 **depuis votre seule IP d'entreprise** ; le SG des instances privées autorise le 22 **depuis le SG du bastion**.
- **SSM Session Manager** = la réponse moderne : un accès shell via l'agent Systems Manager — **pas de port 22 ouvert, pas d'IP publique, pas de bastion, chaque session journalisée** (CloudTrail/S3). LE départage : *« la façon LA PLUS sécurisée d'administrer des instances privées »* → **Session Manager**, pas un bastion.
- **VPC Sharing (via RAM)** : un compte possède le VPC, d'autres comptes lancent des ressources dans ses subnets — **plusieurs comptes, un seul réseau**, sans peering. *« Une équipe réseau centrale, des comptes d'application qui déploient dans des subnets partagés »* → VPC sharing.

## Modèles de questions

> *« Bloquer tout le trafic d'une adresse IP précise »* → **Règle deny de NACL** (les security groups ne peuvent pas refuser)

> *« Seule la couche applicative peut se connecter à la base de données »* → **Le security group de la DB autorise l'entrant depuis le SG de la couche applicative** (référence SG-à-SG)

> *« Une EC2 privée doit accéder à S3 en privé au coût le plus bas »* → **Gateway VPC Endpoint** (gratuit — la NAT Gateway est le leurre coûteux)

> *« 25 VPC plus le site via VPN doivent tous communiquer »* → **Transit Gateway** (maillage de peering = 300 connexions ; TGW est le hub)

> *« Exposer une application à un VPC partenaire ; les plages CIDR se chevauchent »* → **PrivateLink** (NLB + endpoint service ; le chevauchement n'a pas d'importance)

> *« Une seule NAT Gateway — rendre la conception hautement disponible »* → **Une NAT Gateway par AZ**, chaque subnet privé routant vers celle de sa propre AZ

> *« Des instances privées doivent télécharger les mises à jour de l'OS »* → **NAT Gateway dans le subnet public** + route privée `0.0.0.0/0 → NAT`

> *« La façon la plus sécurisée pour les admins d'accéder aux instances privées »* → **SSM Session Manager** (pas de port 22, pas de bastion, entièrement journalisé)

> *« Déterminer pourquoi le trafic vers une instance est rejeté »* → **VPC Flow Logs** (les métadonnées montrent ACCEPT/REJECT ; paquets complets = Traffic Mirroring)

> *« Des instances IPv6 seules ont besoin d'un accès sortant à Internet, pas d'entrant »* → **Egress-only Internet Gateway** (le « NAT » d'IPv6)

> *« L'instance NAT a cessé de transférer le trafic »* → **Désactiver le source/destination check**

> *« Les requêtes sortantes réussissent mais les réponses n'arrivent jamais »* → **Il manque à la NACL la règle sortante pour les ports éphémères (1024–65535)** (stateless !)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Définition d'un subnet public | Route vers l'IGW |
| Internet sortant uniquement pour un subnet privé | NAT Gateway (dans un subnet public) |
| Haute disponibilité du NAT | Une NAT Gateway par AZ |
| Correction d'une NAT instance | Désactiver le source/dest check |
| IPv6 sortant uniquement | Egress-only IGW |
| IP réservées par subnet | 5 |
| Taille du CIDR d'un VPC | /16 à /28 |
| Bloquer une IP précise | NACL (deny) |
| Stateful / niveau instance | Security Group |
| Stateless / niveau subnet / ports éphémères | NACL |
| Contrôle d'accès de couche à couche | SG référençant un autre SG |
| S3/DynamoDB privé + gratuit | Gateway Endpoint |
| Endpoint joignable depuis le site / un VPC en peering | Interface Endpoint (PrivateLink) |
| 2–3 VPC, accès complet | VPC Peering (non transitif !) |
| Nombreux VPC + VPN/DX, hub transitif | Transit Gateway (RAM pour partager, seul multicast) |
| Un service, CIDR qui se chevauchent, SaaS | PrivateLink (NLB + endpoint service) |
| Métadonnées du trafic, accept/reject | Flow Logs |
| Capture complète de paquets | Traffic Mirroring |
| Accès d'administration le plus sécurisé | SSM Session Manager |
| Un réseau, plusieurs comptes | VPC Sharing via RAM |

Vous possédez maintenant le réseau — viennent ensuite les routes qui y mènent depuis le monde extérieur : Route 53, Direct Connect et Site-to-Site VPN, plus les load balancers de la Section 5 qui se tiennent à ses portes publiques.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
