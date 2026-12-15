-- production-mission.v1 (EBOS): productions for another brand, traced to the mission and the kit used.
CREATE TABLE `production_missions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `mission_id` VARCHAR(80) NOT NULL,
    `requested_by` VARCHAR(60) NOT NULL,
    `capability` VARCHAR(24) NOT NULL,
    `target_brand` VARCHAR(40) NOT NULL,
    `brand_kit_version` VARCHAR(20) NOT NULL,
    `brand_kit_sha256` CHAR(64) NOT NULL,
    `brand_kit` JSON NOT NULL,
    `mission` JSON NOT NULL,
    `mission_sha256` CHAR(64) NOT NULL,
    `motion_profile` JSON NULL,
    `assets_sha256` JSON NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'requested',
    `animation_id` INTEGER NULL,
    `asset_ref` VARCHAR(200) NULL,
    `request_id` INTEGER NULL,
    `cost_usd` DECIMAL(10, 4) NULL,
    `cost_unknown` BOOLEAN NOT NULL DEFAULT true,
    `cost_parts` JSON NULL,
    `error` VARCHAR(300) NULL,
    `created_by` VARCHAR(80) NOT NULL,
    `client_id` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `production_missions_mission_id_key`(`mission_id`),
    UNIQUE INDEX `production_missions_animation_id_key`(`animation_id`),
    INDEX `production_missions_target_brand_created_at_idx`(`target_brand`, `created_at`),
    INDEX `production_missions_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `production_missions` ADD CONSTRAINT `production_missions_animation_id_fkey` FOREIGN KEY (`animation_id`) REFERENCES `marketing_animations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
