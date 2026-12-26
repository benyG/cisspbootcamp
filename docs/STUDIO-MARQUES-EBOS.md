# Marques servies par le studio : arrivée d'ExamBoot et de CTFFactory

Note du 17/12/2026, mission EBOS « chartes et marques ». Elle décrit l'état de `main` à `bab497f`.

## 1. Comment l'application lit le catalogue EBOS

- **Une copie épinglée, compilée dans l'application.** Le catalogue de production d'EBOS est recopié tel quel dans `contracts/ebos/capability-catalog.v1.json`. Il est importé à la construction par `lib/production/mission.ts:3` (`CATALOG`). L'application ne le lit jamais à distance.
- **La version épinglée.** `contracts/ebos/PIN.json` donne le dépôt source (`benyG/services_examboot-ops`), le commit copié (`2fe5d3cb`) et le sha256 de chaque fichier. `tests/ebos-contracts.test.ts` vérifie ces empreintes : un fichier modifié à la main fait échouer la CI.
- **Ce que le catalogue décide ici.**
  - `missionProblems` (`lib/production/mission.ts:116-130`) refuse une mission dont le fournisseur n'est pas `formations / animations`.
  - Elle refuse aussi une mission dont la capacité n'est pas au catalogue, ou dont la marque cible n'est pas dans `serves`.
  - `ownerProduct` lit le produit propriétaire d'une marque (`brands`).
- **À la copie épinglée.**
  - L'entrée `video-motion.formations.animations` (état `pilot`) sert seulement `ctffactory`.
  - `examboot` figure déjà dans `brands`, avec `owner_product: examboot`.

**Conséquence.** Quand EBOS ajoute `examboot` à `serves`, rien ne change ici tant que la copie n'est pas mise à jour et déployée. D'ici là, une mission pour `examboot` est refusée à la réception : « formations/animations ne sert pas la marque examboot (catalogue EBOS) ».

## 2. Prendre en compte une nouvelle marque servie (ExamBoot)

1. **EBOS** fusionne l'ajout de `examboot` à `serves` dans `contracts/production/capability-catalog.v1.json` (`services_examboot-ops`). C'est la PR EBOS #48 (catalogue 1.1.0) ; le réépinglage correspondant est préparé ici dans #210.
2. **Ici, dans une PR :**
   - recopier octet pour octet les fichiers de `contracts/production/` depuis ce commit ;
   - mettre à jour `PIN.json` (commit et sha256) ;
   - si EBOS les a changées, recopier les fixtures de `tests/fixtures/ebos/` ;
   - lancer `pnpm test` (`tests/ebos-contracts.test.ts`, `tests/production-*.test.ts`) ;
   - signaler dans la PR que ce sont des fichiers épinglés.
3. **La direction** fusionne, puis Vercel déploie : la marque est servie à partir de ce déploiement.
4. **La charte d'ExamBoot.** Une mission peut joindre la charte (`brand_kit`, avec son empreinte), ou seulement l'empreinte d'une version déjà enregistrée ici (`charterBySha`).
   - Pour l'enregistrer : `brands import` par l'agent de production, ou import par Ben dans Admin › Marques.
   - Import contrôlé (#211) : la version doit d'abord être publiée au registre EBOS (`production/brand-kits/`) puis recopiée, avec son empreinte, dans `contracts/ebos/brand-kits.expected.json`. Sinon l'import est refusé, même par Ben, et rien n'est enregistré.
   - Une version importée par un agent attend toujours Ben.
   - Le kit reçu avec une mission est gardé, mais **jamais mis en service** de lui-même.
   - `examboot` n'a pas de charte dans le code : sans version enregistrée et sans `brand_kit` dans la mission, la mission est refusée.
5. **Autorisation.**
   - L'application EBOS qui envoie les missions doit avoir la permission « production pour une autre marque », accordée par Ben dans Admin › Prise MCP.
   - Une identité « Agrégats seulement » ne peut pas la recevoir (`lib/production/permission.ts`).
   - Rien n'est à changer pour une nouvelle marque.
6. **Argent.**
   - Une marque cliente de missions EBOS ne se dépense pas par un agent du studio (`gateSpend`, `lib/studio/budget-server.ts`), sauf si Ben a ouvert « Voix et plans filmés (MiniMax) » pour elle dans Admin › Marques. Ouvert, ses vidéos faites hors mission ont la voix et les plans filmés, dans les plafonds de la marque.
   - Les plafonds (par vidéo courte, par vidéo longue, par mois) se règlent dans Admin › Marques ; sans réglage, ceux du profil studio, sinon 2, 5 et 25 $.
   - Une commande reçue d'EBOS (`production-order.v1`) est produite dans ces mêmes plafonds, sans autre accord : l'interrupteur « Commandes au studio » de la marque suffit.
   - Ses rendus passent par la mission : coût annoncé, puis `accept_cost`.
   - Le code des scènes libres est imputé à la mission (#203).
7. **Faits.** Les seuls chiffres qu'une vidéo de la marque peut afficher hors mission sont ses faits publiables (`brands facts`). Pour une mission, ce sont les faits joints à la mission.

Ce qu'il ne faut pas faire :
- ajouter un outil à l'identité agrégée (5 outils `ebos_*` exactement) ;
- modifier la copie épinglée sans changer `PIN.json` ;
- importer soi-même la charte d'une autre marque en service.

## 3. CTFFactory : enchaînement d'import, pour Ben

Le brand kit 2.0.0 de CTFFactory n'est pas enregistré ici. La recette `recette-ctf-video-001` a joint la charte à la mission. Il n'est **pas nécessaire** de l'enregistrer pour les missions : une mission peut continuer à joindre son kit. L'enregistrer sert à deux choses :
- qu'une mission puisse ne donner que l'empreinte ;
- que l'admin montre et laisse télécharger la charte de CTFFactory.

1. Récupérer le fichier dans `benyG/ctffactory`, `ctfgen/brand/ctffactory.brand-kit.json`, tel quel. Ne pas l'ouvrir dans un éditeur qui le reformate : l'empreinte porte sur le JSON canonique, mais mieux vaut garder le fichier d'origine.
2. Vérifier son empreinte : elle doit être celle de `ctfgen/brand/ctffactory.brand-kit.lock.json` (`brand_kit_sha256`) pour la version 2.0.0. Une fois #211 fusionnée, cette version doit aussi être publiée au registre EBOS et recopiée dans `contracts/ebos/brand-kits.expected.json` avant l'import.
3. Admin › Marques › « Ajouter une marque ou une nouvelle version » : choisir le fichier, libellé « CTFFactory », puis « Importer ». Importée par Ben, la version est mise en service aussitôt. Importée par un agent avec `brands import`, elle attend Ben : il clique « Mettre en service ».
4. Sur la page, contrôler :
   - la version 2.0.0, avec la source « import » ;
   - que l'empreinte affichée est celle du fichier de verrouillage ;
   - que le lien « Brand kit (brand-kit.v1) » donne un fichier dont le sha256 est cette empreinte.
5. Facultatif : un profil studio (consignes d'image, voix, budget, réseaux), en important une charte `studio-charter.v1`. Le budget n'a pas d'effet pour les agents sur une marque cliente EBOS (étape 6 ci-dessus). Les réseaux ne servent pas : une vidéo de mission n'est jamais publiée sur nos réseaux.

Ce qui ne change pas après l'import :
- la vidéo d'une mission reste livrée, jamais publiée ;
- ses paiements passent par `accept_cost` ;
- EBOS reste seul à décider des missions.
