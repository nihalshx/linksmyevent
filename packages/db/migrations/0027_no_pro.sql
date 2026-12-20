DROP TABLE `album_face_photos`;--> statement-breakpoint
DROP TABLE `album_faces`;--> statement-breakpoint
DROP TABLE `album_photos`;--> statement-breakpoint
ALTER TABLE `billing_subscriptions` DROP COLUMN `album_delete_at`;--> statement-breakpoint
ALTER TABLE `billing_subscriptions` DROP COLUMN `album_warned`;--> statement-breakpoint
ALTER TABLE `exports` DROP COLUMN `parts`;--> statement-breakpoint
-- No Pro plan (owner, 20 Dec 2026): the plans are Free and Plus. Whatever still says Pro becomes Plus.
UPDATE `workspaces` SET `plan_id` = 'plus' WHERE `plan_id` = 'pro';--> statement-breakpoint
UPDATE `billing_subscriptions` SET `plan` = 'plus' WHERE `plan` = 'pro';--> statement-breakpoint
UPDATE `billing_payments` SET `plan` = 'plus' WHERE `plan` = 'pro';--> statement-breakpoint
UPDATE `billing_payments` SET `replaced` = json_set(`replaced`, '$.plan', 'plus') WHERE json_extract(`replaced`, '$.plan') = 'pro';--> statement-breakpoint
-- A code that was only for Pro is ended; the others lose Pro from their list.
UPDATE `coupons` SET `ended_at` = coalesce(`ended_at`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), `plans` = '["plus"]' WHERE `plans` = '["pro"]';--> statement-breakpoint
UPDATE `coupons` SET `plans` = (SELECT json_group_array(value) FROM json_each(`coupons`.`plans`) WHERE value != 'pro') WHERE `plans` LIKE '%"pro"%';--> statement-breakpoint
DELETE FROM `exports` WHERE `kind` = 'album';--> statement-breakpoint
DELETE FROM `feature_flags` WHERE `key` = 'pro_closed';
