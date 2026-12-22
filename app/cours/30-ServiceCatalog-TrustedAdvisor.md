# Section 30 : Service Catalog et Trusted Advisor

## L'idée

Deux petits services, un thème commun : tenir les humains à l'écart des ennuis.

**AWS Service Catalog** est un **distributeur automatique d'infrastructure pré-approuvée**. L'équipe cloud approvisionne la machine ; tous les autres appuient sur un bouton et obtiennent une stack conforme et fonctionnelle — sans avoir les clés de la cuisine. Concrètement : les administrateurs définissent des **products** (qui sont en réalité des **templates CloudFormation**) et les regroupent en **portfolios**, puis accordent aux utilisateurs finaux l'accès pour les lancer. Le tour de magie : les utilisateurs peuvent lancer ces stacks **sans détenir eux-mêmes de larges permissions IAM** — Service Catalog lance en leur nom avec son propre rôle restreint. Un data scientist peut ainsi créer « le cluster EMR approuvé » sans jamais avoir la permission de créer directement des clusters EMR.

Phrase signal : « permettre aux équipes de déployer **uniquement des configurations approuvées, standardisées et conformes** en libre-service » → **Service Catalog**.

```text
 Admin cloud ─► Product (template CFN) ─► Portfolio ─► accès accordé aux utilisateurs
 Utilisateur ── clique "Lancer" ──► Service Catalog lance la stack avec SON rôle
                                    (l'utilisateur n'a pas besoin de droits IAM larges)
```

**Trusted Advisor** est votre **consultant AWS automatisé** — un auditeur robot qui analyse en continu votre compte et vous signale exactement ce qu'un consultant humain vous facturerait.

## Les cinq piliers de Trusted Advisor

| Pilier | Exemples de vérifications |
|---|---|
| **Cost Optimization** | Instances EC2 inactives, Elastic IP non attachées, RDS sous-utilisé |
| **Performance** | Instances surutilisées, configurations à forte latence |
| **Security** | Security groups ouverts à 0.0.0.0/0, **MFA absent sur root**, buckets S3 publics |
| **Fault Tolerance** | Multi-AZ manquant, snapshots non réalisés, exposition mono-AZ |
| **Service Limits** | Vous approchez d'un **service quota** (ex. proche de votre limite VPC ou EC2) |

LE piège (nuance testée) : **le niveau gratuit de Trusted Advisor ne donne qu'une poignée de vérifications de base** (sécurité de base + limites de service). Pour débloquer **l'ensemble des vérifications — dont toutes celles de Cost Optimization — il faut un plan de support Business ou Enterprise** (Enterprise On-Ramp inclus). Si une question demande « pourquoi l'équipe ne voit-elle pas les vérifications d'optimisation des coûts ? », la réponse est leur plan de support, pas un problème de permissions.

À retenir aussi, un neurone chacun :
- Trusted Advisor **recommande** ; il ne corrige pas. Associez-le à EventBridge/CloudWatch pour alerter sur les changements d'état des vérifications.
- Distinguez-le de ses voisins : **Config** = « cette ressource est-elle *conforme à mes règles* ? » ; **Inspector** = vulnérabilités logicielles sur les charges de travail ; **Trusted Advisor** = vérifications larges de bonnes pratiques sur les cinq piliers, coûts et limites compris.

> **Note de mise à jour :** AWS a depuis étendu Trusted Advisor (p. ex. catégorie « Operational Excellence » et renommage de Fault Tolerance en « Resilience » selon les pages). Pour l'examen SAA-C03, retenez les cinq piliers ci-dessus.

## Patterns de questions

> *« Des équipes non techniques doivent déployer de l'infrastructure, mais uniquement des configurations pré-approuvées, sans leur accorder de larges permissions IAM »* → **Service Catalog** (distributeur : products dans des portfolios, lancement au nom de l'utilisateur)

> *« Identifier les instances inactives et les Elastic IP non attachées pour réduire la facture »* → **Trusted Advisor** (pilier Cost Optimization)

> *« L'équipe ne voit que quelques vérifications Trusted Advisor — pourquoi ? »* → **Plan de support** (les vérifications complètes demandent Business/Enterprise)

> *« Être averti avant d'atteindre un service quota AWS »* → **Vérification Service Limits de Trusted Advisor** (les limites ont leur propre pilier)

> *« Signaler les security groups autorisant un accès illimité et l'absence de MFA root »* → **Trusted Advisor** (pilier Security)

> *« L'IT centrale organise des products standard basés sur CloudFormation pour les unités métier »* → **Portfolios Service Catalog** (les products vivent dans des portfolios, partagés aux utilisateurs/comptes)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| Stacks approuvées en libre-service, IAM minimal | Service Catalog |
| Product / portfolio | Termes Service Catalog (template CFN / groupe de products) |
| Ressources inactives / inutilisées / non attachées | Trusted Advisor (Cost) |
| Alerte d'approche de quota | Trusted Advisor (Service Limits) |
| SG ouverts, vérification MFA root | Trusted Advisor (Security) |
| Vérifications complètes verrouillées | Plan de support Business/Enterprise |
| Cinq piliers | Cost, Performance, Security, Fault Tolerance, Service Limits |

Trusted Advisor vous dit que la facture *pourrait* être plus petite — le zoo d'outils de gestion des coûts de la section suivante est la façon de la voir, de l'alerter et de la réduire réellement.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
