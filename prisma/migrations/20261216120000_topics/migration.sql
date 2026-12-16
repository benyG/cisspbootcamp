-- The topic bank of each brand and its RSS feeds (studio, mission 2, piste 1).
-- CreateTable
CREATE TABLE `topics` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(40) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `angle` TEXT NOT NULL,
    `source` VARCHAR(16) NOT NULL,
    `sources` JSON NOT NULL,
    `score` INTEGER NOT NULL DEFAULT 0,
    `orientation` VARCHAR(8) NOT NULL DEFAULT 'light',
    `status` VARCHAR(10) NOT NULL DEFAULT 'new',
    `pinned` BOOLEAN NOT NULL DEFAULT false,
    `title_key` CHAR(64) NOT NULL,
    `uses` JSON NULL,
    `created_by` VARCHAR(80) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `topics_brand_id_status_score_idx`(`brand_id`, `status`, `score`),
    UNIQUE INDEX `topics_brand_id_title_key_key`(`brand_id`, `title_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `topic_feeds` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(40) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `label` VARCHAR(120) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `last_fetched_at` DATETIME(3) NULL,
    `last_error` VARCHAR(300) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `topic_feeds_brand_id_url_key`(`brand_id`, `url`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

