-- Usage of a Veille topic per brand, format and campaign (19/12/2026).
-- Additive only: topics.uses is kept as the history (read as campaign "").
-- Rollback: DROP TABLE `topic_uses`;
CREATE TABLE `topic_uses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `topic_id` INTEGER NOT NULL,
    `brand_id` VARCHAR(40) NOT NULL,
    `format` VARCHAR(12) NOT NULL,
    `campaign` VARCHAR(64) NOT NULL DEFAULT '',
    `kind` VARCHAR(12) NOT NULL,
    `ref_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `topic_uses_topic_id_kind_ref_id_key`(`topic_id`, `kind`, `ref_id`),
    INDEX `topic_uses_topic_id_format_campaign_idx`(`topic_id`, `format`, `campaign`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `topic_uses` ADD CONSTRAINT `topic_uses_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
