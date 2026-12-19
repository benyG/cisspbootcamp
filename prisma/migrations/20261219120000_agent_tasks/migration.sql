-- Agent-to-agent delegation (19/12/2026). Additive only.
-- Rollback: DROP TABLE `agent_tasks`;
CREATE TABLE `agent_tasks` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parent_id` INTEGER NULL,
    `brand_id` VARCHAR(10) NOT NULL,
    `ebos_action_id` INTEGER NULL,
    `step` VARCHAR(12) NOT NULL,
    `assignee` VARCHAR(20) NOT NULL,
    `assigned_by` VARCHAR(20) NOT NULL,
    `mode` VARCHAR(8) NOT NULL,
    `brief` TEXT NOT NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'assigned',
    `report` TEXT NULL,
    `deliverables` JSON NULL,
    `error` VARCHAR(500) NULL,
    `run_log_id` INTEGER NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `idempotency_key` VARCHAR(80) NOT NULL,
    `received_at` DATETIME(3) NULL,
    `started_at` DATETIME(3) NULL,
    `finished_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `agent_tasks_idempotency_key_key`(`idempotency_key`),
    INDEX `agent_tasks_parent_id_idx`(`parent_id`),
    INDEX `agent_tasks_brand_id_created_at_idx`(`brand_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `agent_tasks` ADD CONSTRAINT `agent_tasks_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `agent_tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
