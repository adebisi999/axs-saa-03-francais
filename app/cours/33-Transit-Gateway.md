# Section 33 : Transit Gateway

## L'idée

Vous vous souvenez du VPC peering ? Il connecte exactement **deux** VPC — un **câble 1:1** entre deux bâtiments. Et il est **non transitif** : si A est appairé avec B et B avec C, A ne peut toujours *pas* atteindre C. Chaque paire a besoin de son propre câble.

Faites le calcul. Une connectivité complète entre n VPC demande **n(n-1)/2** connexions de peering. **10 VPC = 45 peerings.** 25 VPC = 300. Ajoutez des liaisons sur site et vous obtenez un plat de spaghettis impossible à déboguer.

**Transit Gateway (TGW)** est la **plaque tournante d'un aéroport**. Au lieu que chaque ville vole en direct vers toutes les autres, tout le monde passe par le hub. Chaque VPC, VPN ou liaison Direct Connect reçoit **un attachement** au TGW, et le hub route entre tous — une **topologie en étoile** avec **routage transitif** (A atteint C via le hub, sans câble direct).

```text
 Peering (maillage)            Transit Gateway (étoile)
  A --- B                       A      B
  |  \ / |                       \    /
  |  / \ |                        [ TGW ] --- VPN / DX --- site
  C --- D                       /     n(n-1)/2 liens                C      D      n attachements
```

## Ce qu'on peut attacher

| Attachement | Note |
|---|---|
| **VPC** | Des milliers, un attachement chacun |
| **Site-to-Site VPN** | Site via internet |
| **Direct Connect** | Via un **transit VIF** |
| **Un autre TGW** | **TGW peering** pour des hubs inter-régions |

- **Partage inter-comptes** : partagez un TGW avec d'autres comptes AWS via **AWS RAM** (Resource Access Manager) — un hub pour toute l'organisation.
- **Tables de routage par attachement = segmentation.** Donnez aux environnements prod et dev des tables de routage TGW différentes et **prod ne voit pas dev**, bien que les deux soient sur le même hub. C'est ainsi qu'on isole les environnements tout en routant tout le monde vers le site.
- **LE piège : TGW est le SEUL service AWS qui supporte le multicast IP.** Vous voyez le mot « multicast » → la réponse est Transit Gateway, point final.
- **Appliance mode** : garde les deux sens d'un flux de trafic sur la *même* appliance réseau (pare-feu/VPC d'inspection) — le mot-clé de l'inspection centralisée du trafic.

## Réalité des coûts

TGW facture **par attachement et par heure + par Go traité**. Le VPC peering n'a **aucun frais horaire** (seulement le transfert de données). Donc :

- **2–3 VPC** qui doivent juste communiquer → **le peering reste la bonne réponse** (moins cher, plus simple).
- **Beaucoup de VPC, connectivité sur site, routage transitif** → TGW justifie son prix.

## TGW vs PrivateLink (rappel rapide)

- **TGW / peering = mariage de réseaux** : les réseaux entiers fusionnent ; tout ce qui est routable peut communiquer.
- **PrivateLink = guichet de service** : expose UN service par une petite trappe ; le consommateur ne voit que ce point de terminaison, rien d'autre. « Exposer un service à 100 VPC clients, sans fusion de réseaux, CIDR qui se chevauchent acceptés » → PrivateLink, pas TGW.

## Patterns de questions

> *"25 VPC et un datacenter sur site ont besoin d'une connectivité centralisée"* → **Transit Gateway** (hub-and-spoke élimine le maillage n(n-1)/2)

> *"VPC A appairé avec B, B avec C, mais A ne peut pas atteindre C"* → **Transit Gateway** (le peering est non transitif ; TGW route de façon transitive)

> *"Les VPC de prod ne doivent pas communiquer avec les VPC de dev, mais tous ont besoin d'accéder au site"* → **TGW avec des tables de routage séparées par attachement** (segmentation au niveau du hub)

> *"L'application nécessite le multicast IP"* → **Transit Gateway** (le seul service qui le supporte)

> *"Seulement 2 VPC doivent communiquer au moindre coût"* → **VPC peering** (pas de frais horaires, TGW serait excessif)

> *"Partager le hub réseau entre 50 comptes AWS"* → **TGW partagé via AWS RAM**

> *"Relier les hubs réseau de us-east-1 et eu-west-1"* → **TGW peering** (hub à hub inter-régions)

> *"Tout le trafic inter-VPC doit passer par une appliance pare-feu"* → **TGW avec appliance mode** (flux symétriques via le VPC d'inspection)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Beaucoup de VPC + site, hub central | Transit Gateway |
| Routage transitif | Transit Gateway (le peering ne peut pas) |
| Explosion n(n-1)/2 du peering | Transit Gateway |
| Multicast | Transit Gateway (le seul) |
| Isoler prod/dev au niveau du hub | Tables de routage TGW |
| TGW inter-comptes | Partager via AWS RAM |
| Hubs inter-régions | TGW peering |
| DX vers TGW | Transit VIF |
| Seulement 2–3 VPC, le moins cher | VPC peering |
| Exposer un service, sans fusion de réseaux | PrivateLink (pas TGW) |

La plomberie est terminée — ensuite, on prend du recul sur la façon dont AWS veut que vous *pensiez* l'architecture : le Well-Architected Framework.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
