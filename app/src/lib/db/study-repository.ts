import { randomUUID } from "node:crypto";
import { db, getNativeDb, transaction } from "./client";
import { response as responseTable } from "./schema";
import { categoryLabel, getQuestion, questionsFor, revision, toPublicQuestion, type CategoryFilter, type Letter } from "../exam";
import { grade, progress, sessionTotals, type Result, type ScoredResponse } from "../scoring";
import { DEFAULT_SECONDS, nextPosition, persistedRemaining } from "../timer";

export class StudyError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export type Mode = "review" | "timed";
export type Ordering = "sequential" | "shuffled";
export type Session = {
  id: string; revision: string; mode: Mode; category: CategoryFilter; ordering: Ordering;
  order: string[]; position: number; state: "active" | "completed";
  remainingSeconds: number; createdAt: string; updatedAt: string; completedAt: string | null;
};
export type Response = ScoredResponse & {
  id: string; sessionId: string; actionId: string; keyRevision: string;
  keyStatus: "scored" | "annulled"; keyLetter: Letter | null;
};

type SessionRow = {
  id: string; revision: string; mode: Mode; category: CategoryFilter; ordering: Ordering;
  question_order: string; position: number; state: "active" | "completed";
  remaining_seconds: number; created_at: string; updated_at: string; completed_at: string | null;
};
type ResponseRow = {
  id: string; session_id: string; question_id: string; action_id: string;
  choice: Letter | null; key_revision: string; key_status: "scored" | "annulled";
  key_letter: Letter | null; result: Result; answered_at: string;
};

function sessionFromRow(row: SessionRow): Session {
  return {
    id: row.id, revision: row.revision, mode: row.mode, category: row.category,
    ordering: row.ordering, order: JSON.parse(row.question_order) as string[],
    position: row.position, state: row.state, remainingSeconds: row.remaining_seconds,
    createdAt: row.created_at, updatedAt: row.updated_at, completedAt: row.completed_at,
  };
}
function responseFromRow(row: ResponseRow): Response {
  return {
    id: row.id, sessionId: row.session_id, questionId: row.question_id,
    actionId: row.action_id, choice: row.choice, keyRevision: row.key_revision,
    keyStatus: row.key_status, keyLetter: row.key_letter, result: row.result,
    answeredAt: row.answered_at,
  };
}
function findSession(id: string): Session {
  const row = getNativeDb().prepare("SELECT * FROM quiz_session WHERE id = ?").get(id) as SessionRow | undefined;
  if (!row) throw new StudyError("Sessão não encontrada", 404);
  if (row.revision !== revision) throw new StudyError("Revisão do exame indisponível", 409);
  return sessionFromRow(row);
}
function findResponses(id: string): Response[] {
  return (getNativeDb().prepare("SELECT * FROM response WHERE session_id = ? ORDER BY answered_at, rowid").all(id) as ResponseRow[]).map(responseFromRow);
}

export function startSession(mode: Mode, category: CategoryFilter, ordering: Ordering): Session {
  if (!(["review", "timed"] as string[]).includes(mode)) throw new StudyError("Modo inválido", 400);
  if (!(["all", "portugues", "legislacao-etica", "especificos"] as string[]).includes(category)) throw new StudyError("Categoria inválida", 400);
  if (!(["sequential", "shuffled"] as string[]).includes(ordering)) throw new StudyError("Ordem inválida", 400);
  const ids = questionsFor(category).map((q) => q.id);
  if (ordering === "shuffled") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  getNativeDb().prepare("INSERT INTO quiz_session (id,revision,mode,category,ordering,question_order,position,state,remaining_seconds,created_at,updated_at) VALUES (?,?,?,?,?,?,0,'active',?,?,?)")
    .run(id, revision, mode, category, ordering, JSON.stringify(ids), DEFAULT_SECONDS, now, now);
  return findSession(id);
}

export function getSession(id: string): Session { return findSession(id); }
export function getSessionResponses(id: string): Response[] { findSession(id); return findResponses(id); }

