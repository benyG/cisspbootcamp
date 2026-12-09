-- Lot 6: a scheduled post can go out with its rendered animation.
ALTER TABLE `marketing_posts` ADD COLUMN `scheduled_animation_id` INTEGER NULL;
