-- Publishing account registry, step 1 (EBOS 16/12). Renamed from
-- 20261217090000_publishing_registry, which the isolated preview database
-- already applied: IF NOT EXISTS lets it run there again without error, and
-- the foreign key sits in the CREATE TABLE so MySQL 8 (CI) and MariaDB
-- (production) both accept it.

-- CreateTable
CREATE TABLE IF NOT EXISTS `publishing_accounts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ref` VARCHAR(80) NOT NULL,
    `network` VARCHAR(12) NOT NULL,
    `provider` VARCHAR(20) NOT NULL,
    `owner` VARCHAR(40) NOT NULL,
    `display_name` VARCHAR(160) NOT NULL,
    `mode` VARCHAR(10) NOT NULL DEFAULT 'local',
    `buffer_channel_id` VARCHAR(80) NULL,
    `present` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `publishing_accounts_ref_key`(`ref`),
    UNIQUE INDEX `publishing_accounts_buffer_channel_id_key`(`buffer_channel_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `publishing_grants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `account_id` INTEGER NOT NULL,
    `brand_id` VARCHAR(40) NOT NULL,
    `state` VARCHAR(10) NOT NULL,
    `decided_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `publishing_grants_account_id_brand_id_key`(`account_id`, `brand_id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `publishing_grants_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `publishing_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
