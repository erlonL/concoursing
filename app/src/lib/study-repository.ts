import { categoryLabel, getQuestion, isPracticeQuestion, questionsFor, revision, toPublicQuestion, letters, type ExamQuestion, type CategoryFilter, type Letter } from "./exam";
import type { Priority } from "./exam-public";
import { grade, progress, sessionTotals, type ScoredResponse } from "./scoring";
import { DEFAULT_SECONDS, MAX_SECONDS, nextPosition, persistedRemaining } from "./timer";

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
type Note = { sessionId: string; questionId: string; body: string; updatedAt: string };
// Options the learner ruled out, stored as canonical letters like Response.choice.
type Elimination = { sessionId: string; questionId: string; letters: Letter[]; updatedAt: string };
type State = { version: 1; sessions: Session[]; responses: Response[]; saved: { questionId: string; createdAt: string }[]; notes: Note[]; eliminations?: Elimination[] };

// All study data lives in this browser (localStorage), so the app can be served
// as static files. Outside a browser (unit tests) an in-memory copy is used.
const STORAGE_KEY = "concoursing:study:v1";
let memory: string | null = null;

function emptyState(): State { return { version: 1, sessions: [], responses: [], saved: [], notes: [], eliminations: [] }; }
function readRaw(): string | null {
  try { if (typeof localStorage !== "undefined") return localStorage.getItem(STORAGE_KEY); } catch {}
  return memory;
}
function writeRaw(value: string): void {
  try { if (typeof localStorage !== "undefined") { localStorage.setItem(STORAGE_KEY, value); return; } } catch (error) {
    throw new StudyError(error instanceof DOMException && error.name === "QuotaExceededError" ? "Armazenamento do navegador cheio" : "Armazenamento do navegador indisponível", 500);
  }
  memory = value;
}
function load(): State {
  const raw = readRaw();
  if (!raw) return emptyState();
  try {
    const parsed = JSON.parse(raw) as State;
    return parsed.version === 1 ? parsed : emptyState();
  } catch { return emptyState(); }
}
function mutate<T>(work: (state: State) => T): T {
  const state = load();
  const result = work(state);
  writeRaw(JSON.stringify(state));
  return result;
}
/** Test helper: forget all stored study data. */
export function resetStudyData(): void {
  memory = null;
  try { if (typeof localStorage !== "undefined") localStorage.removeItem(STORAGE_KEY); } catch {}
}

function uuid(): string { return crypto.randomUUID(); }
function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function requireSession(state: State, id: string): Session {
  const session = state.sessions.find((item) => item.id === id);
  if (!session) throw new StudyError("Sessão não encontrada", 404);
  if (session.revision !== revision) throw new StudyError("Revisão do exame indisponível", 409);
  return session;
}
function responsesOf(state: State, sessionId: string): Response[] {
  return state.responses.filter((item) => item.sessionId === sessionId);
}
const copy = <T,>(value: T): T => structuredClone(value);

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

/** The latest answer per question. Blank responses (timed out, skipped) do not count as having seen it. */
function latestAnswers(state: State): Map<string, Response> {
  const latest = new Map<string, Response>();
  for (const response of [...state.responses].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))) {
    if (response.choice) latest.set(response.questionId, response);
  }
  return latest;
}
function poolFor(state: State, category: CategoryFilter, priority: Priority): ExamQuestion[] {
  const available = questionsFor(category);
  if (priority === "random") return available;
  const latest = latestAnswers(state);
  return available.filter((question) => priority === "unseen" ? !latest.has(question.id) : latest.get(question.id)?.result === "incorrect");
}
/** How many questions each priority can offer per category, from the answers stored so far. */
export function priorityCounts(): Record<CategoryFilter, Record<Priority, number>> {
  const state = load();
  const priorities: Priority[] = ["random", "unseen", "missed"];
  const categories: CategoryFilter[] = ["all", "portugues", "legislacao-etica", "especificos"];
  return Object.fromEntries(categories.map((category) => [category, Object.fromEntries(priorities.map((priority) => [priority, poolFor(state, category, priority).length]))])) as Record<CategoryFilter, Record<Priority, number>>;
}

