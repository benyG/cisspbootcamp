-- SPG centralisation (direction 16/12, docs/EBOS-SPG-CENTRALISATION-2026-12-16.md): Buffer channels, like
-- delegated accounts and their grants, belong to the central Social Publishing Gateway. The local registry
-- keeps only this product's historical local connections; its Buffer column goes.
ALTER TABLE `publishing_accounts` DROP INDEX `publishing_accounts_buffer_channel_id_key`;
ALTER TABLE `publishing_accounts` DROP COLUMN `buffer_channel_id`;
