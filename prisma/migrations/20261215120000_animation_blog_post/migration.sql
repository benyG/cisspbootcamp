-- The blog article a short tells (rapport studio vidéo, piste 4).
ALTER TABLE `marketing_animations` ADD COLUMN `blog_post_id` INTEGER NULL;
CREATE INDEX `marketing_animations_blog_post_id_idx` ON `marketing_animations`(`blog_post_id`);
ALTER TABLE `marketing_animations` ADD CONSTRAINT `marketing_animations_blog_post_id_fkey` FOREIGN KEY (`blog_post_id`) REFERENCES `blog_posts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
