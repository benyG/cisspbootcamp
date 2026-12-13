-- AlterTable
ALTER TABLE `bookings` MODIFY `kind` ENUM('discovery', 'consulting', 'enterprise', 'ia_call') NOT NULL DEFAULT 'discovery';
-- AlterTable
ALTER TABLE `availability_rules` MODIFY `kind` ENUM('discovery', 'consulting', 'enterprise', 'ia_call') NOT NULL DEFAULT 'discovery';
