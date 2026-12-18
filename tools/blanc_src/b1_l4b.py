from _q import Q
QS = [
Q(2,"2.2","u","f",["Auto Scaling","Application Load Balancer","Amazon EC2"],
"""Une application web de réservation tourne sur quatre instances Amazon EC2 situées toutes dans la même zone de disponibilité, derrière un Application Load Balancer. La semaine dernière, un incident dans cette zone a rendu l'application indisponible plus d'une heure. L'entreprise veut qu'une panne de zone n'interrompe plus le service, sans changer le code de l'application.

Quelle modification est la plus appropriée ?""",
[("Répartir le groupe Auto Scaling sur des sous-réseaux de deux zones de disponibilité ou plus, derrière l'ALB",
  "L'ALB répartit les requêtes entre les zones, et Auto Scaling remplace les instances perdues dans la zone restante : une panne de zone ne coupe plus le service."),
 ("Remplacer les instances par un type plus grand dans la même zone",
  "La zone reste un point de défaillance unique, quelle que soit la taille des instances.",
  "Le problème venait de la saturation des instances."),
 ("Ajouter deux instances supplémentaires dans la même zone de disponibilité",
  "Plus d'instances dans la même zone ne protègent pas contre la perte de la zone entière.",
  "Les pannes provenaient de défauts d'une instance isolée."),
 ("Acheter une réservation d'instances pour la zone concernée",
  "Une réservation est une remise tarifaire : elle n'ajoute aucune résilience.",
  "L'objectif était de réduire le coût de la zone."),
],
["même zone de disponibilité", "panne de zone", "sans changer le code"],
"Ajouter des instances dans la même zone donne l'impression de redondance, mais la zone reste un point de défaillance unique.",
"Survivre à la perte d'une zone : au moins deux zones de disponibilité.",
[("Multi-AZ","Ressources réparties sur plusieurs zones d'une même région."),("Multi-région","Ressources réparties sur plusieurs régions, pour un sinistre régional.")],
"Elastic Load Balancing : Availability Zones and load balancer nodes"),
]
