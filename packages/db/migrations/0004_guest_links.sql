ALTER TABLE `guests` ADD `link_devices` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
UPDATE `guests` SET `token` = lower(hex(randomblob(6))) WHERE `token` IS NULL;
