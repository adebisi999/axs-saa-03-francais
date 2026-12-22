# Section 16 : API Gateway

## L'idée

API Gateway est **l'accueil d'un immeuble de bureaux très fréquenté**. Personne ne se promène directement jusqu'au bureau de vos ingénieurs (vos fonctions Lambda, vos backends). Tout le monde passe d'abord par l'accueil, où le réceptionniste **oriente** vers le bon étage, **vérifie l'identité** (authentification), **refoule la foule** quand le hall est plein (throttling) et **note chaque visite dans le registre** (journalisation) — le tout *avant* que votre code n'exécute une seule ligne.

Voilà API Gateway : un service entièrement managé placé devant votre backend, qui gère le routage, l'authentification, la limitation de débit, le cache et la supervision.

Gravez-vous la chaîne serverless canonique — l'architecture favorite de l'examen :

```text
Client --> CloudFront --> API Gateway --> Lambda --> DynamoDB
```

Le réflexe : **« aucun serveur à gérer, paiement à la requête »** → cette chaîne. Quand une question décrit une API REST sans aucune gestion de serveur, c'est le squelette de la réponse.

## Trois types d'API

| Type | Personnalité | Fonctionnalités | Expression déclencheuse |
|---|---|---|---|
| **REST API** | Le vaisseau amiral complet | **API keys, usage plans, cache, WAF, validation des requêtes** | Besoin d'une de ces fonctionnalités |
| **HTTP API** | Minimaliste, **~70 % moins cher** | Simple proxy vers Lambda/HTTP, authentification **JWT** intégrée, faible latence | **« Lowest cost »**, simple proxy Lambda |
| **WebSocket API** | Connexion **persistante bidirectionnelle** | Le serveur peut pousser vers les clients | **« Chat en temps réel »**, « push en direct », tableaux de bord live |

LE piège : usage plans, API keys et cache sont **réservés aux REST API**. Si la question en a besoin, l'HTTP API est un leurre, même si elle est moins chère.

## Types d'endpoints (où vit-elle ?)

| Endpoint | Pour | Remarque |
|---|---|---|
| **Edge-Optimized** | **Clients répartis dans le monde** | Routé automatiquement via le réseau edge de CloudFront (par défaut) |
| **Regional** | Clients dans la **même région** | Ou quand vous voulez ajouter **votre propre** distribution CloudFront |
| **Private** | Accès **VPC uniquement** | Atteint via un **Interface VPC Endpoint** — ne touche jamais Internet |

## Le trio d'authentification (question garantie)

Trois façons de répondre à « qui appelle ? » — l'examen vous fera forcément en choisir une :

| Authorizer | À utiliser quand l'appelant est... | Mécanisme |
|---|---|---|
| **IAM / SigV4** | **Natif AWS** : services internes, rôles EC2, utilisateurs IAM | Requêtes signées avec des identifiants AWS (Signature Version 4) |
| **Cognito User Pool authorizer** | **Utilisateurs d'application qui se connectent** (comptes d'app mobile/web) | Cognito émet un **JWT** (JSON Web Token) ; la passerelle le valide, zéro code personnalisé |
| **Lambda Authorizer** | **Logique personnalisée** : fournisseur d'identité tiers, **jetons maison/legacy**, règles étranges | Votre Lambda inspecte le jeton et renvoie une politique IAM |

Moyen mnémotechnique : **IAM = machines, Cognito = vos utilisateurs, Lambda Authorizer = tout ce qui est bizarre.**

## Contrôle du trafic et performance

- **Throttle par défaut : 10 000 requêtes/seconde** par compte et par région. Au-delà, les clients reçoivent **HTTP 429 Too Many Requests** — « des clients reçoivent des 429 » → vous êtes limité (throttled).
- **Usage Plans + API Keys** (REST uniquement) : quotas de requêtes et paliers de débit par client. Déclencheur : **« une société SaaS vend l'accès à son API en formules Basic/Pro »** → usage plans avec API keys.
- **Cache** : la passerelle met les réponses en cache (**TTL par défaut 300 secondes**), réduisant la charge du backend et la latence. « Réduire les appels qui atteignent le backend pour des requêtes répétées » → activer le cache d'API Gateway.