export function sessionView(id: string) {
  const session = findSession(id);
  const responses = findResponses(id);
  const currentId = session.order[session.position];
  const question = currentId ? getQuestion(currentId) : undefined;
  const currentResponse = currentId ? responses.find((r) => r.questionId === currentId) : undefined;
  const revealKey = session.mode === "review" && Boolean(currentResponse?.choice);
  return {
    session,
    categoryLabel: categoryLabel(session.category),
    question: question ? toPublicQuestion(question, revealKey) : null,
    response: currentResponse ? {
      choice: currentResponse.choice,
      ...(session.mode === "review" ? { result: currentResponse.result } : {}),
    } : null,
    answeredCount: responses.filter((r) => r.choice).length,
  };
}

export function answerQuestion(sessionId: string, questionId: string, choice: Letter | null, actionId: string): Response {
  if (!/^[0-9a-f-]{36}$/i.test(actionId)) throw new StudyError("Identificador da ação inválido", 400);
  if (choice !== null && !(["A", "B", "C", "D", "E"] as string[]).includes(choice)) throw new StudyError("Alternativa inválida", 400);
  return transaction((sqlite) => {
    const priorAction = sqlite.prepare("SELECT * FROM response WHERE action_id = ?").get(actionId) as ResponseRow | undefined;
    if (priorAction) {
      if (priorAction.session_id === sessionId && priorAction.question_id === questionId && priorAction.choice === choice) return responseFromRow(priorAction);
      throw new StudyError("Ação já usada para outra resposta", 409);
    }
    const session = findSession(sessionId);
    if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Questão fora da posição ativa", 409);
    const existing = sqlite.prepare("SELECT * FROM response WHERE session_id = ? AND question_id = ?").get(sessionId, questionId) as ResponseRow | undefined;
    if (existing) {
      if (existing.choice === choice) return responseFromRow(existing);
      throw new StudyError("Resposta já registrada; inicie outra sessão para repetir", 409);
    }
    const question = getQuestion(questionId);
    if (!question) throw new StudyError("Questão não encontrada", 404);
    const id = randomUUID();
    const now = new Date().toISOString();
    sqlite.prepare("INSERT INTO response (id,session_id,question_id,action_id,choice,key_revision,key_status,key_letter,result,answered_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(id, sessionId, questionId, actionId, choice, session.revision, question.keyStatus, question.key, grade(question, choice), now);
    sqlite.prepare("UPDATE quiz_session SET updated_at = ? WHERE id = ?").run(now, sessionId);
    return responseFromRow(sqlite.prepare("SELECT * FROM response WHERE id = ?").get(id) as ResponseRow);
  });
}

export function saveRemaining(sessionId: string, questionId: string, remaining: number): Session {
  return transaction((sqlite) => {
    const session = findSession(sessionId);
    if (session.state !== "active" || session.mode !== "timed" || session.order[session.position] !== questionId) throw new StudyError("Cronômetro indisponível", 409);
    const next = persistedRemaining(session.remainingSeconds, remaining);
    sqlite.prepare("UPDATE quiz_session SET remaining_seconds = ?, updated_at = ? WHERE id = ?")
      .run(next, new Date().toISOString(), sessionId);
    return findSession(sessionId);
  });
}

export function advanceSession(sessionId: string): Session {
  return transaction((sqlite) => {
    const session = findSession(sessionId);
    if (session.state !== "active") return session;
    const currentId = session.order[session.position];
    const existing = sqlite.prepare("SELECT id FROM response WHERE session_id = ? AND question_id = ?").get(sessionId, currentId);
    if (!existing) throw new StudyError("Registre uma resposta antes de avançar", 409);
    const position = nextPosition(session.position, session.order.length);
    const done = position === session.order.length;
    const now = new Date().toISOString();
    sqlite.prepare("UPDATE quiz_session SET position = ?, state = ?, remaining_seconds = ?, updated_at = ?, completed_at = ? WHERE id = ?")
      .run(position, done ? "completed" : "active", DEFAULT_SECONDS, now, done ? now : null, sessionId);
    return findSession(sessionId);
  });
}

export function finishSession(sessionId: string): Session {
  return transaction((sqlite) => {
    const session = findSession(sessionId);
    if (session.state === "completed") return session;
    const now = new Date().toISOString();
    for (const questionId of session.order) {
      if (sqlite.prepare("SELECT id FROM response WHERE session_id = ? AND question_id = ?").get(sessionId, questionId)) continue;
      const question = getQuestion(questionId)!;
      sqlite.prepare("INSERT INTO response (id,session_id,question_id,action_id,choice,key_revision,key_status,key_letter,result,answered_at) VALUES (?,?,?,?,NULL,?,?,?,?,?)")
        .run(randomUUID(), sessionId, questionId, randomUUID(), session.revision, question.keyStatus, question.key, grade(question, null), now);
    }
    sqlite.prepare("UPDATE quiz_session SET state = 'completed', position = ?, completed_at = ?, updated_at = ? WHERE id = ?")
      .run(session.order.length, now, now, sessionId);
    return findSession(sessionId);
  });
}

export function resultView(id: string) {
  const session = findSession(id);
  if (session.state !== "completed") throw new StudyError("Sessão ainda em andamento", 409);
  const responses = findResponses(id);
  return { session, totals: sessionTotals(session.order, responses), responses };
}

export function history(): Session[] {
  return (getNativeDb().prepare("SELECT * FROM quiz_session ORDER BY updated_at DESC LIMIT 100").all() as SessionRow[]).map(sessionFromRow);
}

export async function dashboard() {
  // Typed Drizzle read over the app-owned SQLite connection.
  const rows = await db.select().from(responseTable);
  return progress(rows.map((row) => ({ questionId: row.questionId, choice: row.choice, result: row.result, answeredAt: row.answeredAt })));
}

export function setSaved(questionId: string, saved: boolean): boolean {
  if (!getQuestion(questionId)) throw new StudyError("Questão não encontrada", 404);
  const sqlite = getNativeDb();
  if (saved) sqlite.prepare("INSERT OR IGNORE INTO saved_question (revision,question_id,created_at) VALUES (?,?,?)").run(revision, questionId, new Date().toISOString());
  else sqlite.prepare("DELETE FROM saved_question WHERE revision = ? AND question_id = ?").run(revision, questionId);
  return saved;
}
export function savedIds(): string[] {
  return (getNativeDb().prepare("SELECT question_id FROM saved_question WHERE revision = ? ORDER BY created_at DESC").all(revision) as { question_id: string }[]).map((r) => r.question_id);
}
export function isSaved(questionId: string): boolean {
  return Boolean(getNativeDb().prepare("SELECT 1 FROM saved_question WHERE revision = ? AND question_id = ?").get(revision, questionId));
}
export function saveNote(questionId: string, body: string): string {
  if (!getQuestion(questionId)) throw new StudyError("Questão não encontrada", 404);
  if (body.length > 10000) throw new StudyError("Nota muito longa", 400);
  getNativeDb().prepare("INSERT INTO note (revision,question_id,body,updated_at) VALUES (?,?,?,?) ON CONFLICT (revision,question_id) DO UPDATE SET body=excluded.body, updated_at=excluded.updated_at")
    .run(revision, questionId, body, new Date().toISOString());
  return body;
}
export function getNote(questionId: string): string {
  return (getNativeDb().prepare("SELECT body FROM note WHERE revision = ? AND question_id = ?").get(revision, questionId) as { body: string } | undefined)?.body ?? "";
}
export function notes(): { questionId: string; body: string; updatedAt: string }[] {
  return (getNativeDb().prepare("SELECT question_id,body,updated_at FROM note WHERE revision = ? AND body != '' ORDER BY updated_at DESC").all(revision) as { question_id: string; body: string; updated_at: string }[])
    .map((row) => ({ questionId: row.question_id, body: row.body, updatedAt: row.updated_at }));
}
