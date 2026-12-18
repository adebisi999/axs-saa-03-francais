# Questions à vérifier

Aucune question n'a été corrigée : les énoncés, choix et bonnes réponses sont intacts (contrôlé par empreinte à chaque exécution).

- **L1.10-Q8** : la bonne réponse (versioning, Object Lock en mode compliance, Deny hors du VPC endpoint « avec rôle d'admin excepté ») prévoit une exception d'administrateur, ce qui affaiblit un peu « lisibles seulement depuis ce VPC par les applications ». C'est quand même la meilleure des options.
- **4.3.json** : un passage de 8 mots identiques avec un document de référence (« intelligent tiering one zone ia glacier instant retrieval »), déjà signalé par le contrôle de publication. Idem 1.4.json et 2.7.json (détectés par le contrôle, mots courants).
- Les explications évitent volontairement les chiffres susceptibles de changer (prix, quotas) et n'affirment pas de détail AWS incertain (ex. SMB sur FSx for OpenZFS).
- 92 avis de style (phrases un peu longues ou nombreuses) : non bloquants, pas des erreurs de contenu.

## Examen blanc 1 (marquées `a_verifier` dans le fichier de questions)

La bonne réponse n'est pas douteuse ; c'est un chiffre ou un délai de l'énoncé qu'il vaut mieux confirmer dans la documentation AWS.

- **BL1-Q16 (tâche 2.2)** : réplication entre régions S3 « en quelques minutes ». La plupart des objets sont répliqués en quelques minutes, mais sans le contrôle de délai de réplication (RTC), AWS ne garantit pas de durée. Doc : Amazon S3, Replicating objects.
- **BL1-Q42 (tâche 2.2)** : Aurora Global Database, « point de reprise inférieur à une seconde » et « promotion en moins d'une minute ». Ce sont des valeurs typiques annoncées, pas des garanties. Doc : Amazon Aurora, Global Database.

Vérification à l'aveugle de l'examen 1 : 65 réponses refaites à partir des énoncés sans la clé, 0 divergence. Limite : c'est moi qui ai écrit les questions, donc cette relecture n'est pas indépendante. Un point de vue extérieur reste utile sur les questions « Choisissez DEUX » et sur les questions difficiles.

## Examen blanc 2 (marquées `a_verifier`)

- **BL2-Q05 (tâche 1.3)** : clés KMS multirégions, « même matériel cryptographique », déchiffrement dans l'autre région. Confirmer dans : AWS KMS, Multi-Region keys.
- **BL2-Q07 (tâche 4.3)** : Aurora I/O-Optimized, seuil d'environ 25 % de la dépense en entrées-sorties. Confirmer dans : Amazon Aurora, Storage configurations.
- **BL2-Q17 (tâche 1.3)** : CloudHSM et validation « FIPS 140-2 niveau 3 ». Les générations récentes de HSM sont validées FIPS 140-3. La bonne réponse (HSM dédié à contrôle exclusif) ne change pas.

Vérification à l'aveugle de l'examen 2 : 65 réponses refaites sans la clé, 0 divergence, avec la même limite d'indépendance que pour l'examen 1.