export function startSession(mode: Mode, category: CategoryFilter, ordering: Ordering, count?: number, secondsPerQuestion = DEFAULT_SECONDS, priority: Priority = "random"): Session {
  if (!( ["review", "timed"] as string[]).includes(mode)) throw new StudyError("Modo inválido", 400);
  if (!( ["all", "portugues", "legislacao-etica", "especificos"] as string[]).includes(category)) throw new StudyError("Categoria inválida", 400);
  if (!( ["sequential", "shuffled"] as string[]).includes(ordering)) throw new StudyError("Ordem inválida", 400);
  if (!( ["random", "unseen", "missed"] as string[]).includes(priority)) throw new StudyError("Prioridade inválida", 400);
  if (!Number.isInteger(secondsPerQuestion) || secondsPerQuestion < 1 || secondsPerQuestion > MAX_SECONDS) throw new StudyError("Tempo por questão inválido", 400);
  const available = poolFor(load(), category, priority);
  if (available.length === 0) throw new StudyError(priority === "missed" ? "Você não tem questões erradas nesta área" : "Você já respondeu todas as questões desta área", 409);
  const size = count ?? available.length;
  if (!Number.isInteger(size) || size < 1 || size > available.length) throw new StudyError("Quantidade de questões inválida para esta área", 400);
  // A subset is sampled randomly, independent of its presentation order.
  const selected = size === available.length ? [...available] : shuffled(available).slice(0, size);
  const ordered = ordering === "shuffled" ? shuffled(selected) : selected.sort((a, b) => a.number - b.number);
  const ids = ordered.map((question) => question.id);
  const now = new Date().toISOString();
  const session: Session = {
    id: uuid(), revision, mode, category, ordering, order: ids,
    optionOrders: Object.fromEntries(ids.map((questionId) => [questionId, shuffled(letters)])),
    position: 0, state: "active", remainingSeconds: secondsPerQuestion, secondsPerQuestion, questionElapsedMs: 0,
    timingComplete: true, createdAt: now, updatedAt: now, completedAt: null,
  };
  mutate((state) => { state.sessions.push(session); });
  return copy(session);
}

export function getSession(id: string): Session { return copy(requireSession(load(), id)); }
export function getSessionResponses(id: string): Response[] { const state = load(); requireSession(state, id); return copy(responsesOf(state, id)); }

export function sessionView(id: string) {
  const state = load();
  const session = copy(requireSession(state, id));
  const responses = responsesOf(state, id).filter((response) => session.order.includes(response.questionId));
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
    eliminated: currentId ? getEliminated(state, session, currentId) : [],
  };
}

export function answerQuestion(sessionId: string, questionId: string, choice: Letter | null, actionId: string, elapsedMilliseconds?: number): Response {
  if (!/^[0-9a-f-]{36}$/i.test(actionId)) throw new StudyError("Identificador da ação inválido", 400);
  if (choice !== null && !(["A", "B", "C", "D", "E"] as string[]).includes(choice)) throw new StudyError("Alternativa inválida", 400);
  return mutate((state) => {
    const session = requireSession(state, sessionId);
    const canonicalChoice = choice === null ? null : (session.optionOrders[questionId] ?? letters)[letters.indexOf(choice)];
    const priorAction = state.responses.find((item) => item.actionId === actionId);
    if (priorAction) {
      if (priorAction.sessionId === sessionId && priorAction.questionId === questionId && priorAction.choice === canonicalChoice) return copy(priorAction);
      throw new StudyError("Ação já usada para outra resposta", 409);
    }
    if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Questão fora da posição ativa", 409);
    const existing = state.responses.find((item) => item.sessionId === sessionId && item.questionId === questionId);
    if (existing) {
      if (existing.choice === canonicalChoice) return copy(existing);
      throw new StudyError("Resposta já registrada; inicie outra sessão para repetir", 409);
    }
    applyQuestionTime(state, session, questionId, elapsedMilliseconds);
    const question = getQuestion(questionId);
    if (!question) throw new StudyError("Questão não encontrada", 404);
    const now = new Date().toISOString();
    const created: Response = {
      id: uuid(), sessionId, questionId, actionId, choice: canonicalChoice, keyRevision: session.revision,
      keyStatus: question.keyStatus, keyLetter: question.key, result: grade(question, canonicalChoice), answeredAt: now, elapsedMs: session.questionElapsedMs,
    };
    state.responses.push(created);
    session.updatedAt = now;
    return copy(created);
  });
}