## Deux faits mécaniques (points gratuits)

1. **LE timeout de 29 secondes.** API Gateway attend **au maximum 29 secondes** la réponse du backend. Lambda peut tourner 15 minutes — **mais pas derrière API Gateway**. Cette valeur est le **plafond par défaut ; à l'examen, considérez-la comme la limite et ne cherchez pas à « augmenter le timeout »** (voir la note de correction : une hausse est désormais possible pour les API REST Regional/Private, au prix d'une réduction du quota de throttle, mais ce n'est pas la réponse attendue). Les tâches longues passent en **asynchrone** : renvoyer immédiatement **202 Accepted**, confier le travail à **SQS ou Step Functions**, laisser le client interroger (poll) ou être notifié.

```text
Client --> API GW --202--> (immédiatement)
              |
              +--> SQS --> Lambda/worker (prend 2 min, personne n'attend)
```

2. **CORS (Cross-Origin Resource Sharing).** Quand du **JavaScript de navigateur sur un domaine** appelle votre API sur un autre domaine et est bloqué par des erreurs cross-origin → **activer CORS** sur API Gateway. Navigateur + domaines différents + erreur JS = CORS, à chaque fois.

## Patterns de questions

> *« Construire une API REST sans serveur à gérer, paiement à la requête uniquement »* → **API Gateway + Lambda + DynamoDB** (la chaîne serverless canonique)
> *« Une société SaaS veut offrir à ses clients des limites de requêtes différentes selon la formule tarifaire »* → **Usage Plans + API Keys** (REST API uniquement — paliers par client)
> *« Les utilisateurs d'une application mobile doivent se connecter avant d'appeler l'API »* → **Cognito User Pool authorizer** (utilisateurs d'app = JWT Cognito)
> *« L'entreprise a un système de jetons personnalisé/tiers existant pour l'authentification de l'API »* → **Lambda Authorizer** (logique personnalisée = votre Lambda décide)
> *« Le moyen le moins cher d'exposer une simple fonction Lambda en HTTP avec authentification JWT »* → **HTTP API** (~70 % moins cher, fonctionnalités minimales)
> *« Pousser des mises à jour en direct vers un tableau de bord temps réel / une application de chat »* → **WebSocket API** (connexion persistante bidirectionnelle)
> *« L'API ne doit être accessible que depuis le VPC, jamais depuis Internet »* → **Endpoint Private + Interface VPC Endpoint**
> *« Le traitement backend dure 2 minutes ; les requêtes API Gateway expirent sans cesse — corriger »* → **Passer en asynchrone : renvoyer 202, mettre en file SQS/Step Functions** (29 s est la limite de référence ; ne pas compter sur son relèvement)
> *« Le JavaScript d'un navigateur issu d'un autre domaine est bloqué en appelant l'API »* → **Activer CORS** sur API Gateway
> *« Les clients reçoivent soudain des erreurs HTTP 429 »* → **Throttling** — relever la limite ou ajouter cache/usage plans

## Fiche de poche

| Mot-clé | Réponse |
|---|---|
| API REST serverless | API GW + Lambda + DynamoDB |
| API keys / usage plans / cache / WAF | REST API (uniquement) |
| Coût minimal, simple proxy, JWT | HTTP API |
| Temps réel / chat / push live | WebSocket API |
| Clients mondiaux | Endpoint Edge-Optimized |
| API accessible seulement dans le VPC | Endpoint Private (Interface Endpoint) |
| Appelants = services AWS | Authentification IAM / SigV4 |
| Utilisateurs d'app qui se connectent | Cognito User Pool authorizer |
| Jetons personnalisés/tiers | Lambda Authorizer |
| Erreurs 429 | Throttling (10 000 req/s par défaut) |
| Backend > 29 secondes | Asynchrone : 202 + SQS/Step Functions |
| TTL du cache par défaut | 300 secondes |
| Erreur navigateur cross-domain | Activer CORS |

Vous venez de voir que la solution à un backend lent est « déposer le travail dans une file et partir » — cette file, et toute la boîte à outils de messagerie qui l'entoure, c'est la section suivante.

---

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
