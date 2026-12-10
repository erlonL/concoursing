import { randomInt, randomUUID } from "node:crypto";
import { db, getNativeDb, transaction } from "./client";
import { response as responseTable } from "./schema";
import { categoryLabel, getQuestion, isPracticeQuestion, questionsFor, revision, toPublicQuestion, letters, type ExamQuestion, type CategoryFilter, type Letter } from "../exam";
import { grade, progress, sessionTotals, type Result, type ScoredResponse } from "../scoring";
import { DEFAULT_SECONDS, MAX_SECONDS, nextPosition, persistedRemaining } from "../timer";

export class StudyError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export type Mode = "review" | "timed";
export type Ordering = "sequential" | "shuffled";
export type Session = {
  id: string; revision: string; mode: Mode; category: CategoryFilter; ordering: Ordering;
  order: string[]; optionOrders: Record<string, Letter[]>; position: number; state: "active" | "completed";
  remainingSeconds: number; secondsPerQuestion: number; questionElapsedMs: number; timingComplete: boolean; createdAt: string; updatedAt: string; completedAt: string | null;
};
export type Response = ScoredResponse & {
  id: string; sessionId: string; actionId: string; keyRevision: string;
  keyStatus: "scored" | "annulled"; keyLetter: Letter | null; elapsedMs: number | null;
};

type SessionRow = {
  id: string; revision: string; mode: Mode; category: CategoryFilter; ordering: Ordering;
  question_order: string; option_orders: string; position: number; state: "active" | "completed";
  remaining_budget_seconds: number; seconds_per_question: number; question_elapsed_ms: number; timing_complete: number; created_at: string; updated_at: string; completed_at: string | null;
};
type ResponseRow = {
  id: string; session_id: string; question_id: string; action_id: string;
  choice: Letter | null; key_revision: string; key_status: "scored" | "annulled";
  key_letter: Letter | null; result: Result; answered_at: string; elapsed_ms: number | null;
};

function sessionFromRow(row: SessionRow): Session {
  const originalOrder = JSON.parse(row.question_order) as string[];
  const order = originalOrder.filter(isPracticeQuestion);
  const position = row.state === "completed" ? order.length : originalOrder.slice(0, row.position).filter(isPracticeQuestion).length;
  return {
    id: row.id, revision: row.revision, mode: row.mode, category: row.category,
    ordering: row.ordering, order,
    optionOrders: JSON.parse(row.option_orders) as Record<string, Letter[]>,
    position, state: row.state, remainingSeconds: row.remaining_budget_seconds,
    secondsPerQuestion: row.seconds_per_question, questionElapsedMs: row.question_elapsed_ms, timingComplete: Boolean(row.timing_complete),
    createdAt: row.created_at, updatedAt: row.updated_at, completedAt: row.completed_at,
  };
}
function responseFromRow(row: ResponseRow): Response {
  return {
    id: row.id, sessionId: row.session_id, questionId: row.question_id,
    actionId: row.action_id, choice: row.choice, keyRevision: row.key_revision,
    keyStatus: row.key_status, keyLetter: row.key_letter, result: row.result,
    answeredAt: row.answered_at, elapsedMs: row.elapsed_ms,
  };
}
function findSession(id: string): Session {
  const row = getNativeDb().prepare("SELECT * FROM quiz_session WHERE id = ?").get(id) as SessionRow | undefined;
  if (!row) throw new StudyError("Sessão não encontrada", 404);
  if (row.revision !== revision) throw new StudyError("Revisão do exame indisponível", 409);
  const originalOrder = JSON.parse(row.question_order) as string[];
  const retained = originalOrder.filter(isPracticeQuestion);
  if (row.state === "active" && retained.length !== originalOrder.length) {
    const position = originalOrder.slice(0, row.position).filter(isPracticeQuestion).length;
    const completed = position >= retained.length;
    const currentRemoved = !isPracticeQuestion(originalOrder[row.position]);
    getNativeDb().prepare("UPDATE quiz_session SET question_order = ?, position = ?, state = ?, remaining_budget_seconds = ?, question_elapsed_ms = ?, completed_at = ? WHERE id = ? AND question_order = ? AND position = ?")
      .run(JSON.stringify(retained), position, completed ? "completed" : "active", currentRemoved ? row.seconds_per_question : row.remaining_budget_seconds, currentRemoved ? 0 : row.question_elapsed_ms, completed ? new Date().toISOString() : null, id, row.question_order, row.position);
    return findSession(id);
  }
  // Existing answers retain their original letters. Unanswered items in older
  // active sessions adopt persisted shuffles on their next load.
  if (row.state === "active" && row.option_orders === "{}") {
    const answered = new Set(findResponses(id).map((response) => response.questionId));
    const orders = Object.fromEntries((JSON.parse(row.question_order) as string[]).map((questionId) => [questionId, answered.has(questionId) ? [...letters] : shuffled(letters)]));
    getNativeDb().prepare("UPDATE quiz_session SET option_orders = ? WHERE id = ? AND option_orders = '{}'").run(JSON.stringify(orders), id);
    return sessionFromRow(getNativeDb().prepare("SELECT * FROM quiz_session WHERE id = ?").get(id) as SessionRow);
  }
  return sessionFromRow(row);
}
function findResponses(id: string): Response[] {
  return (getNativeDb().prepare("SELECT * FROM response WHERE session_id = ? ORDER BY answered_at, rowid").all(id) as ResponseRow[]).map(responseFromRow);
}

