CREATE TABLE `design_looks` (
	`template_id` text PRIMARY KEY NOT NULL,
	`base_version` text NOT NULL,
	`look` text NOT NULL,
	`report` text NOT NULL,
	`updated_by` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `templates`(`id`) ON UPDATE no action ON DELETE cascade
);
