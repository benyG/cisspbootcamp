# Présentations Bâtisseur IA V2

Six diaporamas avec notes du formateur. Les fichiers servis par la bibliothèque se trouvent dans `content/library/files/`. Les sources J2 à J6 emploient la palette de la formation et sont construites avec Node. J1 conserve sa mise en page d’origine et reçoit la correction de la diapositive 14 à partir de la version de référence.

## Reconstruction

Depuis la racine, avec Node 22 et Python 3. Le fichier de référence utilise des entrées ZIP non compressées.

```sh
rebuild_dir="$(mktemp -d)"
git show 483c27ba174d03768e1b1b8e8d23764c1f76e4c3:content/library/files/Batisseur-IA-J1.pptx > "$rebuild_dir/seed.pptx"
node training/ia-v2/presentations/revise-j1.mjs "$rebuild_dir/seed.pptx" "$rebuild_dir/Batisseur-IA-J1.pptx"
for day in 2 3 4 5 6; do
  node training/ia-v2/presentations/build.mjs "$rebuild_dir/seed.pptx" \
    "training/ia-v2/presentations/J$day.json" "$rebuild_dir/Batisseur-IA-J$day.pptx"
done
for day in 1 2 3 4 5 6; do
  cmp "$rebuild_dir/Batisseur-IA-J$day.pptx" "content/library/files/Batisseur-IA-J$day.pptx" || exit 1
done
python training/ia-v2/presentations/validate.py
```

| Jour | Diapositives et notes | Empreinte du blob Git |
| --- | ---: | --- |
| J1 | 21 | `fcf2d9bacb5e8806472035119bd3ba32a716cfa2` |
| J2 | 27 | `58b318fcb8be77aefb21cae975e1916309f82910` |
| J3 | 28 | `99a7c00b8edb63b7d00f8eacb86fae574e21f11e` |
| J4 | 31 | `ea8e4245e7669e4f8adff35c0b7316c8b5868dab` |
| J5 | 30 | `bbad8df273794684db9061ff20d9aa7215cdf203` |
| J6 | 36 | `9b6786a55ed12b636a09f6436c43ec4d26cf02ff` |

Les six présentations de la seconde revue ont été exportées en PDF avec LibreOffice Impress. Les six diapositives modifiées ont été examinées visuellement. Les guides de la bibliothèque sont synchronisés avec les guides source par journée. Les observations d’apprentissage restent à recueillir lors du pilote.
