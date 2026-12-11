# Offre de service Bâtisseur IA Entreprises

Document de 2 pages A4 à envoyer aux entreprises avant un appel de cadrage.

- `offre-entreprises.html` : le modèle (textes, prix, mise en page). Polices prises dans `app/fonts/`.
- `qr-entreprises.svg` : QR code vers `https://batisseur-ia.com/entreprises`.
- `Batisseur-IA-Offre-Entreprises.pdf` : le PDF généré.

## Changer un prix ou un texte

1. Modifier `offre-entreprises.html` (les prix sont dans les blocs `class="price"` et `class="from"`).
   Les prix sont ceux de la zone Afrique francophone du catalogue (`lib/enterprise.ts`) ; s'ils changent dans l'admin, les reporter ici.
2. Régénérer le PDF :

   ```
   node scripts/render-offre.mjs
   ```

   Le script s'arrête si une page déborde : raccourcir le texte et relancer.

## Changer l'adresse du QR code

```
pip install segno
python3 -c "import segno; segno.make('https://batisseur-ia.com/entreprises', error='m').save('docs/offre/qr-entreprises.svg', dark='#071A33', light=None, border=0, scale=4)"
```
