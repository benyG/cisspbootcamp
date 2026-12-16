-- Long videos and their chapters (mission 2, piste 10).
-- AlterTable
ALTER TABLE `marketing_animations` ADD COLUMN `chapter_index` INTEGER NULL,
    ADD COLUMN `long_video_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `long_videos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(40) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `plan` JSON NOT NULL,
    `research` JSON NULL,
    `estimate` JSON NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'planned',
    `error` VARCHAR(300) NULL,
    `accepted_at` DATETIME(3) NULL,
    `accepted_by` VARCHAR(80) NULL,
    `blob_pathname` VARCHAR(255) NULL,
    `youtube_chapters` TEXT NULL,
    `created_by` VARCHAR(80) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `marketing_animations_long_video_id_idx` ON `marketing_animations`(`long_video_id`);

-- AddForeignKey
ALTER TABLE `marketing_animations` ADD CONSTRAINT `marketing_animations_long_video_id_fkey` FOREIGN KEY (`long_video_id`) REFERENCES `long_videos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

