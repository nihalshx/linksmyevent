CREATE TABLE `billing_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`user_id` text,
	`kind` text NOT NULL,
	`plan` text,
	`period` text,
	`build_request_id` text,
	`amount_paise` integer NOT NULL,
	`list_paise` integer NOT NULL,
	`coupon_id` text,
	`offer_id` text,
	`credit_paise` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'created' NOT NULL,
	`razorpay_order_id` text,
	`razorpay_subscription_id` text,
	`razorpay_payment_id` text,
	`razorpay_refund_id` text,
	`invoice_number` text,
	`invoice` text,
	`paid_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`build_request_id`) REFERENCES `build_requests`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_payments_razorpay_order_id_unique` ON `billing_payments` (`razorpay_order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_payments_razorpay_payment_id_unique` ON `billing_payments` (`razorpay_payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_payments_invoice_number_unique` ON `billing_payments` (`invoice_number`);--> statement-breakpoint
CREATE INDEX `billing_payments_workspace_idx` ON `billing_payments` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `billing_payments_status_idx` ON `billing_payments` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `billing_payments_subscription_idx` ON `billing_payments` (`razorpay_subscription_id`);--> statement-breakpoint
CREATE TABLE `billing_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`plan` text NOT NULL,
	`period` text NOT NULL,
	`status` text NOT NULL,
	`razorpay_subscription_id` text,
	`current_period_end` text NOT NULL,
	`cancel_at_end` integer DEFAULT false NOT NULL,
	`grace_until` text,
	`reminded` integer DEFAULT 0 NOT NULL,
	`album_delete_at` text,
	`album_warned` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_subscriptions_workspace_id_unique` ON `billing_subscriptions` (`workspace_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_subscriptions_razorpay_subscription_id_unique` ON `billing_subscriptions` (`razorpay_subscription_id`);--> statement-breakpoint
CREATE TABLE `coupon_uses` (
	`coupon_id` text NOT NULL,
	`workspace_id` text NOT NULL,
	`payment_id` text NOT NULL,
	PRIMARY KEY(`coupon_id`, `workspace_id`),
	FOREIGN KEY (`coupon_id`) REFERENCES `coupons`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `coupons` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`pct` integer,
	`off_paise` integer,
	`plans` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`max_uses` integer,
	`used` integer DEFAULT 0 NOT NULL,
	`ended_at` text,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `coupons_code_unique` ON `coupons` (`code`);--> statement-breakpoint
CREATE TABLE `invoice_counters` (
	`year` text PRIMARY KEY NOT NULL,
	`next` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `webhook_events` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`received_at` text NOT NULL,
	`done` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE `domains` ADD `paused_by_plan` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `events` ADD `offline_by_plan` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `paid_until` text;