CREATE TABLE `album_face_photos` (
	`face_id` text NOT NULL,
	`photo_id` text NOT NULL,
	PRIMARY KEY(`face_id`, `photo_id`),
	FOREIGN KEY (`face_id`) REFERENCES `album_faces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`photo_id`) REFERENCES `album_photos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `album_face_photos_photo_idx` ON `album_face_photos` (`photo_id`);--> statement-breakpoint
CREATE TABLE `album_faces` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`centre` text NOT NULL,
	`n` integer DEFAULT 1 NOT NULL,
	`hidden` integer DEFAULT false NOT NULL,
	`r2_key` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `album_faces_event_idx` ON `album_faces` (`event_id`);--> statement-breakpoint
CREATE TABLE `album_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`function_id` text,
	`r2_key` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`bytes` integer NOT NULL,
	`full_bytes` integer NOT NULL,
	`full_mime` text NOT NULL,
	`uploaded_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `album_photos_event_idx` ON `album_photos` (`event_id`);--> statement-breakpoint
ALTER TABLE `exports` ADD `parts` integer DEFAULT 1 NOT NULL;