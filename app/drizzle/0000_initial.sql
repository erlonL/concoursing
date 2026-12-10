CREATE TABLE `note` (
	`revision` text NOT NULL,
	`question_id` text NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`revision`, `question_id`)
);
--> statement-breakpoint
CREATE TABLE `quiz_session` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` text NOT NULL,
	`mode` text NOT NULL,
	`category` text NOT NULL,
	`ordering` text NOT NULL,
	`question_order` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`state` text DEFAULT 'active' NOT NULL,
	`remaining_seconds` integer DEFAULT 120 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`completed_at` text,
	CONSTRAINT "quiz_session_position_nonnegative" CHECK("quiz_session"."position" >= 0),
	CONSTRAINT "quiz_session_remaining_bounds" CHECK("quiz_session"."remaining_seconds" >= 0 AND "quiz_session"."remaining_seconds" <= 120)
);
--> statement-breakpoint
CREATE INDEX `quiz_session_state_updated_idx` ON `quiz_session` (`state`,`updated_at`);--> statement-breakpoint
CREATE TABLE `response` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`question_id` text NOT NULL,
	`action_id` text NOT NULL,
	`choice` text,
	`key_revision` text NOT NULL,
	`key_status` text NOT NULL,
	`key_letter` text,
	`result` text NOT NULL,
	`answered_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `quiz_session`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `response_session_question_uq` ON `response` (`session_id`,`question_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `response_action_uq` ON `response` (`action_id`);--> statement-breakpoint
CREATE INDEX `response_question_idx` ON `response` (`question_id`);--> statement-breakpoint
CREATE TABLE `saved_question` (
	`revision` text NOT NULL,
	`question_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`revision`, `question_id`)
);
