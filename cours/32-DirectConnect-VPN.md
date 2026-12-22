# Section 32 : Direct Connect et VPN

## L'idée

Tout ce qu'on a vu jusqu'ici vivait *à l'intérieur* d'AWS. Mais les vraies entreprises ont un bureau, ou tout un datacenter, plein de serveurs qui doivent parler à leurs VPC (Virtual Private Clouds — vos réseaux privés dans AWS). Cette section porte sur la construction de ce pont.

Vous avez deux façons de relier votre bâtiment à AWS. Un **Site-to-Site VPN** (Virtual Private Network) est comme envoyer un **fourgon blindé sur les routes publiques** : vos données voyagent sur l'internet public ordinaire, mais enveloppées dans un tunnel IPsec chiffré pour que personne ne puisse regarder dedans. C'est rapide à mettre en place et bon marché, mais vous partagez la route — les embouteillages (latence) existent. **Direct Connect (DX)** est comme construire **votre propre route à péage privée** directement de votre bâtiment jusqu'à AWS : une ligne de fibre physique dédiée. Constante, rapide, privée — mais longue à construire.

## Site-to-Site VPN

- **Tunnel IPsec chiffré sur l'internet public.**
- **Délai de mise en place : QUELQUES HEURES.** Bon marché — un petit tarif horaire plus le transfert de données.
- Débit : environ **~1,25 Gbps par tunnel** ; la latence varie car internet reste internet.
- Deux composants, un de chaque côté :

| Composant | Où il vit | Ce que c'est |
|---|---|---|
| **Virtual Private Gateway (VGW)** | Côté AWS | Le point de terminaison VPN attaché à votre VPC |
| **Customer Gateway (CGW)** | Votre côté | Représente votre routeur/pare-feu sur site |

- **Client VPN** est le cousin : il connecte des **ordinateurs portables individuels** à un VPC — pensez « employés en télétravail », pas « relier le datacenter ».

## Direct Connect (DX)

- **Fibre privée dédiée** de votre site jusqu'à AWS. Ne touche jamais l'internet public.
- **Bande passante constante et faible latence** : 1, 10 ou 100 Gbps (connexions dédiées ; 400 Gbps est aussi disponible dans certains sites).
- **Délai de mise en place : DES SEMAINES à DES MOIS** (quelqu'un doit physiquement tirer la fibre).
- **LE piège : Direct Connect n'est PAS chiffré par défaut.** Privé n'est pas synonyme de chiffré. Si une question exige le chiffrement sur DX, la réponse est **un Site-to-Site VPN sur la liaison Direct Connect** (IPsec sur la route privée).

Interfaces virtuelles (VIF) — comment le trafic est trié sur la fibre :

| Type de VIF | Va vers |
|---|---|
| **Private VIF** | Votre VPC |
| **Public VIF** | Les services publics AWS (points de terminaison S3, DynamoDB) |
| **Transit VIF** | Un Transit Gateway |

**Direct Connect Gateway** permet à **une connexion DX d'atteindre plusieurs VPC dans plusieurs régions** — pas besoin d'une fibre séparée par VPC.

```text
 Datacenter --(fibre dédiée DX)--> Emplacement DX --+-- Private VIF --> VPC
      |                                             +-- Public VIF  --> S3, DynamoDB...
      |                                             +-- Transit VIF --> Transit Gateway
      +--(tunnel IPsec / Internet)--> VGW --> VPC     (VPN : secours ou démarrage rapide)
```

## Schémas de résilience

- **Basculement DX + VPN** — LE schéma classique de l'examen. « Il nous faut une **sauvegarde économique** pour notre Direct Connect » → ajouter un **Site-to-Site VPN** en secours.
- **Deux connexions DX** (idéalement sur des sites différents) → résilience maximale, coût maximal.
- **VPN maintenant, DX plus tard** — besoin de connectivité cette semaine pendant que la fibre est installée ? Commencez par le VPN, basculez quand DX est prêt.

## La décision en un souffle

- Besoin en **heures**, **pas cher**, **chiffré** → **Site-to-Site VPN**
- Besoin de **performance constante**, de **gros volumes de données réguliers**, ou la conformité dit **« ne doit pas traverser l'internet public »** → **Direct Connect**
- Vous voulez les deux mondes de fiabilité → **DX principal + VPN en secours**

## Patterns de questions

> *"Transfert de 5 To chaque nuit ; les performances du VPN sont irrégulières"* → **Direct Connect** (fibre dédiée = débit constant pour de gros transferts réguliers)

> *"Sauvegarde économique pour une liaison Direct Connect existante"* → **Basculement Site-to-Site VPN** (« sauvegarde économique » est le deuxième prénom du VPN)

> *"Les données sur Direct Connect doivent être chiffrées en transit"* → **Site-to-Site VPN sur la connexion DX** (DX est privé, pas chiffré)

> *"Il faut relier le site à AWS en quelques jours"* → **Site-to-Site VPN** (DX prend semaines–mois ; le VPN prend des heures)

> *"Les ordinateurs portables des télétravailleurs ont besoin d'un accès sécurisé au VPC"* → **AWS Client VPN** (appareils individuels, pas un site)

> *"Un seul Direct Connect doit atteindre des VPC dans plusieurs régions"* → **Direct Connect Gateway** (une fibre, plusieurs VPC/régions)

> *"Le site doit atteindre AWS sans aucun trafic sur l'internet public"* → **Direct Connect** (la seule option qui évite totalement internet)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Tunnel chiffré, rapide, pas cher | Site-to-Site VPN |
| VGW + CGW | Composants du Site-to-Site VPN (côté AWS + côté client) |
| Bande passante constante, dédiée | Direct Connect |
| Mise en place en heures | VPN |
| Mise en place en semaines–mois | Direct Connect |
| Chiffrer Direct Connect | VPN sur DX |
| Secours DX économique | Site-to-Site VPN |
| Un DX → plusieurs VPC/régions | Direct Connect Gateway |
| Télétravailleurs → VPC | Client VPN |
| Private VIF / Public VIF / Transit VIF | VPC / services publics / Transit Gateway |

Vous savez maintenant comment UN bureau se connecte à AWS — la suite : que se passe-t-il quand des dizaines de VPC et de bureaux doivent tous se parler sans cauchemar de câblage : Transit Gateway.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
