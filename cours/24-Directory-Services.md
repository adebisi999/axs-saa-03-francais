# Section 24 : Directory Services

## L'idée

D'abord, qu'est-ce qu'*Active Directory* ? Si vous n'avez jamais travaillé dans un environnement Windows : **Active Directory (AD)** est le système sur site de Microsoft qui joue le rôle d'**annuaire de l'entreprise et de trousseau maître**. Il stocke chaque **utilisateur, ordinateur et groupe** de la société, et quand Alice ouvre sa session, c'est AD qui vérifie son mot de passe et décide des lecteurs partagés et imprimantes qu'elle peut utiliser. Les utilisateurs se connectent à un **domaine** (comme `corp.example.com`), et presque toutes les grandes entreprises du monde l'utilisent. Jargon associé : **LDAP** est le protocole standard pour dialoguer avec des annuaires comme AD ; **domain join** signifie inscrire une machine dans le domaine AD pour qu'elle en suive les règles.

Voici le problème cloud : votre entreprise migre des charges de travail vers AWS, mais l'annuaire reste dans la salle serveurs sur site. Les services Windows d'AWS — **FSx for Windows File Server, Amazon WorkSpaces (bureaux virtuels), RDS for SQL Server** — *ont besoin* d'un annuaire pour authentifier. AWS propose **trois options**, et l'examen teste si vous savez choisir la bonne d'après un scénario.

L'analogie : votre AD sur site est la salle d'archives du siège.
- **AWS Managed Microsoft AD** = construire une **salle d'archives complète d'agence** dans AWS, éventuellement reliée au siège par une route de coursier de confiance.
- **AD Connector** = installer seulement une **ligne téléphonique** : chaque consultation sonne au siège ; rien n'est stocké à l'agence.
- **Simple AD** = une **photocopie économique** de salle d'archives — convient pour de petits besoins, mais ce n'est pas le vrai produit Microsoft.

### Les trois options (le tableau à mémoriser)

| | **AWS Managed Microsoft AD** | **AD Connector** | **Simple AD** |
|---|---|---|---|
| Ce que c'est vraiment | **VRAI Microsoft AD** exécuté dans AWS | Un **PROXY** — transmet seulement les demandes d'authentification | Clone compatible AD **basé sur Samba** |
| Utilisateurs stockés dans AWS ? | Oui | **Non — rien n'est stocké dans AWS** | Oui |
| Fonctionne avec l'AD sur site ? | Oui — **relation de TRUST** (trust bidirectionnel ; utilisateurs des **deux** côtés) | Oui — il ne fait que rediriger vers le site | **PAS de trust** — autonome uniquement |
| Support MFA | **Oui** | Oui (via RADIUS sur site) | **Pas de MFA** |
| Idéal pour | **Toutes les fonctions AD dans le cloud** ; domain join EC2 ; intégration RDS/FSx ; hybride via trust | **« Garder toutes les identités sur site »**, laisser les services AWS s'authentifier auprès d'elles | **LDAP basique pas cher**, petites organisations, **< 5 000 utilisateurs** |

Rappel de jargon : une **relation de trust** signifie que deux forêts AD distinctes acceptent de reconnaître mutuellement leurs connexions — l'AD cloud fait confiance à l'AD sur site et inversement (**trust bidirectionnel**), si bien que les utilisateurs de *l'un ou l'autre* annuaire peuvent accéder aux ressources des *deux* côtés, sans synchroniser les mots de passe dans le cloud.

```text
 Managed Microsoft AD            AD Connector              Simple AD
 ┌─────────────────┐          ┌───────────────┐        ┌───────────────┐
 │ AD complet dans  │◀═trust══▶│ proxy seulement│        │ autonome       │
 │ AWS (utilisateurs│  AD sur   │ (aucun         │──────▶ │ clone Samba    │
 │ stockés)         │  site     │ utilisateur    │ AD sur │ ni trust ni MFA│
 └─────────────────┘          │ dans AWS)      │ site   └───────────────┘
                              └───────────────┘
 copie complète + trust        ligne vers le siège       clone économique
```

(Simple AD n'a aucun lien avec l'AD sur site : il est autonome.)

### Comment l'examen les distingue