function applyQuestionTime(state: State, session: Session, questionId: string, reported?: number): void {
  if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Tempo fora da questão ativa", 409);
  if (reported !== undefined && (!Number.isSafeInteger(reported) || reported < 0)) throw new StudyError("Tempo decorrido inválido", 400);
  // A delayed heartbeat cannot change the duration of an already recorded answer.
  if (state.responses.some((item) => item.sessionId === session.id && item.questionId === questionId)) return;
  const elapsed = Math.min(session.mode === "timed" ? session.secondsPerQuestion * 1000 : Number.MAX_SAFE_INTEGER, Math.max(session.questionElapsedMs, reported ?? session.questionElapsedMs));
  session.questionElapsedMs = elapsed;
  if (session.mode === "timed") session.remainingSeconds = Math.max(0, session.secondsPerQuestion - Math.floor(elapsed / 1000));
  session.updatedAt = new Date().toISOString();
}

export function saveQuestionTime(sessionId: string, questionId: string, elapsedMilliseconds: number): Session {
  return mutate((state) => { const session = requireSession(state, sessionId); applyQuestionTime(state, session, questionId, elapsedMilliseconds); return copy(session); });
}

export function saveRemaining(sessionId: string, questionId: string, remaining: number): Session {
  return mutate((state) => {
    const session = requireSession(state, sessionId);
    if (session.mode !== "timed") throw new StudyError("Cronômetro indisponível", 409);
    const next = persistedRemaining(session.remainingSeconds, remaining, session.secondsPerQuestion);
    applyQuestionTime(state, session, questionId, (session.secondsPerQuestion - next) * 1000);
    return copy(session);
  });
}

export function advanceSession(sessionId: string): Session {
  return mutate((state) => {
    const session = requireSession(state, sessionId);
    if (session.state !== "active") return copy(session);
    const currentId = session.order[session.position];
    if (!state.responses.some((item) => item.sessionId === sessionId && item.questionId === currentId)) throw new StudyError("Registre uma resposta antes de avançar", 409);
    const position = nextPosition(session.position, session.order.length);
    const done = position === session.order.length;
    const now = new Date().toISOString();
    Object.assign(session, { position, state: done ? "completed" : "active", remainingSeconds: session.secondsPerQuestion, questionElapsedMs: 0, updatedAt: now, completedAt: done ? now : null });
    return copy(session);
  });
}

export function finishSession(sessionId: string, timing?: { questionId: string; elapsedMilliseconds: number }): Session {
  return mutate((state) => {
    const session = requireSession(state, sessionId);
    if (session.state === "completed") return copy(session);
    if (timing) applyQuestionTime(state, session, timing.questionId, timing.elapsedMilliseconds);
    const now = new Date().toISOString();
    for (const questionId of session.order) {
      if (state.responses.some((item) => item.sessionId === sessionId && item.questionId === questionId)) continue;
      const question = getQuestion(questionId)!;
      state.responses.push({
        id: uuid(), sessionId, questionId, actionId: uuid(), choice: null, keyRevision: session.revision, keyStatus: question.keyStatus,
        keyLetter: question.key, result: grade(question, null), answeredAt: now,
        elapsedMs: questionId === session.order[session.position] ? session.questionElapsedMs : session.timingComplete ? 0 : null,
      });
    }
    Object.assign(session, { state: "completed", position: session.order.length, completedAt: now, updatedAt: now });
    return copy(session);
  });
}

export function resultView(id: string) {
  const state = load();
  const session = copy(requireSession(state, id));
  if (session.state !== "completed") throw new StudyError("Sessão ainda em andamento", 409);
  const responses = responsesOf(state, id).filter((response) => session.order.includes(response.questionId));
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
    eliminated: getEliminated(load(), session, questionId),
  };
}

