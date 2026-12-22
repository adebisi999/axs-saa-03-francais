# Corrections apportées aux guides 31 à 37

1. **Guide 32 (Direct Connect & VPN)**
   - Phrase d'origine : « Consistent bandwidth and low latency: 1, 10, or 100 Gbps. »
   - Correction : les connexions dédiées vont de 1 à 100 Gbps, et 400 Gbps est aussi disponible dans certains sites ; des connexions hébergées (hosted) de plus faible débit existent aussi. Mention ajoutée.
   - Lien : https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html

2. **Guide 36 (Pièges classiques)**
   - Phrase d'origine : « KMS for FIPS 140-2 Level 3 / single-tenant keys → That's CloudHSM (KMS is Level 2*, multi-tenant). »
   - Correction : les HSM d'AWS KMS sont validés FIPS 140-2 Level 3 depuis 2023. Le vrai critère distinctif de CloudHSM est le HSM dédié mono-locataire, contrôlé par le client. Formulation du piège et de la carte de poche ajustées.
   - Lien : https://docs.aws.amazon.com/kms/latest/developerguide/overview.html

3. **Guide 37 (Services de comblement)**
   - Phrase d'origine : « you cannot export ACM public certs to install on an EC2 instance. »
   - Correction : depuis 2025, ACM propose des certificats publics exportables (option payante) ; les certificats publics classiques restent non exportables. Nuance ajoutée (la réponse attendue à l'examen reste « non exportable »).
   - Lien : https://docs.aws.amazon.com/acm/latest/userguide/acm-exportable-certificates.html
