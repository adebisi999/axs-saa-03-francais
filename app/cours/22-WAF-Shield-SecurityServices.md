# Section 22 : WAF, Shield et le zoo des services de sécurité

## L'idée

Imaginez votre application comme une boîte de nuit. Le trafic afflue d'Internet — la plupart amical, une partie tentant de faire passer une injection SQL par l'entrée, une autre étant une foule de 10 millions de bots qui veulent piétiner l'accueil. AWS vous donne une **équipe de sécurité en couches** : un videur intelligent à la porte qui lit chaque pièce d'identité (WAF), des forces anti-émeute pour les foules (Shield), un chef de la sécurité qui s'assure que *chaque* club de votre chaîne applique la même politique d'entrée (Firewall Manager), et toute une arrière-salle de détectives qui scrutent les caméras (GuardDuty, Macie, Inspector et consorts).

L'examen adore cette section car c'est surtout un **jeu d'association** : lisez le scénario, nommez le bon membre de l'équipe. Faisons connaissance.

### WAF — le videur de la couche 7

**AWS WAF** (Web Application Firewall) travaille en **couche 7** — la couche application — c'est-à-dire qu'il *lit réellement les requêtes HTTP* : URL, en-têtes, chaînes de requête, corps. Rappel de jargon : la « couche 7 » est le sommet du modèle OSI, là où vit HTTP ; les couches 3/4 sont les paquets IP bruts et les connexions TCP.

Parce que WAF lit le HTTP, il attrape ce qu'un pare-feu de paquets ne verrait jamais :

| Type de règle | Ce qu'elle attrape |
|---|---|
| **Règles SQL injection** | `' OR 1=1 --` caché dans un champ de formulaire |
| **Règles XSS** | Cross-Site Scripting — balises `<script>` malveillantes dans une saisie |
| **Rate-based rules** | Trop de requêtes **par IP** sur une fenêtre de 5 minutes (par défaut ; fenêtre configurable) → bloquer cette IP |
| **Geo-match** | Bloquer ou autoriser par pays |
| **IP sets** | Listes explicites d'adresses IP autorisées/refusées |
| **Managed rule groups** | Packs de règles prêts à l'emploi d'AWS/éditeurs (p. ex. le jeu de base **OWASP Top 10**) |

**Or de l'examen :** *« limiter le débit de requêtes par IP »* → **WAF rate-based rule**. À chaque fois.

Et une belle fonction de test : le **Count mode** — la règle *compte* les correspondances au lieu de bloquer, ce qui permet de tester des règles sur le trafic de production sans casser les vrais utilisateurs. « Évaluer une nouvelle règle sans impacter les utilisateurs » → Count mode.

**Où WAF peut-il s'attacher ?** Uniquement à des **frontaux de couche 7** :

```text
        WAF peut s'attacher à :          WAF NE PEUT PAS s'attacher à :
  ┌──────────────────────────┐         ┌─────────────────────┐
  │  CloudFront              │         │  NLB  (couche 4 !)   │
  │  ALB                     │         │  EC2 directement     │
  │  API Gateway             │         │  Route 53            │
  │  AppSync                 │         └─────────────────────┘
  │  Cognito User Pools      │
  │  (et aussi App Runner,   │
  │   Verified Access)       │
  └──────────────────────────┘
```

LE piège : *« attacher WAF à un Network Load Balancer »* → **impossible**. NLB est en couche 4 (TCP) — il n'analyse jamais le HTTP, donc un pare-feu de couche 7 n'a rien à lire. WAF a besoin d'un frontal L7 : **CloudFront, ALB, API Gateway, AppSync ou Cognito**.

### Shield — les forces anti-émeute (DDoS)

**DDoS** = Distributed Denial of Service — des milliers de machines vous inondent de trafic pour vous mettre hors ligne.

- **Shield Standard** : **gratuit, automatique, pour tous**. Protège contre les attaques courantes de **couches 3/4** (SYN floods, réflexion UDP). Vous l'avez déjà — rien à activer.
- **Shield Advanced** : **~3 000 $/mois** (engagement d'un an). Ajoute une **protection DDoS de couche 7**, une **équipe de réponse DDoS 24h/24 (DRT, aujourd'hui nommée Shield Response Team, SRT)** d'experts humains joignables en pleine attaque, et la **protection des coûts** — AWS rembourse les frais de mise à l'échelle causés par l'attaque.

**Moyen mnémotechnique :** toute question mentionnant **DDoS L7, aide d'experts ou remboursement du scaling causé par une attaque** → **Shield Advanced**. Un simple « se protéger des DDoS courants sans frais » → **Shield Standard** (déjà actif).

### Firewall Manager — le chef de la sécurité de toute la chaîne

Vous avez 50 comptes AWS dans une **AWS Organization**. Vous voulez que chaque ALB de chaque compte — y compris les comptes créés *le mois prochain* — reçoive automatiquement vos règles WAF. À la main ? Cauchemar. **AWS Firewall Manager** est le **gestionnaire central de politiques** : définissez les politiques de sécurité une fois (règles WAF, Shield Advanced, règles de Security Group, règles Network Firewall) et il les **applique automatiquement dans toute l'organisation**, y compris aux **nouveaux comptes et nouvelles ressources dès leur apparition**.

