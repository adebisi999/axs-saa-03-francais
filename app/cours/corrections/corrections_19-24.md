# Corrections apportées aux guides 19 à 24

1. **Guide 20 (KMS/CloudHSM)** — Phrase d'origine : « FIPS 140-2 LEVEL 3 validated — KMS is Level 2. The moment a question says "Level 3", the answer is CloudHSM. »
   Correction : les HSM utilisés par KMS sont désormais eux aussi validés FIPS niveau 3 ; le critère discriminant est le matériel dédié single-tenant et le contrôle exclusif des clés. (La réponse « CloudHSM » reste celle attendue pour les énoncés d'examen anciens.)
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/overview.html et https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html

2. **Guide 20** — Phrase d'origine : « optional auto-rotation (yearly) » pour les customer-managed keys.
   Correction : rotation annuelle par défaut (365 jours) mais période personnalisable, et rotation à la demande (on-demand) possible ; les AWS-managed keys tournent chaque année.
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html

3. **Guide 20** — Phrase d'origine : « Access = the key policy says yes AND the caller's IAM policy says yes » (les deux doivent toujours autoriser).
   Correction : la key policy est toujours requise ; IAM ne s'applique que si la key policy l'y autorise (la key policy par défaut délègue à IAM).
   Lien : https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html

4. **Guide 22 (WAF/Shield)** — Phrase d'origine : « 24/7 DDoS Response Team (DRT) ».
   Correction : l'équipe s'appelle aujourd'hui Shield Response Team (SRT).
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/ddos-srt-support.html

5. **Guide 22** — Phrase d'origine : « Rate-based rules: too many requests per IP in 5 minutes ».
   Correction : la fenêtre de 5 minutes est la valeur par défaut ; elle est configurable (1, 2, 5 ou 10 minutes).
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based.html

6. **Guide 22** — Phrase d'origine : liste des points d'attache WAF (CloudFront, ALB, API Gateway, AppSync, Cognito).
   Correction : liste non exhaustive ; WAF s'attache aussi à AWS App Runner et AWS Verified Access.
   Lien : https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html

7. **Guide 24 (Directory Services)** — Phrase d'origine : « FSx + "use our existing on-prem identities" → Managed AD with a trust, or AD Connector ».
   Correction : Amazon FSx for Windows File Server ne prend en charge ni AD Connector ni Simple AD ; seuls AWS Managed Microsoft AD et un Active Directory auto-géré (self-managed) sont possibles.
   Lien : https://docs.aws.amazon.com/fsx/latest/WindowsGuide/aws-ad-integration-fsxW.html
