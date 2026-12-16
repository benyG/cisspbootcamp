-- Brands and their versioned charters (studio, mission 2, piste 0).
-- AlterTable
ALTER TABLE `marketing_animations` ADD COLUMN `brand_version_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `brands` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(40) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `active_version_id` INTEGER NULL,
    `facts` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `brands_brand_id_key`(`brand_id`),
    UNIQUE INDEX `brands_active_version_id_key`(`active_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `brand_versions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_ref` INTEGER NOT NULL,
    `version` VARCHAR(40) NOT NULL,
    `sha256` CHAR(64) NOT NULL,
    `kit` JSON NOT NULL,
    `profile` JSON NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
    `created_by` VARCHAR(80) NOT NULL,
    `approved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `brand_versions_brand_ref_sha256_key`(`brand_ref`, `sha256`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `marketing_animations_brand_version_id_idx` ON `marketing_animations`(`brand_version_id`);

-- AddForeignKey
ALTER TABLE `marketing_animations` ADD CONSTRAINT `marketing_animations_brand_version_id_fkey` FOREIGN KEY (`brand_version_id`) REFERENCES `brand_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `brands` ADD CONSTRAINT `brands_active_version_id_fkey` FOREIGN KEY (`active_version_id`) REFERENCES `brand_versions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `brand_versions` ADD CONSTRAINT `brand_versions_brand_ref_fkey` FOREIGN KEY (`brand_ref`) REFERENCES `brands`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