**Prérequis (testés à l'examen) :** nécessite **AWS Organizations** + **AWS Config** activé.

LE piège : *« chaque nouveau compte reçoit automatiquement les politiques de sécurité »* → ce mot **automatiquement entre comptes** signifie **Firewall Manager**, pas WAF seul. WAF est la règle ; Firewall Manager est la machine de déploiement.

### Network Firewall — l'inspecteur de tout le VPC

**AWS Network Firewall** est un **pare-feu géré pour tout votre VPC**, qui inspecte le trafic des **couches 3 à 7** — prévention d'intrusion, filtrage de domaines, règles stateful pour *tout* le trafic entrant/sortant du VPC, pas seulement le HTTP vers un ALB. Le scénario dit *« inspecter tout le trafic du VPC »* ou *« filtrer le trafic sortant vers certains domaines pour tout le VPC »* → **Network Firewall**.

### Le zoo de la détection — des one-liners à connaître par cœur

Ce sont de pures questions d'association. Gravez les one-liners :

| Service | One-liner |
|---|---|
| **GuardDuty** | **Détection de menaces par ML** sur **CloudTrail, VPC Flow Logs, logs DNS** — sans agent. Trouve **cryptominage, appels d'API inhabituels, identifiants compromis** |
| **Macie** | **Découverte de PII / données sensibles dans S3** (le ML trouve cartes bancaires, numéros de sécu) |
| **Inspector** | **Scanner de vulnérabilités** — **CVE** sur **EC2 (via l'agent SSM), images de conteneurs ECR, Lambda** |
| **Security Hub** | **Tableau de bord d'agrégation** — collecte les résultats de tous les précédents + exécute des standards de conformité (CIS, PCI) |
| **Detective** | **Enquêter APRÈS un résultat** — construit un graphe de relations pour trouver la **cause racine** |
| **Artifact** | **Télécharger les rapports de conformité AWS** (SOC, PCI, ISO) à remettre aux auditeurs |

Modèle mental du flux :

```text
GuardDuty/Macie/Inspector ──findings──▶ Security Hub (un seul tableau de bord)
                                              │
                              « mais POURQUOI est-ce arrivé ? »
                                              ▼
                                          Detective (cause racine)
```

LE piège : *« GuardDuty vs Inspector »* — GuardDuty surveille le **comportement dans les logs** (menaces en cours) ; Inspector scanne les **logiciels à la recherche de vulnérabilités** (failles *exploitables*). Menace = GuardDuty ; CVE = Inspector.

LE piège : *« Macie pour EC2 ou RDS »* → non. **Macie ne concerne que S3.**

## Patterns de questions

> *« Bloquer les attaques par injection SQL contre une application derrière un ALB »* → **WAF sur l'ALB** (les règles L7 lisent le HTTP).

> *« Limiter chaque IP cliente à 2 000 requêtes par 5 minutes »* → **WAF rate-based rule** (la limite de débit « par IP » est la marque de fabrique de WAF).

> *« Protection contre les DDoS courants sans coût supplémentaire »* → **Shield Standard** (gratuit, automatique, L3/L4).

> *« L'entreprise a subi un gros DDoS, veut un support d'experts pendant les attaques et le remboursement des coûts de scaling liés à l'attaque »* → **Shield Advanced** (équipe d'experts + protection des coûts = le tier à 3 k$).

> *« S'assurer que les règles WAF s'appliquent à tous les ALB de 50 comptes, y compris les futurs comptes »* → **Firewall Manager** (application automatique à l'organisation ; nécessite Organizations + Config).

> *« Identifier les buckets S3 contenant des informations personnelles identifiables »* → **Macie** (PII dans S3, point final).

> *« Alerter quand des instances EC2 servent au minage de cryptomonnaie ou quand des identifiants sont compromis »* → **GuardDuty** (ML sur CloudTrail/Flow/DNS, sans agent).

> *« Scanner en continu les instances EC2 et images de conteneurs pour détecter des vulnérabilités logicielles (CVE) »* → **Inspector** (agent SSM sur EC2, ECR, Lambda).

> *« Vue unique des résultats de sécurité sur tous les comptes et services »* → **Security Hub** (le tableau de bord d'agrégation).

> *« Après un résultat GuardDuty, analyser et identifier la cause racine de l'incident »* → **Detective** (graphe d'investigation post-résultat).

> *« L'auditeur demande les rapports SOC 2 / PCI d'AWS »* → **Artifact** (téléchargement en libre-service).

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| SQLi / XSS / filtrage HTTP | WAF |
| Limite de débit par IP | WAF rate-based rule |
| Tester une règle sans bloquer | WAF Count mode |
| Points d'attache de WAF | CloudFront, ALB, API GW, AppSync, Cognito (jamais NLB/EC2) |
| DDoS gratuit et automatique (L3/L4) | Shield Standard |
| DDoS L7 / équipe de réponse / protection des coûts | Shield Advanced (3 k$/mois) |
| Politiques de sécurité sur l'organisation, auto pour les nouveaux comptes | Firewall Manager (nécessite Organizations + Config) |
| Inspecter TOUT le trafic du VPC L3–L7 | Network Firewall |
| Cryptominage / appels d'API bizarres / sans agent | GuardDuty |
| PII dans S3 | Macie |
| CVE sur EC2/ECR/Lambda | Inspector |
| Un tableau de bord des résultats + contrôles de conformité | Security Hub |
| Cause racine après un résultat | Detective |
| Rapports SOC/PCI/ISO pour auditeurs | Artifact |

L'équipe de sécurité est triée — place au service qui décide qui sont même les *utilisateurs* de votre application : Cognito.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
