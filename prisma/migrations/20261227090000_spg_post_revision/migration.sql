-- A scheduled post is handed to EBOS as soon as it is planned: a change withdraws the mission and hands a new one
-- (spg_revision numbers it), and spg_state keeps what EBOS says of it, account by account, or why it waits.
ALTER TABLE `marketing_posts`
  ADD COLUMN `spg_revision` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `spg_state` JSON NULL;
