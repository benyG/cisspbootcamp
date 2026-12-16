-- Each brand's accounts on YouTube, TikTok and Instagram (mission 2, piste 14).
-- CreateTable
CREATE TABLE `social_connections` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(40) NOT NULL,
    `network` VARCHAR(12) NOT NULL,
    `account` VARCHAR(160) NOT NULL,
    `token_sealed` TEXT NOT NULL,
    `refresh_sealed` TEXT NULL,
    `expires_at` DATETIME(3) NULL,
    `meta` JSON NULL,
    `connected_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `social_connections_brand_id_network_key`(`brand_id`, `network`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