- **Managed Microsoft AD** est la réponse quand le scénario exige de la *vraie mécanique AD dans AWS* : **domain join d'EC2 Windows**, **MFA**, intégration transparente avec **RDS for SQL Server / FSx for Windows / WorkSpaces**, ou un **trust avec le site** pour que les deux populations d'utilisateurs fonctionnent. Expressions à repérer : *« fonctions AD complètes dans le cloud »* ou *« trust avec l'AD sur site »*.
- **AD Connector** est la réponse quand la conformité ou la politique impose que les **identités ne soient jamais stockées dans le cloud**. C'est un tuyau, pas un annuaire : chaque authentification est redirigée vers les contrôleurs de domaine sur site. (Corollaire : si le lien VPN/Direct Connect vers le site tombe, l'authentification tombe avec.)
- **Simple AD** est la réponse quand les mots sont **« coût le plus bas »**, **« LDAP basique »**, **« petite organisation »** — et que *rien* dans le scénario ne mentionne trust, MFA ou intégration sur site.

LE piège : *« connecter Simple AD à l'AD sur site avec un trust »* → **impossible**. Simple AD ne gère **ni trust ni MFA** — dès que l'un des deux mots apparaît, Simple AD est éliminé.

LE piège : *« AD Connector comme annuaire autonome »* → impossible aussi. Une ligne téléphonique sans siège à l'autre bout ne joint personne — **AD Connector nécessite un AD sur site existant**.

### Le modèle d'association courant

Retenez ce trio, car il alimente la plupart des questions sur les annuaires : **FSx for Windows File Server, Amazon WorkSpaces et RDS for SQL Server (authentification Windows) exigent tous un annuaire.** La question n'est que rarement « ai-je besoin d'un annuaire ? » — c'est *lequel* des trois convient aux contraintes données. FSx + « utiliser nos identités sur site existantes » → Managed AD avec un trust (ou un AD auto-géré / self-managed). FSx + « besoin de MFA et d'un AD résidant dans le cloud » → Managed Microsoft AD. Attention : **FSx for Windows ne prend en charge ni AD Connector ni Simple AD**.

**Moyen mnémotechnique :** **Managed AD = copie complète avec trust ; Connector = ligne téléphonique vers le site ; Simple = clone économique.**

## Patterns de questions

> *« Déployer FSx for Windows File Server ; les utilisateurs doivent s'authentifier avec leurs identités AD sur site existantes »* → **Managed Microsoft AD avec un trust** (ou un AD auto-géré). FSx n'accepte pas AD Connector.

> *« La politique de sécurité exige qu'aucune identité d'utilisateur ne soit stockée dans le cloud »* → **AD Connector** (proxy seulement — toute authentification est redirigée vers le site, rien n'est stocké dans AWS).

> *« Une petite entreprise a besoin d'un annuaire compatible LDAP basique et peu coûteux pour une application »* → **Simple AD** (Samba autonome économique, adapté sous ~5 000 utilisateurs).

> *« Des instances Windows EC2 doivent rejoindre un domaine, et la MFA est requise »* → **AWS Managed Microsoft AD** (vrai AD : domain join + MFA ; Simple AD n'a ni MFA ni trust).

> *« Établir un trust bidirectionnel entre AWS et le domaine sur site pour que les utilisateurs des deux côtés accèdent aux ressources »* → **Managed Microsoft AD** (la seule option gérant les relations de trust).

> *« RDS for SQL Server avec authentification Windows pour les utilisateurs de l'entreprise »* → **Managed Microsoft AD** (RDS s'y intègre directement ; ajouter un trust pour les utilisateurs sur site).

> *« Des bureaux WorkSpaces s'authentifiant auprès de l'AD sur site sans répliquer l'annuaire »* → **AD Connector** (ligne téléphonique : l'authentification retourne sur site).

## Fiche mémo

| Mot-clé | Réponse |
|---|---|
| Fonctions AD complètes dans AWS | Managed Microsoft AD |
| Relation de trust avec le site | Managed Microsoft AD (trust bidirectionnel) |
| MFA + domain join | Managed Microsoft AD |
| Aucune identité stockée dans le cloud | AD Connector |
| Proxy / redirection de l'authentification vers le site | AD Connector |
| Faible coût, LDAP basique, petite organisation | Simple AD |
| Ni trust ni MFA | Limites de Simple AD |
| FSx Windows / WorkSpaces / RDS SQL Server | Tous exigent un annuaire — choisir parmi les trois (FSx : Managed AD ou AD auto-géré uniquement) |
| Moyen mnémotechnique | Copie complète + trust / ligne téléphonique / clone économique |

Les annuaires règlent *qui* sont les utilisateurs sur site dans le cloud — ensuite, nous réglons où vivent leurs *fichiers*, avec l'équipe des ponts de stockage hybride : Storage Gateway, DataSync et Transfer Family.

_Traduit et modifié à partir de aws-saa-c03-guides de RonitSachdev (CC BY 4.0)._
