# Retour arrière des missions studio (PR #196)

Les huit migrations de la PR sont **additives** : des colonnes nullables sur `marketing_animations` et `long_videos`, et de nouvelles tables (`brands`, `brand_versions`, `topics`, `topic_feeds`, `studio_images`, `long_videos`, `social_connections`). Aucune donnée existante n'est modifiée.

## 1. Revenir au code de main (suffit dans la plupart des cas)

Vercel › Deployments › le dernier déploiement de production d'avant la fusion › « Instant Rollback ». Le code de main ignore les nouvelles colonnes et les nouvelles tables : la base peut rester telle quelle.

Arrêter aussi ce qui écrit dans les nouvelles tables : rien d'autre à faire, le code de main ne les connaît pas.

## 2. Retirer aussi le schéma (si on veut une base identique à main)

1. Sauvegarde : `mysqldump --single-transaction <base> > avant-retour-arriere.sql`.
2. `mysql <base> < docs/rollback/studio-missions.down.sql`.
3. Vérifier, depuis le code de main : `npx prisma migrate status` (« up to date ») et `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma` (« No difference detected »).

Ce qui est perdu : les chartes enregistrées, la banque de sujets, les images du studio, les vidéos longues (leurs chapitres restent comme vidéos ordinaires), les textes et résultats de publication, les comptes connectés des réseaux. Les vidéos, missions EBOS et le journal existants sont conservés.

## Vérifié à la recette du 16/12

Sur une base au format de main (graine + 3 000 vidéos, 500 missions EBOS, 60 000 entrées de journal) : migrations appliquées en 1,4 s sans écart de schéma ; données ajoutées dans chaque nouvelle table ; retour arrière en moins d'une seconde ; schéma identique à main, aucune vidéo perdue, sommes de contrôle de `marketing_animations`, `production_missions` et `actions_log` identiques à celles d'avant les migrations ; migrations rejouées ensuite sans erreur.
