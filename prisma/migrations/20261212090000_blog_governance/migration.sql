-- Blog governance (11/12/2026): who published, idempotent creation, revisions.
-- AlterTable
ALTER TABLE `blog_posts` ADD COLUMN `idempotency_key` VARCHAR(80) NULL,
    ADD COLUMN `published_by` VARCHAR(64) NULL;

-- CreateTable
CREATE TABLE `blog_post_revisions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `action` VARCHAR(16) NOT NULL,
    `actor` VARCHAR(64) NOT NULL,
    `actor_name` VARCHAR(120) NULL,
    `snapshot` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `blog_post_revisions_post_id_created_at_idx`(`post_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `blog_posts_idempotency_key_key` ON `blog_posts`(`idempotency_key`);

-- AddForeignKey
ALTER TABLE `blog_post_revisions` ADD CONSTRAINT `blog_post_revisions_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `blog_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

