-- Motion-design videos (Ben, 28/11): storyboard by Claude, brand templates, MP4 rendered in a browser.
-- CreateTable
CREATE TABLE `marketing_animations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NULL,
    `kind` VARCHAR(8) NOT NULL,
    `format` VARCHAR(12) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `storyboard` TEXT NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'draft',
    `error` VARCHAR(300) NULL,
    `blob_pathname` VARCHAR(255) NULL,
    `render_requested_at` DATETIME(3) NULL,
    `rendered_at` DATETIME(3) NULL,
    `created_by` VARCHAR(80) NOT NULL DEFAULT 'admin',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `marketing_animations_post_id_idx`(`post_id`),
    INDEX `marketing_animations_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `marketing_animations` ADD CONSTRAINT `marketing_animations_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `marketing_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
