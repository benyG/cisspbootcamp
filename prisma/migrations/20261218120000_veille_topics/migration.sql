-- Topics read from EBOS's Veille (topic-bank.v1) are copied into the local bank under their EBOS id (18/12),
-- and an article written from a topic keeps it: it then always waits for Ben's review.
ALTER TABLE `topics` ADD COLUMN `ebos_id` VARCHAR(64) NULL;
CREATE UNIQUE INDEX `topics_ebos_id_key` ON `topics`(`ebos_id`);
ALTER TABLE `blog_posts` ADD COLUMN `topic_id` INTEGER NULL;
