# Présentations Bâtisseur IA V2
Sources éditables et génération déterministe, sans dépendance externe. Palette officielle issue de app/(public)/ia/landing.css.
- J1 : 21 diapositives avec notes, fichier V2 original reconditionné sans changement des 119 composants Open XML ; intégré par PR #139. Blob Git e0f40e667ea8712d31888e973a61618a1ab41a94.
- J2 : 27 diapositives et 27 notes, source J2.json. Blob Git a6b36eb89a41175bda8250c3df5b4c5697024855. Rendu local contrôlé, 27 diapositives ; intégrité ZIP et lecture python-pptx vérifiées. Le PowerPoint reconstruit par le connecteur correspond octet pour octet au fichier local.
## Reconstruction
Depuis la racine du dépôt, avec Node 22 :
```sh
git show eff268caf98a233ca583cd35d041d4201b6652cf:content/library/files/Batisseur-IA-J1.pptx > /tmp/batisseur-j1-template.pptx
node training/ia-v2/presentations/build.mjs /tmp/batisseur-j1-template.pptx training/ia-v2/presentations/J2.json /tmp/batisseur-j2.pptx
git hash-object /tmp/batisseur-j2.pptx
```
Le résultat J2 attendu est a6b36eb89a41175bda8250c3df5b4c5697024855. Le modèle J1 utilise des entrées ZIP non compressées. Ne pas le modifier pour reproduire cette version. Les futures présentations doivent utiliser leurs sources JSON propres et être rendues avant remplacement. Les guides visibles dans la bibliothèque sont synchronisés par journée, tout en gardant l'audience interne et les slugs historiques. La recette avec apprenants reste requise.

- J3 : 28 diapositives et 28 notes, source J3.json. Blob Git d926cd8eb2ac9d960e948198918a1899681ef7e3. Intégrité ZIP et décompte des composants vérifiés par le moteur ; recette visuelle distincte à consigner.

- J4 : 31 diapositives et 31 notes, source J4.json. Blob Git 947fc5480c5414e1ca69ff658162cdea55ce9443. Intégrité ZIP et décompte vérifiés ; recette visuelle distincte à consigner.

- J5 : 30 diapositives et 30 notes, source J5.json. Blob Git 1db7172be4c85be8ac6e1e37d8b7aa6902dec1fb. Intégrité ZIP et décompte vérifiés ; recette visuelle distincte à consigner.

- J6 : 36 diapositives et 36 notes, source J6.json. Blob Git ca0d78b0ed8ac9408facc0ec8b869626566740ce. Intégrité ZIP et décompte vérifiés ; recette visuelle distincte à consigner.
