# Corrections des guides 25 à 30

| Guide | Phrase d'origine | Correction | Lien |
|---|---|---|---|
| 25 | « Four flavors » (puis cinq lignes dans le tableau) | Il y a cinq types de passerelle : S3 File, FSx File, Volume Cached, Volume Stored, Tape (traduit « Cinq variantes »). | https://docs.aws.amazon.com/storagegateway/latest/userguide/WhatIsStorageGateway.html |
| 25 | FSx File Gateway présenté comme option courante | FSx File Gateway n'est plus proposé aux nouveaux clients ; note ajoutée (concept toujours testable). | https://docs.aws.amazon.com/filegateway/latest/filefsxw/what-is-file-fsxw.html |
| 25 | Transfer Family : « SFTP / FTPS / FTP » | Le service gère aussi AS2 ; ajouté. | https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html |
| 27 | Snowball Edge/Snowcone/Snowmobile présentés comme disponibles | Snowmobile retiré ; Snowball Edge et Snowcone fermés aux nouveaux clients ; encadré de mise à jour ajouté. | https://docs.aws.amazon.com/snowball/latest/developer-guide/snowball-edge-availability-change.html |
| 27 | Storage Optimized « ~80 TB usable » | Des modèles plus récents offrent ~210 To ; mention ajoutée (80 To conservé pour l'examen). | https://docs.aws.amazon.com/snowball/latest/developer-guide/device-differences.html |
| 29 | « Preventive guardrails = SCPs / detective = Config rules » | Control Tower parle désormais de « controls » : préventif (SCP/RCP), détectif (Config), proactif (CloudFormation Hooks) ; note ajoutée. | https://docs.aws.amazon.com/controltower/latest/userguide/controls.html |
| 30 | « Business or Enterprise support plan » ; cinq piliers seulement | Les plans Enterprise On-Ramp ont aussi toutes les vérifications ; AWS a ajouté d'autres catégories (non confirmé dans la doc officielle consultée) ; notes ajoutées. | https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html |

Remarque : les corrections 27 (disponibilité) ont été confirmées par la documentation AWS via recherche ; les autres reposent sur la documentation connue et les liens ci-dessus, sans lecture directe de chaque page.
