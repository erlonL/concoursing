ALTER TABLE `quiz_session` ADD `remaining_budget_seconds` integer DEFAULT 120 NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_session` ADD `seconds_per_question` integer DEFAULT 120 NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_session` ADD `question_elapsed_ms` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_session` ADD `timing_complete` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `response` ADD `elapsed_ms` integer;
--> statement-breakpoint
UPDATE quiz_session SET remaining_budget_seconds = remaining_seconds,
  question_elapsed_ms = CASE WHEN state = 'active' AND mode = 'timed' THEN (120 - remaining_seconds) * 1000 ELSE 0 END;