function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function displayLetter(session: Session, questionId: string, canonical: Letter | null): Letter | null {
  if (canonical === null) return null;
  const order = session.optionOrders[questionId] ?? letters;
  return letters[order.indexOf(canonical)];
}

export function questionForSession(session: Session, questionId: string): ExamQuestion {
  if (!session.order.includes(questionId)) throw new StudyError("Questão fora da sessão", 404);
  const question = getQuestion(questionId)!;
  const order = session.optionOrders[questionId] ?? letters;
  return {
    ...question,
    options: Object.fromEntries(letters.map((letter, index) => [letter, question.options[order[index]]])) as Record<Letter, string>,
    marks: { stem: question.marks.stem, ...Object.fromEntries(letters.map((letter, index) => [letter, question.marks[order[index]]])) },
    key: displayLetter(session, questionId, question.key),
  };
}

export function startSession(mode: Mode, category: CategoryFilter, ordering: Ordering, count?: number, secondsPerQuestion = DEFAULT_SECONDS): Session {
  if (!( ["review", "timed"] as string[]).includes(mode)) throw new StudyError("Modo inválido", 400);
  if (!( ["all", "portugues", "legislacao-etica", "especificos"] as string[]).includes(category)) throw new StudyError("Categoria inválida", 400);
  if (!( ["sequential", "shuffled"] as string[]).includes(ordering)) throw new StudyError("Ordem inválida", 400);
  if (!Number.isInteger(secondsPerQuestion) || secondsPerQuestion < 1 || secondsPerQuestion > MAX_SECONDS) throw new StudyError("Tempo por questão inválido", 400);
  const available = questionsFor(category);
  const size = count ?? available.length;
  if (!Number.isInteger(size) || size < 1 || size > available.length) throw new StudyError("Quantidade de questões inválida para esta área", 400);
  // A subset is sampled randomly, independent of its presentation order.
  const selected = size === available.length ? [...available] : shuffled(available).slice(0, size);
  const ordered = ordering === "shuffled" ? shuffled(selected) : selected.sort((a, b) => a.number - b.number);
  const ids = ordered.map((question) => question.id);
  const optionOrders = Object.fromEntries(ids.map((questionId) => [questionId, shuffled(letters)]));
  const id = randomUUID();
  const now = new Date().toISOString();
  getNativeDb().prepare("INSERT INTO quiz_session (id,revision,mode,category,ordering,question_order,option_orders,position,state,remaining_budget_seconds,seconds_per_question,timing_complete,created_at,updated_at) VALUES (?,?,?,?,?,?,?,0,'active',?,?,1,?,?)")
    .run(id, revision, mode, category, ordering, JSON.stringify(ids), JSON.stringify(optionOrders), secondsPerQuestion, secondsPerQuestion, now, now);
  return findSession(id);
}

