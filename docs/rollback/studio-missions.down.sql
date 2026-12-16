-- Retour arrière des migrations de la PR #196 (missions studio 1 et 2), vers le schéma de main.
-- À n'exécuter qu'après avoir redéployé le code de main (sinon l'application lit des colonnes absentes).
-- Sauvegarde d'abord : mysqldump --single-transaction <base> > avant-retour-arriere.sql
-- Ordre : les clés étrangères avant les colonnes, les colonnes avant les tables
-- (supprimer long_videos d'abord effacerait en cascade les chapitres dans marketing_animations).

ALTER TABLE `marketing_animations` DROP FOREIGN KEY `marketing_animations_blog_post_id_fkey`;
ALTER TABLE `marketing_animations` DROP FOREIGN KEY `marketing_animations_brand_version_id_fkey`;
ALTER TABLE `marketing_animations` DROP FOREIGN KEY `marketing_animations_long_video_id_fkey`;
ALTER TABLE `studio_images` DROP FOREIGN KEY `studio_images_animation_id_fkey`;
ALTER TABLE `brands` DROP FOREIGN KEY `brands_active_version_id_fkey`;

ALTER TABLE `marketing_animations`
  DROP INDEX `marketing_animations_blog_post_id_idx`,
  DROP INDEX `marketing_animations_brand_version_id_idx`,
  DROP INDEX `marketing_animations_long_video_id_idx`,
  DROP COLUMN `blog_post_id`,
  DROP COLUMN `brand_version_id`,
  DROP COLUMN `research`,
  DROP COLUMN `chapter_index`,
  DROP COLUMN `long_video_id`,
  DROP COLUMN `publication`;

DROP TABLE IF EXISTS `social_connections`;
DROP TABLE IF EXISTS `studio_images`;
DROP TABLE IF EXISTS `long_videos`;
DROP TABLE IF EXISTS `topic_feeds`;
DROP TABLE IF EXISTS `topics`;
DROP TABLE IF EXISTS `brand_versions`;
DROP TABLE IF EXISTS `brands`;

DELETE FROM `_prisma_migrations` WHERE `migration_name` IN (
  '20261215120000_animation_blog_post',
  '20261216100000_brands',
  '20261216120000_topics',
  '20261216140000_studio_images',
  '20261216160000_animation_research',
  '20261216180000_long_videos',
  '20261216200000_video_publication',
  '20261216220000_social_connections'
);
