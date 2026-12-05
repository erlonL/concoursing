import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

let native: DatabaseSync | undefined;

export function getNativeDb(): DatabaseSync {
  if (native) return native;
  const file = path.resolve(process.env.STUDY_DB_PATH ?? path.join(process.cwd(), "data", "study.db"));
  mkdirSync(path.dirname(file), { recursive: true });
  native = new DatabaseSync(file);
  native.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  applyMigration(native);
  return native;
}

function applyMigration(sqlite: DatabaseSync): void {
  sqlite.exec("CREATE TABLE IF NOT EXISTS app_migration (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const journal = JSON.parse(readFileSync(path.join(process.cwd(), "drizzle/meta/_journal.json"), "utf8")) as { entries: { tag: string }[] };
  for (const { tag: name } of journal.entries) {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      if (!sqlite.prepare("SELECT name FROM app_migration WHERE name = ?").get(name)) {
        const migration = readFileSync(path.join(process.cwd(), "drizzle", `${name}.sql`), "utf8");
        for (const statement of migration.split("--> statement-breakpoint")) {
          if (statement.trim()) sqlite.exec(statement);
        }
        sqlite.prepare("INSERT INTO app_migration (name, applied_at) VALUES (?, ?)").run(name, new Date().toISOString());
      }
      sqlite.exec("COMMIT");
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }
}

// Drizzle 0.45's SQLite proxy lets the local Node SQLite driver serve typed reads.
// Transactions that write several records use the same native connection below.
export const db = drizzle(async (query, params, method) => {
  const statement = getNativeDb().prepare(query);
  statement.setReturnArrays(true);
  const values = params as Parameters<typeof statement.run>;
  if (method === "run") {
    statement.run(...values);
    return { rows: [] };
  }
  if (method === "get") return { rows: (statement.get(...values) as unknown as unknown[] | undefined) ?? [] };
  return { rows: statement.all(...values) as unknown as unknown[][] };
}, { schema });

export function transaction<T>(work: (sqlite: DatabaseSync) => T): T {
  const sqlite = getNativeDb();
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const result = work(sqlite);
    sqlite.exec("COMMIT");
    return result;
  } catch (error) {
    sqlite.exec("ROLLBACK");
    throw error;
  }
}
