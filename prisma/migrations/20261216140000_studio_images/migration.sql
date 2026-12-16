-- Still pictures of the studio's videos, with their source and licence (mission 2, piste 6).
-- CreateTable
CREATE TABLE `studio_images` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `animation_id` INTEGER NULL,
    `brand_id` VARCHAR(40) NOT NULL,
    `origin` VARCHAR(12) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `author` VARCHAR(200) NULL,
    `licence` VARCHAR(60) NOT NULL,
    `licence_url` VARCHAR(300) NULL,
    `source_url` VARCHAR(500) NULL,
    `prompt` TEXT NULL,
    `blob_pathname` VARCHAR(255) NOT NULL,
    `content_type` VARCHAR(40) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `studio_images_animation_id_idx`(`animation_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `studio_images` ADD CONSTRAINT `studio_images_animation_id_fkey` FOREIGN KEY (`animation_id`) REFERENCES `marketing_animations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

