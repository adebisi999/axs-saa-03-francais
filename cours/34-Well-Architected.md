# Section 34 : Well-Architected Framework

## L'idée

Le Well-Architected Framework est la réponse d'AWS à « à quoi ressemble du *bon* dans le cloud ? ». Voyez-le comme la **liste de contrôle d'un inspecteur du bâtiment** : une maison peut tenir debout et pourtant échouer à l'inspection — mauvais câblage, pas d'issues de secours, une facture de chauffage qui vous ruine. Les **six piliers** du framework sont les six points que l'inspecteur vérifie, et à l'examen ils n'apparaissent pas comme des questions à part entière mais plutôt comme le *prisme* à travers lequel une question vous force à regarder.

## Les six piliers

| Pilier | L'essence en une ligne | Services phares |
|---|---|---|
| **Operational Excellence** | Exploiter et améliorer : tout en code, petits changements réversibles | CloudFormation, CloudWatch |
| **Security** | Moindre privilège, défense en profondeur, chiffrer partout | IAM, KMS, GuardDuty |
| **Reliability** | Survivre aux pannes, récupérer automatiquement, cesser de deviner la capacité | Multi-AZ, Auto Scaling Groups, Route 53 |
| **Performance Efficiency** | Le bon outil pour le travail, serverless d'abord, aller à l'échelle mondiale | Lambda, CloudFront, ElastiCache |
| **Cost Optimization** | Ne payer que ce qu'on utilise, et le mesurer | Cost Explorer, Savings Plans, Spot |
| **Sustainability** | Maximiser l'utilisation, minimiser le calcul gaspillé | Graviton, serverless |

Un moyen mnémotechnique : « SO CRPS » ne se chante pas, essayez plutôt — **« Operations Secure Reliable Performance Costs Sustainably »**, ou imaginez simplement la visite de l'inspecteur : *comment vous l'exploitez, comment vous le verrouillez, comment il survit, à quelle vitesse il va, ce qu'il coûte, ce qu'il consomme.*

```text
        Well-Architected Framework
 +----------+----------+-------------+-------------+--------+----------------+
 | Opérat.  | Sécurité | Fiabilité   | Performance | Coûts  | Durabilité     |
 | Excellence|         | (Reliability)| Efficiency | (Cost) | (Sustainability)|
 +----------+----------+-------------+-------------+--------+----------------+
   CFN/CW      IAM/KMS    Multi-AZ/ASG  Lambda/CF    Spot/SP    Graviton
```

Un aperçu de chacun :

- **Operational Excellence** — infrastructure as code (CloudFormation), déploiements fréquents et petits que l'on peut annuler, apprendre de chaque échec.
- **Security** — appliquer le moindre privilège (n'accorder que le nécessaire), défendre en couches (WAF + security groups + NACLs), chiffrer au repos et en transit.
- **Reliability** — supposer que tout tombe en panne ; concevoir pour que personne ne le remarque. Multi-AZ, health checks, récupération automatique.
- **Performance Efficiency** — ne pas faire tourner une base de données sur EC2 quand RDS existe ; mettre en cache avec CloudFront/ElastiCache ; expérimenter souvent.
- **Cost Optimization** — dimensionner correctement, utiliser Spot pour le travail interruptible, Savings Plans pour le travail stable, et *regarder la facture* (Cost Explorer).
- **Sustainability** — le pilier le plus récent : moins de serveurs inactifs, matériel efficace (Graviton), serverless quand c'est possible.

**Le Well-Architected Tool** est un **questionnaire gratuit dans la console** : vous répondez à des questions sur une charge de travail, pilier par pilier, et il produit un **plan d'amélioration**. « Examiner notre architecture par rapport aux bonnes pratiques sans frais » → WA Tool.

## L'angle examen (c'est le vrai bénéfice)

Les piliers n'apparaissent presque jamais sous la forme « quel est ce pilier ? ». Ils se cachent dans le **qualificatif** de la question : « solution la **PLUS économique** », « améliorer la **fiabilité** », « avec le **MOINS de charge opérationnelle** ». Ce qualificatif est le critère de départage — en général, **deux réponses fonctionneraient techniquement**, et le mot-clé du pilier vous dit laquelle AWS veut.

**LE piège : répondre avec la solution qui *fonctionne* au lieu de la solution *qualifiée*.** Si deux options résolvent le problème, l'adjectif en majuscules désigne le gagnant. Lisez-le en premier, pas en dernier.

## Patterns de questions

> *"Deux solutions répondent aux exigences ; la question demande la PLUS économique"* → **la moins chère qui fonctionne encore** (Cost Optimization oriente — p. ex. Spot plutôt qu'On-Demand pour du batch tolérant aux pannes)

> *"Améliorer la fiabilité d'une base de données mono-AZ"* → **Activer Multi-AZ** (pilier Reliability : survivre à une panne d'AZ avec basculement automatique)

> *"MOINS de charge opérationnelle pour exécuter des conteneurs"* → **Fargate plutôt que le type de lancement EC2** (Operational Excellence/géré d'abord : pas de serveurs à patcher)

> *"Améliorer la performance pour des utilisateurs mondiaux"* → **CloudFront** (Performance Efficiency : aller à l'échelle mondiale, cache en périphérie)

> *"S'assurer que l'architecture suit les bonnes pratiques AWS sans coût supplémentaire"* → **AWS Well-Architected Tool** (questionnaire gratuit en console → plan d'amélioration)

> *"Réduire l'impact environnemental de la charge de travail"* → **Instances Graviton / serverless** (Sustainability : maximiser l'utilisation)

## Carte de poche

| Mot-clé | Réponse |
|---|---|
| IaC, petits changements réversibles | Operational Excellence (CloudFormation) |
| Moindre privilège, chiffrer partout | Security (IAM, KMS, GuardDuty) |
| Survivre à la panne, cesser de deviner la capacité | Reliability (Multi-AZ, ASG, Route 53) |
| Bon outil, serverless d'abord, edge | Performance Efficiency (Lambda, CloudFront) |
| Payer ce qu'on utilise, mesurer les dépenses | Cost Optimization (Cost Explorer, Savings Plans, Spot) |
| Maximiser l'utilisation, Graviton | Sustainability |
| Revue gratuite des bonnes pratiques | Well-Architected Tool |
| « MOST cost-effective / LEAST overhead » | Le qualificatif départage deux réponses valides |

Gardez ces qualificatifs dans votre vision périphérique — ils comptent le plus dans le territoire de la section suivante : la reprise après sinistre, où le coût face à la vitesse de reprise *est* toute la question.

---
_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
