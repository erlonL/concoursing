import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const quizSession = sqliteTable("quiz_session", {
  id: text("id").primaryKey(),
  revision: text("revision").notNull(),
  mode: text("mode", { enum: ["review", "timed"] }).notNull(),
  category: text("category", { enum: ["all", "portugues", "legislacao-etica", "especificos"] }).notNull(),
  ordering: text("ordering", { enum: ["sequential", "shuffled"] }).notNull(),
  questionOrder: text("question_order").notNull(),
  optionOrders: text("option_orders").notNull().default("{}"),
  position: integer("position").notNull().default(0),
  state: text("state", { enum: ["active", "completed"] }).notNull().default("active"),
  // Keep the old bounded column for non-destructive upgrade of existing files.
  legacyRemainingSeconds: integer("remaining_seconds").notNull().default(120),
  remainingSeconds: integer("remaining_budget_seconds").notNull().default(120),
  secondsPerQuestion: integer("seconds_per_question").notNull().default(120),
  questionElapsedMs: integer("question_elapsed_ms").notNull().default(0),
  timingComplete: integer("timing_complete").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  completedAt: text("completed_at"),
}, (table) => [
  index("quiz_session_state_updated_idx").on(table.state, table.updatedAt),
  check("quiz_session_position_nonnegative", sql`${table.position} >= 0`),
  check("quiz_session_remaining_bounds", sql`${table.legacyRemainingSeconds} >= 0 AND ${table.legacyRemainingSeconds} <= 120`),
]);

export const response = sqliteTable("response", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull().references(() => quizSession.id, { onDelete: "cascade" }),
  questionId: text("question_id").notNull(),
  actionId: text("action_id").notNull(),
  choice: text("choice", { enum: ["A", "B", "C", "D", "E"] }),
  keyRevision: text("key_revision").notNull(),
  keyStatus: text("key_status", { enum: ["scored", "annulled"] }).notNull(),
  keyLetter: text("key_letter", { enum: ["A", "B", "C", "D", "E"] }),
  result: text("result", { enum: ["correct", "incorrect", "annulled", "unanswered"] }).notNull(),
  answeredAt: text("answered_at").notNull(),
  elapsedMs: integer("elapsed_ms"),
}, (table) => [
  uniqueIndex("response_session_question_uq").on(table.sessionId, table.questionId),
  uniqueIndex("response_action_uq").on(table.actionId),
  index("response_question_idx").on(table.questionId),
]);

export const savedQuestion = sqliteTable("saved_question", {
  revision: text("revision").notNull(),
  questionId: text("question_id").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [primaryKey({ columns: [table.revision, table.questionId] })]);

export const note = sqliteTable("note", {
  revision: text("revision").notNull(),
  questionId: text("question_id").notNull(),
  body: text("body").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [primaryKey({ columns: [table.revision, table.questionId] })]);

// The original note table is retained as a read-only legacy archive.
export const sessionNote = sqliteTable("session_note", {
  sessionId: text("session_id").notNull().references(() => quizSession.id, { onDelete: "cascade" }),
  questionId: text("question_id").notNull(),
  body: text("body").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [primaryKey({ columns: [table.sessionId, table.questionId] })]);