export function deleteSession(id: string): void {
  mutate((state) => {
    requireSession(state, id);
    state.sessions = state.sessions.filter((item) => item.id !== id);
    state.responses = state.responses.filter((item) => item.sessionId !== id);
    state.notes = state.notes.filter((item) => item.sessionId !== id);
    state.eliminations = (state.eliminations ?? []).filter((item) => item.sessionId !== id);
  });
}

export function sessionScore(session: Session): { correct: number; total: number } | null {
  if (session.state !== "completed") return null;
  const totals = sessionTotals(session.order, responsesOf(load(), session.id).filter((r) => session.order.includes(r.questionId)));
  return { correct: totals.correct, total: totals.answeredScorable };
}

export function history(): Session[] {
  return copy([...load().sessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 100));
}

export function dashboard() {
  return progress(load().responses.map((row) => ({ questionId: row.questionId, choice: row.choice, result: row.result, answeredAt: row.answeredAt })));
}

export function setSaved(questionId: string, saved: boolean): boolean {
  if (saved && !isPracticeQuestion(questionId)) throw new StudyError("Questão não encontrada", 404);
  mutate((state) => {
    state.saved = state.saved.filter((item) => item.questionId !== questionId);
    if (saved) state.saved.push({ questionId, createdAt: new Date().toISOString() });
  });
  return saved;
}
export function savedIds(): string[] {
  return [...load().saved].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((item) => item.questionId).filter(isPracticeQuestion);
}
export function isSaved(questionId: string): boolean {
  return load().saved.some((item) => item.questionId === questionId);
}
function noteSession(state: State, sessionId: string, questionId: string): Session {
  const session = requireSession(state, sessionId);
  if (!session.order.includes(questionId)) throw new StudyError("Questão fora da sessão", 404);
  return session;
}
export function saveNote(sessionId: string, questionId: string, body: string): string {
  if (body.length > 10000) throw new StudyError("Nota muito longa", 400);
  return mutate((state) => {
    const session = noteSession(state, sessionId, questionId);
    if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Anotação fora da questão ativa", 409);
    const updatedAt = new Date().toISOString();
    const existing = state.notes.find((item) => item.sessionId === sessionId && item.questionId === questionId);
    if (existing) Object.assign(existing, { body, updatedAt }); else state.notes.push({ sessionId, questionId, body, updatedAt });
    return body;
  });
}
export function getNote(sessionId: string, questionId: string): string {
  const state = load();
  noteSession(state, sessionId, questionId);
  return state.notes.find((item) => item.sessionId === sessionId && item.questionId === questionId)?.body ?? "";
}
function getEliminated(state: State, session: Session, questionId: string): Letter[] {
  const stored = state.eliminations?.find((item) => item.sessionId === session.id && item.questionId === questionId)?.letters ?? [];
  return stored.flatMap((letter) => displayLetter(session, questionId, letter) ?? []).sort();
}
/** Saves the options ruled out for a question, as the letters shown to the learner. */
export function saveEliminated(sessionId: string, questionId: string, shown: Letter[]): Letter[] {
  if (shown.some((letter) => !letters.includes(letter))) throw new StudyError("Alternativa inválida", 400);
  return mutate((state) => {
    const session = noteSession(state, sessionId, questionId);
    if (session.state !== "active" || session.order[session.position] !== questionId) throw new StudyError("Descarte fora da questão ativa", 409);
    const order = session.optionOrders[questionId] ?? letters;
    const canonical = [...new Set(shown)].map((letter) => order[letters.indexOf(letter)]);
    const rest = (state.eliminations ?? []).filter((item) => !(item.sessionId === sessionId && item.questionId === questionId));
    state.eliminations = canonical.length ? [...rest, { sessionId, questionId, letters: canonical, updatedAt: new Date().toISOString() }] : rest;
    return getEliminated(state, session, questionId);
  });
}
export function notes(): { sessionId: string; questionId: string; body: string; updatedAt: string; createdAt: string }[] {
  const state = load();
  return state.notes
    .filter((note) => note.body.trim() !== "")
    .flatMap((note) => {
      const session = state.sessions.find((item) => item.id === note.sessionId && item.revision === revision);
      return session ? [{ sessionId: note.sessionId, questionId: note.questionId, body: note.body, updatedAt: note.updatedAt, createdAt: session.createdAt }] : [];
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
