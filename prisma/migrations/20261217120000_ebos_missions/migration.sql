-- EBOS missions: what the approved weekly plan asks of this product, per brand (cissp, ia), and what was done.
-- Additive: no existing table changes. To undo: DROP TABLE `ebos_action_events`; DROP TABLE `ebos_actions`;
CREATE TABLE `ebos_actions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `action_id` VARCHAR(40) NOT NULL,
  `plan_id` VARCHAR(32) NOT NULL,
  `brand_id` VARCHAR(10) NOT NULL,
  `objective_id` VARCHAR(100) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `due_on` VARCHAR(10) NOT NULL,
  `content` JSON NOT NULL,
  `approval_ref` VARCHAR(200) NOT NULL,
  `approved_on` VARCHAR(10) NOT NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'received',
  `verdict` VARCHAR(10) NOT NULL DEFAULT 'pending',
  `verdict_ref` VARCHAR(200) NULL,
  `verdict_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `ebos_actions_action_id_key`(`action_id`),
  INDEX `ebos_actions_brand_id_plan_id_idx`(`brand_id`, `plan_id`),
  INDEX `ebos_actions_status_due_on_idx`(`status`, `due_on`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ebos_action_events` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `ebos_action_id` INTEGER NOT NULL,
  `event` VARCHAR(30) NOT NULL,
  `from_status` VARCHAR(12) NULL,
  `to_status` VARCHAR(12) NULL,
  `kind` VARCHAR(20) NULL,
  `ref` VARCHAR(500) NULL,
  `note` VARCHAR(500) NULL,
  `actor` VARCHAR(120) NOT NULL,
  `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `ebos_action_events_ebos_action_id_id_idx`(`ebos_action_id`, `id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ebos_action_events_ebos_action_id_fkey` FOREIGN KEY (`ebos_action_id`) REFERENCES `ebos_actions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