export function getSession(id: string): Session { return findSession(id); }
export function getSessionResponses(id: string): Response[] { findSession(id); return findResponses(id); }

export function sessionView(id: string) {
  const session = findSession(id);
  const responses = findResponses(id).filter((response) => session.order.includes(response.questionId));
  const currentId = session.order[session.position];
  const question = currentId ? questionForSession(session, currentId) : undefined;
  const currentResponse = currentId ? responses.find((r) => r.questionId === currentId) : undefined;
  const revealKey = session.mode === "review" && Boolean(currentResponse?.choice);
  return {
    session,
    categoryLabel: categoryLabel(session.category),
    question: question ? toPublicQuestion(question, revealKey) : null,
    response: currentResponse ? {
      choice: displayLetter(session, currentId, currentResponse.choice),
      elapsedMs: currentResponse.elapsedMs,
      ...(session.mode === "review" ? { result: currentResponse.result } : {}),
    } : null,
    answeredCount: responses.filter((r) => r.choice).length,
  };
}

export function answerQuestion(sessionId: string, questionId: string, choice: Letter | null, actionId: string, elapsedMilliseconds?: number): Response {
  if (!/^[0-9a-f-]{36}$/i.test(actionId)) throw new StudyError("Identificador da ação inválido", 400);
  if (choice !== null && !(["A", "B", "C", "D", "E"] as string[]).includes(choice)) throw new StudyError("Alternativa inválida", 400);
  const submittedSession = findSession(sessionId);
  const canonicalChoice = choice === null ? null : (submittedSession.optionOrders[questionId] ?? letters)[letters.indexOf(choice)];
  return transaction((sqlite) => {
    const priorAction = sqlite.prepare("SELECT * FROM response WHERE action_id = ?").get(actionId) as ResponseRow | undefined;
    if (priorAction) {
      if (priorAction.session_id === sessionId && priorAction.question_id === questionId && priorAction.choice === canonicalChoice) return responseFromRow(priorAction);
      throw new StudyError("Ação já usada para outra resposta", 409);
    }
    const session = findSession(sessionId);
    if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Questão fora da posição ativa", 409);
    const existing = sqlite.prepare("SELECT * FROM response WHERE session_id = ? AND question_id = ?").get(sessionId, questionId) as ResponseRow | undefined;
    if (existing) {
      if (existing.choice === canonicalChoice) return responseFromRow(existing);
      throw new StudyError("Resposta já registrada; inicie outra sessão para repetir", 409);
    }
    const timed = applyQuestionTime(sqlite, session, questionId, elapsedMilliseconds);
    const question = getQuestion(questionId);
    if (!question) throw new StudyError("Questão não encontrada", 404);
    const id = randomUUID();
    const now = new Date().toISOString();
    sqlite.prepare("INSERT INTO response (id,session_id,question_id,action_id,choice,key_revision,key_status,key_letter,result,answered_at,elapsed_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, sessionId, questionId, actionId, canonicalChoice, session.revision, question.keyStatus, question.key, grade(question, canonicalChoice), now, timed.questionElapsedMs);
    sqlite.prepare("UPDATE quiz_session SET updated_at = ? WHERE id = ?").run(now, sessionId);
    return responseFromRow(sqlite.prepare("SELECT * FROM response WHERE id = ?").get(id) as ResponseRow);
  });
}

function applyQuestionTime(sqlite: ReturnType<typeof getNativeDb>, session: Session, questionId: string, reported?: number): Session {
  if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Tempo fora da questão ativa", 409);
  if (reported !== undefined && (!Number.isSafeInteger(reported) || reported < 0)) throw new StudyError("Tempo decorrido inválido", 400);
  // A delayed heartbeat cannot change the duration of an already recorded answer.
  if (sqlite.prepare("SELECT id FROM response WHERE session_id = ? AND question_id = ?").get(session.id, questionId)) return session;
  const elapsed = Math.min(session.mode === "timed" ? session.secondsPerQuestion * 1000 : Number.MAX_SAFE_INTEGER, Math.max(session.questionElapsedMs, reported ?? session.questionElapsedMs));
  const remaining = session.mode === "timed" ? Math.max(0, session.secondsPerQuestion - Math.floor(elapsed / 1000)) : session.remainingSeconds;
  sqlite.prepare("UPDATE quiz_session SET question_elapsed_ms = ?, remaining_budget_seconds = ?, updated_at = ? WHERE id = ?")
    .run(elapsed, remaining, new Date().toISOString(), session.id);
  return { ...session, questionElapsedMs: elapsed, remainingSeconds: remaining };
}

export function saveQuestionTime(sessionId: string, questionId: string, elapsedMilliseconds: number): Session {
  return transaction((sqlite) => applyQuestionTime(sqlite, findSession(sessionId), questionId, elapsedMilliseconds));
}

export function saveRemaining(sessionId: string, questionId: string, remaining: number): Session {
  return transaction((sqlite) => {
    const session = findSession(sessionId);
    if (session.mode !== "timed") throw new StudyError("Cronômetro indisponível", 409);
    const next = persistedRemaining(session.remainingSeconds, remaining, session.secondsPerQuestion);
    return applyQuestionTime(sqlite, session, questionId, (session.secondsPerQuestion - next) * 1000);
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
    sqlite.prepare("UPDATE quiz_session SET position = ?, state = ?, remaining_budget_seconds = ?, question_elapsed_ms = 0, updated_at = ?, completed_at = ? WHERE id = ?")
      .run(position, done ? "completed" : "active", session.secondsPerQuestion, now, done ? now : null, sessionId);
    return findSession(sessionId);
  });
}

export function finishSession(sessionId: string, timing?: { questionId: string; elapsedMilliseconds: number }): Session {
  return transaction((sqlite) => {
    let session = findSession(sessionId);
    if (session.state === "completed") return session;
    if (timing) session = applyQuestionTime(sqlite, session, timing.questionId, timing.elapsedMilliseconds);
    const now = new Date().toISOString();
    for (const questionId of session.order) {
      if (sqlite.prepare("SELECT id FROM response WHERE session_id = ? AND question_id = ?").get(sessionId, questionId)) continue;
      const question = getQuestion(questionId)!;
      sqlite.prepare("INSERT INTO response (id,session_id,question_id,action_id,choice,key_revision,key_status,key_letter,result,answered_at,elapsed_ms) VALUES (?,?,?,?,NULL,?,?,?,?,?,?)")
        .run(randomUUID(), sessionId, questionId, randomUUID(), session.revision, question.keyStatus, question.key, grade(question, null), now, questionId === session.order[session.position] ? session.questionElapsedMs : session.timingComplete ? 0 : null);
    }
    sqlite.prepare("UPDATE quiz_session SET state = 'completed', position = ?, completed_at = ?, updated_at = ? WHERE id = ?")
      .run(session.order.length, now, now, sessionId);
    return findSession(sessionId);
  });
}

export function resultView(id: string) {
  const session = findSession(id);
  if (session.state !== "completed") throw new StudyError("Sessão ainda em andamento", 409);
  const responses = findResponses(id).filter((response) => session.order.includes(response.questionId));
  const recordedTimeMs = responses.reduce((sum, response) => sum + (response.elapsedMs ?? 0), 0);
  return { session, totals: sessionTotals(session.order, responses), responses, timing: {
    recordedTimeMs,
    complete: session.timingComplete && responses.every((response) => response.elapsedMs !== null),
    durationMs: session.completedAt ? Math.max(0, Date.parse(session.completedAt) - Date.parse(session.createdAt)) : null,
  } };
}

export function reviewQuestion(sessionId: string, questionId: string) {
  const { session, responses } = resultView(sessionId);
  const question = questionForSession(session, questionId);
  const response = responses.find((item) => item.questionId === questionId);
  return {
    question: toPublicQuestion(question, true),
    choice: displayLetter(session, questionId, response?.choice ?? null),
    result: response?.result ?? "unanswered",
    elapsedMs: response?.elapsedMs ?? null,
    note: getNote(sessionId, questionId),
  };
}

export function deleteSession(id: string): void {
  transaction((sqlite) => {
    findSession(id);
    sqlite.prepare("DELETE FROM quiz_session WHERE id = ?").run(id);
  });
}

export function sessionScore(session: Session): { correct: number; total: number } | null {
  if (session.state !== "completed") return null;
  const totals = sessionTotals(session.order, findResponses(session.id).filter((r) => session.order.includes(r.questionId)));
  return { correct: totals.correct, total: totals.answeredScorable };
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
  if (saved && !isPracticeQuestion(questionId)) throw new StudyError("Questão não encontrada", 404);
  const sqlite = getNativeDb();
  if (saved) sqlite.prepare("INSERT OR IGNORE INTO saved_question (revision,question_id,created_at) VALUES (?,?,?)").run(revision, questionId, new Date().toISOString());
  else sqlite.prepare("DELETE FROM saved_question WHERE revision = ? AND question_id = ?").run(revision, questionId);
  return saved;
}
export function savedIds(): string[] {
  return (getNativeDb().prepare("SELECT question_id FROM saved_question WHERE revision = ? ORDER BY created_at DESC").all(revision) as { question_id: string }[]).map((r) => r.question_id).filter(isPracticeQuestion);
}
export function isSaved(questionId: string): boolean {
  return Boolean(getNativeDb().prepare("SELECT 1 FROM saved_question WHERE revision = ? AND question_id = ?").get(revision, questionId));
}
function noteSession(sessionId: string, questionId: string): Session {
  const session = findSession(sessionId);
  if (!session.order.includes(questionId)) throw new StudyError("Questão fora da sessão", 404);
  return session;
}
export function saveNote(sessionId: string, questionId: string, body: string): string {
  const session = noteSession(sessionId, questionId);
  if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Anotação fora da questão ativa", 409);
  if (body.length > 10000) throw new StudyError("Nota muito longa", 400);
  getNativeDb().prepare("INSERT INTO session_note (session_id,question_id,body,updated_at) VALUES (?,?,?,?) ON CONFLICT (session_id,question_id) DO UPDATE SET body=excluded.body, updated_at=excluded.updated_at")
    .run(sessionId, questionId, body, new Date().toISOString());
  return body;
}
export function getNote(sessionId: string, questionId: string): string {
  noteSession(sessionId, questionId);
  return (getNativeDb().prepare("SELECT body FROM session_note WHERE session_id = ? AND question_id = ?").get(sessionId, questionId) as { body: string } | undefined)?.body ?? "";
}
export function getLegacyNote(questionId: string): string {
  return (getNativeDb().prepare("SELECT body FROM note WHERE revision = ? AND question_id = ?").get(revision, questionId) as { body: string } | undefined)?.body ?? "";
}
export function notes(): { sessionId: string | null; questionId: string; body: string; updatedAt: string; createdAt: string | null }[] {
  return (getNativeDb().prepare(`
    SELECT n.session_id,n.question_id,n.body,n.updated_at,s.created_at FROM session_note n
    JOIN quiz_session s ON s.id = n.session_id WHERE s.revision = ? AND trim(n.body) != ''
    UNION ALL
    SELECT NULL AS session_id,question_id,body,updated_at,NULL AS created_at FROM note WHERE revision = ? AND trim(body) != ''
    ORDER BY updated_at DESC
  `).all(revision, revision) as { session_id: string | null; question_id: string; body: string; updated_at: string; created_at: string | null }[])
    .map((row) => ({ sessionId: row.session_id, questionId: row.question_id, body: row.body, updatedAt: row.updated_at, createdAt: row.created_at }));
}
