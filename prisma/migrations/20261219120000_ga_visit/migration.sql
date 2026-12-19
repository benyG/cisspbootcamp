-- Google Analytics ids of a buyer who accepted the measure, kept until the payment is confirmed (lib/ga4/server.ts).
-- Additive. To undo: ALTER TABLE `registrations` DROP COLUMN `ga_visit`; ALTER TABLE `service_orders` DROP COLUMN `ga_visit`;
ALTER TABLE `registrations` ADD COLUMN `ga_visit` VARCHAR(64) NULL;
ALTER TABLE `service_orders` ADD COLUMN `ga_visit` VARCHAR(64) NULL;
