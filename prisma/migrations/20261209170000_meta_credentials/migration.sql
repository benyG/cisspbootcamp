-- Lot 8: Facebook Page and Instagram publishing.
CREATE TABLE `meta_credentials` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `page_id` VARCHAR(40) NOT NULL,
    `page_name` VARCHAR(180) NOT NULL,
    `page_token_sealed` TEXT NOT NULL,
    `ig_user_id` VARCHAR(40) NULL,
    `ig_username` VARCHAR(80) NULL,
    `connected_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
