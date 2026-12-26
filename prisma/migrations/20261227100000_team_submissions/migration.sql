-- One team that chains by itself (26/12/2026): agent_tasks becomes the table of the sub-missions (split of an EBOS
-- mission, video ordered by a writer), and quality_reviews keeps which exact text was approved, by whom and why.
-- Adding only: no row changes. Rollback: DROP TABLE `quality_reviews`; ALTER TABLE `agent_tasks` DROP INDEX
-- `agent_tasks_ebos_action_id_status_idx`, DROP COLUMN `title`, `expected`, `day`, `channel`, `status_at`, `link`,
-- `review`, `returns`, `history`.
ALTER TABLE `agent_tasks`
    ADD COLUMN `title` VARCHAR(160) NULL,
    ADD COLUMN `expected` VARCHAR(500) NULL,
    ADD COLUMN `day` VARCHAR(10) NULL,
    ADD COLUMN `channel` VARCHAR(20) NULL,
    ADD COLUMN `status_at` DATETIME(3) NULL,
    ADD COLUMN `link` VARCHAR(500) NULL,
    ADD COLUMN `review` JSON NULL,
    ADD COLUMN `returns` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `history` JSON NULL;

CREATE INDEX `agent_tasks_ebos_action_id_status_idx` ON `agent_tasks`(`ebos_action_id`, `status`);

CREATE TABLE `quality_reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` VARCHAR(10) NOT NULL,
    `ref_id` INTEGER NOT NULL,
    `text_hash` CHAR(64) NOT NULL,
    `approved` BOOLEAN NOT NULL,
    `reason` VARCHAR(600) NOT NULL,
    `points` JSON NOT NULL,
    `by` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `quality_reviews_kind_ref_id_id_idx`(`kind`, `ref_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
