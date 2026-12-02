CREATE TABLE `deleted_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`pages` integer NOT NULL,
	`guests` integer NOT NULL,
	`replies` integer NOT NULL,
	`photos` integer NOT NULL
);
